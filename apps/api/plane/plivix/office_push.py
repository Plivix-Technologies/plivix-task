# SPDX-License-Identifier: AGPL-3.0-only

"""Tells people on their phones and browsers about a knock, a call and a meeting."""

from zoneinfo import ZoneInfo

from celery import shared_task

from .chat_push import people_in
from .models import Meeting, RoomRequest
from .push import Kind, push


@shared_task
def push_request(request_id):
    request = (
        RoomRequest.objects.filter(pk=request_id, status=RoomRequest.Status.WAITING)
        .select_related("room__workspace", "created_by")
        .first()
    )
    if request is None:
        return
    room = request.room
    who = request.created_by.display_name if request.created_by else "Someone"
    if request.to_id:
        ids, body = {request.to_id}, f"Come to {room.name}" if room.name else "Come to my office"
        title = f"{who} is calling you"
    else:
        # Who is in a shared room has the app open
        ids, title, body = {room.owner_id} - {None}, f"{who} is knocking", "They want to come into your office"
    message = {"title": title, "body": body, "url": f"/{room.workspace.slug}/office/", "tag": str(request.id)}
    push(people_in(room.workspace, ids), Kind.CALLS, lambda person: message)


@shared_task
def push_meeting(meeting_id, user_ids, what):
    meeting = Meeting.objects.filter(pk=meeting_id).select_related("workspace", "created_by", "room").first()
    if meeting is None:
        return
    who = meeting.created_by.display_name if meeting.created_by else "Someone"

    def make(person):
        start = meeting.starts_at.astimezone(ZoneInfo(person.user_timezone or "UTC"))
        when = f"{start:%a} {start.day} {start:%b}, {start:%H:%M}"
        place = f" · {meeting.room.name}" if meeting.room else ""
        body = {
            "invited": f"{who} invited you: {when}{place}",
            "moved": f"Now on {when}{place}",
            "soon": f"Starts at {start:%H:%M}{place}",
        }[what]
        return {
            "title": meeting.title,
            "body": body,
            "url": f"/{meeting.workspace.slug}/office/meetings/?meeting={meeting.id}",
            "tag": str(meeting.id),
        }

    push(people_in(meeting.workspace, user_ids), Kind.CALLS, make)
