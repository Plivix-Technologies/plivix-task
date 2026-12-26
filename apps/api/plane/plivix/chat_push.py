# SPDX-License-Identifier: AGPL-3.0-only

"""What happens for the chat in the background: telling people about a message, and cleaning up files."""

from datetime import timedelta

from bs4 import BeautifulSoup
from celery import shared_task
from django.utils import timezone
from rest_framework import serializers

from plane.db.models import WorkspaceMember
from plane.settings.storage import S3Storage

from .models import Message, MessageFile
from .push import Kind, push

KEPT_UNSENT = timedelta(days=1)


def people_in(workspace, ids):
    return set(
        WorkspaceMember.objects.filter(
            workspace=workspace, member_id__in=ids, is_active=True, member__is_bot=False
        ).values_list("member_id", flat=True)
    )


def mentions_in(html):
    tags = BeautifulSoup(html, "html.parser").find_all("mention-component", attrs={"entity_name": "user_mention"})
    ids = set()
    for tag in tags:
        try:
            ids.add(serializers.UUIDField().to_internal_value(tag.get("entity_identifier")))
        except serializers.ValidationError:
            continue
    return ids


def people_to_tell(message):
    """In a conversation everyone, in a channel those who are mentioned, and in a thread those who took part."""
    channel = message.channel
    members = channel.members.filter(is_muted=False, user__is_active=True).exclude(user=message.created_by)
    if channel.direct_key is None:
        ids = set(message.mentions)
        if message.parent:
            ids.add(message.parent.created_by_id)
            ids.update(message.parent.replies.filter(is_deleted=False).values_list("created_by_id", flat=True))
        members = members.filter(user_id__in=ids - {None})
    # Someone who left the workspace still has a row here
    return people_in(channel.workspace, members.values_list("user_id", flat=True))


@shared_task
def push_message(message_id):
    message = (
        Message.objects.filter(pk=message_id, is_deleted=False)
        .select_related("channel__workspace", "created_by", "parent")
        .first()
    )
    if message is None:
        return
    channel = message.channel
    author = message.created_by.display_name if message.created_by else "Someone"
    thread = f"?thread={message.parent_id}" if message.parent_id else ""
    notification = {
        "title": author if channel.direct_key else f"{author} in #{channel.name}",
        "body": "Replied in a thread" if message.parent_id else "Sent a message",
        "url": f"/{channel.workspace.slug}/chat/{channel.id}/{thread}",
        "tag": str(channel.id),
    }
    push(people_to_tell(message), Kind.CHAT, lambda person: notification)


@shared_task
def remove_unsent_files():
    old = MessageFile.objects.filter(message=None, created_at__lt=timezone.now() - KEPT_UNSENT)
    keys = list(old.values_list("key", flat=True)[:1000])
    if keys:
        S3Storage().delete_files(object_names=keys)
        MessageFile.objects.filter(key__in=keys).delete()
