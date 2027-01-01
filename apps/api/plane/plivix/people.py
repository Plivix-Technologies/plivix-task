# SPDX-License-Identifier: AGPL-3.0-only

"""An admin of a workspace corrects the details of its people: names, picture and job title."""

import unicodedata
import uuid

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.bgtasks.storage_metadata_task import get_asset_object_metadata
from plane.db.models import FileAsset, User, WorkspaceMember
from plane.license.models import InstanceAdmin
from plane.settings.storage import S3Storage
from plane.utils.path_validator import sanitize_filename
from plane.utils.url import contains_url

PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]


def _without_link(value):
    if contains_url(value):
        raise serializers.ValidationError("A link can't be used here.")
    return value


class PersonSerializer(serializers.Serializer):
    """What can be changed. The email and the password are how the person signs in, so they stay theirs."""

    first_name = serializers.CharField(max_length=50, allow_blank=True, validators=[_without_link], required=False)
    last_name = serializers.CharField(max_length=50, allow_blank=True, validators=[_without_link], required=False)
    display_name = serializers.CharField(max_length=50, required=False)
    job_title = serializers.CharField(
        source="company_role", max_length=80, allow_blank=True, validators=[_without_link], required=False
    )
    avatar_asset = serializers.UUIDField(allow_null=True, required=False)

    def validate_display_name(self, value):
        """The same letters as in the person's own settings, so that they can still save those."""
        if not all(char.isalnum() or char in " _.-" or unicodedata.category(char)[0] == "M" for char in value):
            raise serializers.ValidationError(
                "Display name can only contain letters, numbers, spaces, periods, hyphens, and underscores"
            )
        return value

    def validate(self, data):
        if unknown := set(self.initial_data) - set(self.fields):
            raise serializers.ValidationError(f"This can't be changed here: {', '.join(sorted(unknown))}")
        return data


class PictureSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    type = serializers.ChoiceField(PICTURE_TYPES)
    size = serializers.IntegerField(min_value=1, max_value=settings.FILE_SIZE_LIMIT)


def _membership(request, slug, user_id):
    """The person in this workspace. The owner's details are the owner's to change."""
    membership = get_object_or_404(
        WorkspaceMember.objects.select_related("workspace", "member"),
        workspace__slug=slug,
        member_id=user_id,
        member__is_bot=False,
        is_active=True,
    )
    if user_id == membership.workspace.owner_id != request.user.id:
        raise PermissionDenied("Only the owner of the workspace can change their own details.")
    return membership


def _check_account(request, user_id):
    """Names and picture belong to the account, which other workspaces show too.

    So whoever changes them must be an admin in each of those, or of the whole installation.
    """
    if user_id == request.user.id or InstanceAdmin.objects.filter(user=request.user).exists():
        return
    mine = WorkspaceMember.objects.filter(member=request.user, role=ROLE.ADMIN.value, is_active=True)
    elsewhere = WorkspaceMember.objects.filter(member_id=user_id, is_active=True).exclude(
        workspace_id__in=mine.values("workspace_id")
    )
    if elsewhere.exists():
        raise PermissionDenied(
            "This person is also in a workspace that you don't manage, so only they can change their name and picture."
        )


class PersonEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def patch(self, request, slug, user_id):
        membership = _membership(request, slug, user_id)
        serializer = PersonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)

        now = timezone.now()
        job_title = data.pop("company_role", None)
        if data:
            _check_account(request, user_id)
        with transaction.atomic():
            if data:
                self._save_account(membership.member_id, data, now)
            if job_title is not None:
                WorkspaceMember.objects.filter(pk=membership.pk).update(company_role=job_title)
            # This is how open apps notice that they must load the people again
            WorkspaceMember.objects.filter(member_id=user_id, is_active=True).update(updated_at=now)
        if data.get("avatar_asset"):
            get_asset_object_metadata.delay(asset_id=str(data["avatar_asset"]))
        return Response(status=status.HTTP_204_NO_CONTENT)

    def _save_account(self, user_id, data, now):
        user = User.objects.select_for_update().get(pk=user_id)
        changed = ["updated_at"]
        if "avatar_asset" in data:
            pictures = FileAsset.objects.filter(user=user, entity_type=FileAsset.EntityTypeContext.USER_AVATAR)
            chosen = data["avatar_asset"]
            if chosen:
                get_object_or_404(pictures, pk=chosen)
                pictures.filter(pk=chosen).update(is_uploaded=True)
            if user.avatar_asset_id and user.avatar_asset_id != chosen:
                pictures.filter(pk=user.avatar_asset_id).update(is_deleted=True, deleted_at=now)
            user.avatar_asset_id = chosen
            user.avatar = ""
            changed += ["avatar_asset", "avatar"]
        for field in ("first_name", "last_name", "display_name"):
            if field in data:
                setattr(user, field, data[field])
                changed.append(field)
        user.save(update_fields=changed)


class PersonPictureEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN], level="WORKSPACE")
    def post(self, request, slug, user_id):
        """Where to upload a new picture. It shows once the person is saved with it."""
        membership = _membership(request, slug, user_id)
        _check_account(request, user_id)
        serializer = PictureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        file = serializer.validated_data
        name = sanitize_filename(file["name"]) or "picture"
        asset = FileAsset.objects.create(
            attributes={"name": name, "type": file["type"], "size": file["size"]},
            asset=f"{uuid.uuid4().hex}-{name}",
            size=file["size"],
            user=membership.member,
            created_by=request.user,
            entity_type=FileAsset.EntityTypeContext.USER_AVATAR,
        )
        upload = S3Storage(request=request).generate_presigned_post(
            object_name=asset.asset.name, file_type=file["type"], file_size=file["size"]
        )
        return Response({"upload_data": upload, "asset_id": str(asset.id), "asset_url": asset.asset_url})
