# SPDX-License-Identifier: AGPL-3.0-only

"""The org chart of a workspace: who reports to whom. Admins make it, and the others see it once it is shared."""

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import Workspace, WorkspaceMember

from .models import OrgChart, OrgPerson


class OrgChartSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrgChart
        fields = ["is_shared"]


class OrgPersonSerializer(serializers.ModelSerializer):
    user_id = serializers.UUIDField(allow_null=True, required=False)
    manager_id = serializers.UUIDField(allow_null=True, required=False)

    class Meta:
        model = OrgPerson
        fields = ["id", "user_id", "name", "title", "manager_id"]
        read_only_fields = ["id"]

    def validate_user_id(self, value):
        if value is None:
            return value
        workspace = self.context["workspace"]
        if not WorkspaceMember.objects.filter(workspace=workspace, member_id=value, is_active=True).exists():
            raise serializers.ValidationError("Choose someone of this workspace.")
        others = OrgPerson.objects.filter(workspace=workspace, user_id=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("This person is already in the org chart.")
        return value

    def validate_manager_id(self, value):
        managers = dict(OrgPerson.objects.filter(workspace=self.context["workspace"]).values_list("id", "manager_id"))
        if value is not None and value not in managers:
            raise serializers.ValidationError("Choose a manager who is in the org chart.")
        above = value
        while self.instance and above is not None:
            if above == self.instance.pk:
                raise serializers.ValidationError("Nobody can report to themselves or to someone below them.")
            above = managers[above]
        return value

    def validate(self, data):
        def value(name):
            return data.get(name, getattr(self.instance, name, None))

        if value("user_id"):
            data["name"] = ""
        elif not value("name"):
            raise serializers.ValidationError({"name": "Choose a person or write a name."})
        return data


class OrgChartEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER], level="WORKSPACE")
    def get(self, request, slug):
        is_shared = OrgChart.objects.filter(workspace__slug=slug, is_shared=True).exists()
        is_admin = WorkspaceMember.objects.filter(
            workspace__slug=slug, member=request.user, is_active=True, role=ROLE.ADMIN.value
        ).exists()
        people = OrgPerson.objects.filter(workspace__slug=slug) if is_shared or is_admin else []
        return Response({"is_shared": is_shared, "people": OrgPersonSerializer(people, many=True).data})

    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def patch(self, request, slug):
        workspace = get_object_or_404(Workspace, slug=slug)
        serializer = OrgChartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        OrgChart.objects.update_or_create(workspace=workspace, defaults=serializer.validated_data)
        return Response(serializer.data)


class OrgPersonEndpoint(BaseAPIView):
    def lock(self, slug):
        """One change at a time, or two of them could make a circle of managers."""
        return get_object_or_404(Workspace.objects.select_for_update(), slug=slug)

    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def post(self, request, slug):
        with transaction.atomic():
            workspace = self.lock(slug)
            serializer = OrgPersonSerializer(data=request.data, context={"workspace": workspace})
            serializer.is_valid(raise_exception=True)
            serializer.save(workspace=workspace, created_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def patch(self, request, slug, pk):
        with transaction.atomic():
            workspace = self.lock(slug)
            person = get_object_or_404(OrgPerson, pk=pk, workspace=workspace)
            serializer = OrgPersonSerializer(person, data=request.data, partial=True, context={"workspace": workspace})
            serializer.is_valid(raise_exception=True)
            serializer.save()
        return Response(serializer.data)

    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def delete(self, request, slug, pk):
        with transaction.atomic():
            person = get_object_or_404(OrgPerson, pk=pk, workspace=self.lock(slug))
            # Who reported to this person now reports to the manager above
            person.reports.update(manager=person.manager_id)
            person.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
