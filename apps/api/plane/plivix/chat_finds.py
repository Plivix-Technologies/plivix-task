# SPDX-License-Identifier: AGPL-3.0-only

"""Finds messages in all channels: replies, saved messages, a search, and the files."""

import uuid

from django.conf import settings
from django.db.models import Max, OuterRef, Q, Subquery
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from plane.app.permissions import allow_permission
from plane.settings.storage import S3Storage
from plane.utils.path_validator import sanitize_filename

from .chat import EVERYONE, ChatView, file_rows, message_rows, visible_channels
from .models import Message, MessageFile, ThreadRead

MAX_ROWS = 50
MIN_SEARCH = 2
# These can't run a script, so the browser may show them on our own address
SHOWN = ("image/png", "image/jpeg", "image/gif", "image/webp", "video/mp4", "video/webm", "application/pdf")
VOICE = ("audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav")


def in_order(ids, user):
    """The rows of these messages, in this order"""
    rows = {row["id"]: row for row in message_rows(Message.objects.filter(pk__in=ids), user)}
    return [rows[pk] for pk in ids]


class ThreadsEndpoint(ChatView):
    """The threads that the person takes part in, and that someone else replied to."""

    @allow_permission(EVERYONE, level="WORKSPACE")
    def get(self, request, slug):
        user = request.user
        part = Q(created_by=user) | Q(replies__created_by=user, replies__is_deleted=False)
        part |= Q(replies__mentions__contains=[str(user.id)], replies__is_deleted=False)
        mine = Message.objects.filter(part, channel__in=visible_channels(user, slug), parent=None).values("pk")
        replies = Message.objects.filter(parent=OuterRef("pk"), is_deleted=False).order_by("-created_at")
        threads = list(
            Message.objects.filter(pk__in=mine)
            .annotate(
                heard_at=Subquery(replies.exclude(created_by=user).values("created_at")[:1]),
                said_at=Subquery(replies.filter(created_by=user).values("created_at")[:1]),
            )
            .exclude(heard_at=None)
            .order_by("-heard_at")
            .values("pk", "heard_at", "said_at")[:MAX_ROWS]
        )
        ids = [thread["pk"] for thread in threads]
        read = dict(ThreadRead.objects.filter(user=user, message_id__in=ids).values_list("message_id", "last_read_at"))
        rows = in_order(ids, user)
        for row, thread in zip(rows, threads):
            # Someone who replied has read what was there
            seen = [moment for moment in (read.get(thread["pk"]), thread["said_at"]) if moment]
            row["is_unread"] = not seen or max(seen) < thread["heard_at"]
        return Response(rows)


class ThreadReadEndpoint(ChatView):
    @allow_permission(EVERYONE, level="WORKSPACE")
    def post(self, request, slug, channel_id, pk):
        """Everything that is in the thread now is read. With `is_unread`, nothing of it is."""
        message = get_object_or_404(self.channel(slug, channel_id).messages, pk=pk, parent=None)
        is_unread = serializers.BooleanField().run_validation(request.data.get("is_unread", False))
        last = message.replies.aggregate(last=Max("created_at"))["last"] or message.created_at
        ThreadRead.objects.update_or_create(
            message=message,
            user=request.user,
            defaults={"last_read_at": message.created_at if is_unread else last},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedEndpoint(ChatView):
    @allow_permission(EVERYONE, level="WORKSPACE")
    def get(self, request, slug):
        messages = Message.objects.filter(saves__user=request.user, channel__in=visible_channels(request.user, slug))
        return Response(
            in_order(list(messages.order_by("-saves__created_at").values_list("pk", flat=True)), request.user)
        )


class SearchEndpoint(ChatView):
    @allow_permission(EVERYONE, level="WORKSPACE")
    def get(self, request, slug):
        """Messages that have all the words, and those with a file of that name. `channel` looks in one channel."""
        words = request.query_params.get("q", "").split()
        if len("".join(words)) < MIN_SEARCH:
            return Response([])
        channels = visible_channels(request.user, slug)
        if request.query_params.get("channel"):
            channels = channels.filter(pk=serializers.UUIDField().run_validation(request.query_params["channel"]))
        found = Message.objects.filter(channel__in=channels, is_deleted=False)
        for word in words[:8]:
            found = found.filter(
                Q(text__icontains=word)
                | Q(pk__in=MessageFile.objects.filter(channel__in=channels, name__icontains=word).values("message"))
            )
        return Response(in_order(list(found.values_list("pk", flat=True)[:MAX_ROWS]), request.user))


class FileEndpoint(ChatView):
    @allow_permission(EVERYONE, level="WORKSPACE")
    def get(self, request, slug, channel_id, pk=None):
        channel = self.channel(slug, channel_id)
        if pk is None:
            files = channel.files.exclude(message=None).select_related("message").order_by("-created_at")[:MAX_ROWS]
            return Response(
                [
                    {**row, "created_by": file.created_by_id, "created_at": file.created_at}
                    | {"message_id": file.message_id, "parent_id": file.message.parent_id}
                    for file, row in zip(files, file_rows(files))
                ]
            )
        file = get_object_or_404(channel.files, pk=pk)
        is_shown = file.type in SHOWN + VOICE and "download" not in request.query_params
        url = S3Storage(request=request).generate_presigned_url(
            object_name=file.key, disposition="inline" if is_shown else "attachment", filename=file.name
        )
        return HttpResponseRedirect(url)

    @allow_permission(EVERYONE, level="WORKSPACE")
    def post(self, request, slug, channel_id):
        """Gives the address to upload a file to. It shows once a message is sent with it."""
        channel = self.channel(slug, channel_id)
        name = (sanitize_filename(request.data.get("name")) or "file")[-255:]
        kind = str(request.data.get("type", "")).split(";")[0].strip().lower()
        size = serializers.IntegerField(min_value=1).run_validation(request.data.get("size"))
        if kind not in settings.ATTACHMENT_MIME_TYPES and kind not in VOICE:
            raise ValidationError({"file": "This kind of file can't be sent."})
        if size > settings.FILE_SIZE_LIMIT:
            raise ValidationError({"file": f"A file can be at most {settings.FILE_SIZE_LIMIT // 1024 // 1024} MB."})
        file = MessageFile.objects.create(
            channel=channel,
            name=name,
            type=kind,
            size=size,
            key=f"{channel.workspace_id}/{uuid.uuid4().hex}-{name[-100:]}",
            created_by=request.user,
        )
        upload = S3Storage(request=request).generate_presigned_post(
            object_name=file.key, file_type=kind, file_size=size
        )
        return Response({**file_rows([file])[0], "upload_data": upload}, status=status.HTTP_201_CREATED)
