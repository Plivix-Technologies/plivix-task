# SPDX-License-Identifier: AGPL-3.0-only

from django.db import transaction
from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import Module, Project, Workspace, WorkspaceMember

from .models import Folder, FolderList, PushDevice, PushPreference, Team
from .serializers import FolderSerializer, PushDeviceSerializer, PushPreferenceSerializer, TeamSerializer
from .web_push import public_key


class HierarchyEndpoint(BaseAPIView):
    """The folders and lists of every space the person is in: what the sidebar shows, in one request."""

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST], level="WORKSPACE")
    def get(self, request, slug):
        projects = Project.objects.filter(
            workspace__slug=slug,
            archived_at__isnull=True,
            project_projectmember__member=request.user,
            project_projectmember__is_active=True,
        ).values("id")
        lists = (
            Module.objects.filter(project_id__in=projects, archived_at__isnull=True)
            .annotate(
                folder_id=F("plivix_folder_list__folder_id"),
                total_issues=Count(
                    "issue_module__issue_id",
                    distinct=True,
                    filter=Q(
                        issue_module__deleted_at__isnull=True,
                        issue_module__issue__deleted_at__isnull=True,
                        issue_module__issue__archived_at__isnull=True,
                        issue_module__issue__is_draft=False,
                    ),
                ),
            )
            .order_by("sort_order", "created_at")
            .values("id", "name", "project_id", "folder_id", "sort_order", "logo_props", "total_issues")
        )
        folders = Folder.objects.filter(project_id__in=projects)
        return Response({"folders": FolderSerializer(folders, many=True).data, "lists": list(lists)})


class FolderEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def post(self, request, slug, project_id):
        project = get_object_or_404(Project, pk=project_id, workspace__slug=slug)
        serializer = FolderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(project=project, created_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def patch(self, request, slug, project_id, pk):
        folder = get_object_or_404(Folder, pk=pk, project_id=project_id, project__workspace__slug=slug)
        serializer = FolderSerializer(folder, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def delete(self, request, slug, project_id, pk):
        """Removes only the folder. Its lists and their tasks move up to the space."""
        get_object_or_404(Folder, pk=pk, project_id=project_id, project__workspace__slug=slug).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ListFolderEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def put(self, request, slug, project_id, module_id):
        module = get_object_or_404(Module, pk=module_id, project_id=project_id, workspace__slug=slug)
        folder_id = request.data.get("folder_id")
        if folder_id is None:
            FolderList.objects.filter(module=module).delete()
        else:
            folder = get_object_or_404(Folder, pk=folder_id, project_id=project_id)
            FolderList.objects.update_or_create(module=module, defaults={"folder": folder})
        return Response({"id": str(module.id), "folder_id": folder_id})


class TeamEndpoint(BaseAPIView):
    def context(self, slug):
        workspace = get_object_or_404(Workspace, slug=slug)
        members = WorkspaceMember.objects.filter(workspace=workspace, is_active=True)
        return {"workspace": workspace, "active_member_ids": list(members.values_list("member_id", flat=True))}

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER], level="WORKSPACE")
    def get(self, request, slug):
        teams = Team.objects.filter(workspace__slug=slug).prefetch_related("members")
        return Response(TeamSerializer(teams, many=True, context=self.context(slug)).data)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER], level="WORKSPACE")
    def post(self, request, slug):
        context = self.context(slug)
        serializer = TeamSerializer(data=request.data, context=context)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            serializer.save(workspace=context["workspace"], created_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER], level="WORKSPACE")
    def patch(self, request, slug, pk):
        team = get_object_or_404(Team, pk=pk, workspace__slug=slug)
        serializer = TeamSerializer(team, data=request.data, partial=True, context=self.context(slug))
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            serializer.save()
        return Response(serializer.data)

    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def delete(self, request, slug, pk):
        get_object_or_404(Team, pk=pk, workspace__slug=slug).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PushDeviceEndpoint(BaseAPIView):
    """The phones and browsers of the person that is signed in."""

    def get(self, request):
        return Response({"public_key": public_key()})

    def post(self, request):
        serializer = PushDeviceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        keys = serializer.validated_data
        # A browser has one address. When someone else signs in there, it is theirs from then on.
        PushDevice.objects.update_or_create(
            endpoint=keys["endpoint"],
            defaults={"p256dh": keys["p256dh"], "auth": keys["auth"], "created_by": request.user},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    def delete(self, request):
        PushDevice.objects.filter(endpoint=request.data.get("endpoint"), created_by=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PushPreferenceEndpoint(BaseAPIView):
    """What the devices of the person that is signed in tell them about."""

    def get(self, request):
        preference = PushPreference.objects.filter(created_by=request.user).first() or PushPreference()
        return Response(PushPreferenceSerializer(preference).data)

    def patch(self, request):
        serializer = PushPreferenceSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        preference, _ = PushPreference.objects.update_or_create(
            created_by=request.user, defaults=serializer.validated_data
        )
        return Response(PushPreferenceSerializer(preference).data)
