# SPDX-License-Identifier: AGPL-3.0-only

"""What happens for the chat in the background: telling people about a message, and cleaning up files."""

from datetime import timedelta

from bs4 import BeautifulSoup
from celery import shared_task
from django.core.cache import cache
from django.utils import timezone
from rest_framework import serializers

from plane.db.models import User, WorkspaceMember
from plane.settings.storage import S3Storage

from .models import Message, MessageFile, MessageReaction
from .push import Kind, push, who_wants

KEPT_UNSENT = timedelta(days=1)
MAX_PREVIEW = 180
# Someone who takes a reaction away and gives it again is not news again
SAME_REACTION = 10 * 60
# The open app looks every few seconds, so it has seen a reaction long before this
REACTION_SHOWN_FOR = 10 * 60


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
    """Two groups. First those it is for: in a conversation everyone, in a channel those who are mentioned, and in a
    thread those who took part. Then the others in the channel, when it shows there."""
    channel = message.channel
    members = channel.members.filter(is_muted=False, user__is_active=True).exclude(user=message.created_by)
    # Someone who left the workspace still has a row here
    everyone = people_in(channel.workspace, members.values_list("user_id", flat=True))
    if channel.direct_key:
        return everyone, set()
    ids = {serializers.UUIDField().to_internal_value(user_id) for user_id in message.mentions}
    if message.parent:
        ids.add(message.parent.created_by_id)
        ids.update(message.parent.replies.filter(is_deleted=False).values_list("created_by_id", flat=True))
    is_in_channel = message.parent is None or message.is_shared
    return everyone & ids, everyone - ids if is_in_channel else set()


def preview(message):
    """The start of what someone wrote, on one line and with the names of who is mentioned."""
    soup = BeautifulSoup(message.html, "html.parser")
    names = {str(user.id): user.display_name for user in User.objects.filter(pk__in=mentions_in(message.html))}
    for tag in soup.find_all("mention-component"):
        tag.replace_with(f"@{names.get(tag.get('entity_identifier'), 'someone')}")
    # Between blocks there is a space, but not in the middle of a word that is partly bold
    for tag in soup.find_all(["p", "li", "br", "pre", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6"]):
        tag.insert_after(" ")
    text = " ".join(soup.get_text().split())
    if text:
        return text if len(text) <= MAX_PREVIEW else f"{text[: MAX_PREVIEW - 1]}…"
    types = list(message.files.values_list("type", flat=True))
    if not types:
        return "Sent a message"
    what = "photo" if all(kind.startswith("image/") for kind in types) else "file"
    return f"Sent a {what}" if len(types) == 1 else f"Sent {len(types)} {what}s"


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
    for_them, others = people_to_tell(message)
    may_show = who_wants(for_them | others, "show_text")
    text = preview(message)
    if message.parent_id:
        text = f"Replied: {text}"

    def make(person):
        return {
            "title": author if channel.direct_key else f"{author} in #{channel.name}",
            "body": text if person.id in may_show else "Replied in a thread" if message.parent_id else "Sent a message",
            "url": f"/{channel.workspace.slug}/chat/{channel.id}/{thread}",
            "tag": str(channel.id),
        }

    push(for_them, Kind.CHAT, make)
    push(others, Kind.CHANNELS, make)


def _shown(emoji):
    """The app keeps an emoji as its numbers, such as 128077."""
    try:
        return "".join(chr(int(part)) for part in emoji.split("-"))
    except (ValueError, OverflowError):
        return "👍"


def _reaction_key(user_id):
    return f"plivix-reaction:{user_id}"


def reaction_for(user):
    """The last reaction to a message of this person, for an open app on a device that gets no notifications."""
    return cache.get(_reaction_key(user.id))


@shared_task
def push_reaction(reaction_id):
    """Tells the author of a message that someone reacted to it."""
    reaction = (
        MessageReaction.objects.filter(pk=reaction_id, message__is_deleted=False)
        .select_related("message__channel__workspace", "user")
        .first()
    )
    if reaction is None or reaction.message.created_by_id in (None, reaction.user_id):
        return
    message = reaction.message
    channel = message.channel
    author_id = message.created_by_id
    is_member = channel.members.filter(user_id=author_id, is_muted=False, user__is_active=True).exists()
    if not is_member or not who_wants(people_in(channel.workspace, [author_id]), Kind.CHAT):
        return
    if not cache.add(f"plivix-reacted:{message.id}:{reaction.user_id}:{reaction.emoji}", 1, SAME_REACTION):
        return
    name = reaction.user.display_name
    thread = f"?thread={message.parent_id}" if message.parent_id else ""
    may_show = who_wants([author_id], "show_text")
    news = {
        "title": name if channel.direct_key else f"{name} in #{channel.name}",
        "body": f"Reacted {_shown(reaction.emoji)} to " + (f"“{preview(message)}”" if may_show else "your message"),
        "url": f"/{channel.workspace.slug}/chat/{channel.id}/{thread}",
        "tag": f"reaction-{message.id}",
    }
    cache.set(_reaction_key(author_id), {"id": reaction.id, **news}, REACTION_SHOWN_FOR)
    push([author_id], Kind.CHAT, lambda person: news)


@shared_task
def remove_unsent_files():
    old = MessageFile.objects.filter(message=None, created_at__lt=timezone.now() - KEPT_UNSENT)
    keys = list(old.values_list("key", flat=True)[:1000])
    if keys:
        S3Storage().delete_files(object_names=keys)
        MessageFile.objects.filter(key__in=keys).delete()
