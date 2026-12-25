# SPDX-License-Identifier: AGPL-3.0-only

"""The office of a workspace: rooms, who is in them, knocking, and the calls.

The app says every few seconds that the person is still there, and gets the whole office back. The sound and the
pictures of a call don't come through here: LiveKit, a media server, carries them. This file only decides who may enter
a room, and signs the ticket that LiveKit asks for.
"""

import time
from datetime import timedelta

import jwt
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import Workspace, WorkspaceMember

from .chat_push import people_in
from .meetings import current_meetings, soon
from .models import Presence, Room, RoomRequest
from .office_push import push_request

MEMBERS = [ROLE.ADMIN, ROLE.MEMBER]
Kind, Access, Status = Room.Kind, Room.Access, RoomRequest.Status

# A browser lets a hidden page do something only once a minute
GONE_AFTER = timedelta(seconds=90)
# How long a knock or a call waits for an answer, and how long the answer can be used
REQUEST_LASTS = timedelta(seconds=90)
MAX_IN_ROOM = 25
MAX_ROOMS = 50
TICKET_SECONDS = 600
LIVEKIT_KEY = "plivix"


class RoomSerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=80)
    kind = serializers.ChoiceField(choices=[Kind.TEAM, Kind.MEETING])

    class Meta:
        model = Room
        fields = ["name", "kind", "access"]


def make_rooms(workspace):
    """Gives everyone who joined the workspace an office, and a new office its first rooms."""
    members = set(
        WorkspaceMember.objects.filter(
            workspace=workspace, is_active=True, member__is_bot=False, role__gt=ROLE.GUEST.value
        ).values_list("member_id", flat=True)
    )
    rooms = list(Room.objects.filter(workspace=workspace))
    missing = members - {room.owner_id for room in rooms}
    if missing or not rooms:
        with transaction.atomic():
            Workspace.objects.select_for_update().get(pk=workspace.pk)
            if not Room.objects.filter(workspace=workspace).exists():
                Room.objects.create(workspace=workspace, kind=Kind.MEETING, name="Meeting room")
                Room.objects.create(workspace=workspace, kind=Kind.TEAM, name="Team room")
            Room.objects.bulk_create(
                [
                    Room(workspace=workspace, kind=Kind.OFFICE, owner_id=user_id, access=Access.KNOCK)
                    for user_id in missing
                ],
                ignore_conflicts=True,
            )
        rooms = list(Room.objects.filter(workspace=workspace))
    # The office of someone who left stays in the database, in case they come back
    return [room for room in rooms if room.owner_id is None or room.owner_id in members]


def inside(room):
    return Presence.objects.filter(room=room, room_seen_at__gt=timezone.now() - GONE_AFTER)


def is_inside(room, user):
    return inside(room).filter(user=user).exists()


def fresh_requests():
    return RoomRequest.objects.filter(created_at__gt=timezone.now() - REQUEST_LASTS)


def request_row(request):
    return {
        "id": request.id,
        "room_id": request.room_id,
        "from_id": request.created_by_id,
        "to_id": request.to_id,
        "status": request.status,
    }


def office_state(workspace, user):
    now = timezone.now()
    rooms = make_rooms(workspace)
    people = {
        presence.user_id: presence
        for presence in Presence.objects.filter(workspace=workspace, seen_at__gt=now - GONE_AFTER)
    }
    for presence in people.values():
        if presence.room_id and presence.room_seen_at < now - GONE_AFTER:
            presence.room_id = None
    my_room_id = people[user.id].room_id if user.id in people else None
    waiting = Q(status=Status.WAITING)
    # The person can answer a knock on their own office and on the room that they are in, and a call to them
    to_answer = (
        waiting
        & ~Q(created_by=user)
        & (Q(to=user) | Q(to=None, room__owner=user) | (Q(to=None, room_id=my_room_id) if my_room_id else Q(pk=None)))
    )
    requests = fresh_requests().filter(to_answer | Q(created_by=user), room__workspace=workspace)
    return {
        "rooms": [
            {
                "id": room.id,
                "kind": room.kind,
                "name": room.name,
                "owner_id": room.owner_id,
                "access": room.access,
                "created_by": room.created_by_id,
            }
            for room in rooms
        ],
        "people": [
            {"user_id": user_id, "room_id": row.room_id, "joined_at": row.joined_at if row.room_id else None}
            for user_id, row in people.items()
        ],
        "requests": [request_row(request) for request in requests],
        "meetings": soon(workspace, user),
        "has_calls": bool(settings.LIVEKIT_API_SECRET),
    }


def ticket(room, user):
    """What the app needs to connect to the call, or nothing while there is no media server."""
    if not settings.LIVEKIT_API_SECRET:
        return None
    now = int(time.time())
    claims = {
        "iss": LIVEKIT_KEY,
        "sub": str(user.id),
        "name": user.display_name,
        "nbf": now - 10,
        "exp": now + TICKET_SECONDS,
        "video": {"room": str(room.id), "roomJoin": True, "canPublish": True, "canSubscribe": True},
    }
    return {
        "url": settings.LIVEKIT_URL,
        "token": jwt.encode(claims, settings.LIVEKIT_API_SECRET, algorithm="HS256"),
    }


class OfficeView(BaseAPIView):
    def room(self, slug, pk):
        """The office of someone who left the workspace is not there anymore."""
        room = get_object_or_404(Room.objects.select_related("workspace"), workspace__slug=slug, pk=pk)
        if room.owner_id:
            get_object_or_404(
                WorkspaceMember,
                workspace=room.workspace,
                member=room.owner_id,
                is_active=True,
                role__gt=ROLE.GUEST.value,
            )
        return room

    def is_admin(self, room):
        return WorkspaceMember.objects.filter(
            workspace=room.workspace, member=self.request.user, is_active=True, role=ROLE.ADMIN.value
        ).exists()

    def can_manage(self, room):
        if room.owner_id:
            return room.owner_id == self.request.user.id
        return room.created_by_id == self.request.user.id or self.is_admin(room)


class OfficeEndpoint(OfficeView):
    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug):
        """Says that the person is there, and in which call this page is, if any."""
        room_id = serializers.UUIDField(allow_null=True).run_validation(request.data.get("room_id"))
        workspace = get_object_or_404(Workspace, slug=slug)
        now = timezone.now()
        Presence.objects.update_or_create(workspace=workspace, user=request.user, defaults={"seen_at": now})
        if room_id:
            # Only a join puts someone in a room. Another page of the same person says nothing about this one.
            Presence.objects.filter(workspace=workspace, user=request.user, room_id=room_id).update(room_seen_at=now)
        return Response(office_state(workspace, request.user))


class RoomEndpoint(OfficeView):
    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug):
        workspace = get_object_or_404(Workspace, slug=slug)
        serializer = RoomSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if Room.objects.filter(workspace=workspace, owner=None).count() >= MAX_ROOMS:
            raise ValidationError(f"An office has at most {MAX_ROOMS} rooms.")
        room = serializer.save(workspace=workspace, created_by=request.user)
        return Response({"id": room.id}, status=status.HTTP_201_CREATED)

    @allow_permission(MEMBERS, level="WORKSPACE")
    def patch(self, request, slug, pk):
        room = self.room(slug, pk)
        allowed = {"access"} if room.owner_id else {"access", "name", "kind"}
        data = {key: value for key, value in request.data.items() if key in allowed}
        # Who is in a shared room can close its door, as in a real one
        is_door = set(data) == {"access"} and not room.owner_id and is_inside(room, request.user)
        if not is_door and not self.can_manage(room):
            raise PermissionDenied("Only who made the room, or an admin, can change it.")
        serializer = RoomSerializer(room, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"id": room.id})

    @allow_permission(MEMBERS, level="WORKSPACE")
    def delete(self, request, slug, pk):
        room = self.room(slug, pk)
        if room.owner_id:
            raise ValidationError("Everyone keeps their own office.")
        if not self.can_manage(room):
            raise PermissionDenied("Only who made the room, or an admin, can delete it.")
        if inside(room).exists():
            raise ValidationError("There are still people in this room.")
        room.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class JoinEndpoint(OfficeView):
    def invited(self, room):
        """Someone said yes to a knock of this person, or called them in."""
        user = self.request.user
        return fresh_requests().filter(
            Q(created_by=user, to=None, status=Status.ACCEPTED)
            | Q(to=user, status__in=[Status.WAITING, Status.ACCEPTED]),
            room=room,
        )

    def may_enter(self, room):
        user = self.request.user
        if room.owner_id == user.id or is_inside(room, user) or self.invited(room).exists():
            return True
        if current_meetings(room).filter(Q(people=user) | Q(created_by=user)).exists():
            return True
        # Nobody could answer a knock on an empty shared room
        is_empty = not room.owner_id and not inside(room).exists()
        return room.access == Access.OPEN or (room.access == Access.KNOCK and is_empty)

    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug, pk):
        room, user, now = self.room(slug, pk), request.user, timezone.now()
        if not self.may_enter(room):
            return self.knock(room)
        with transaction.atomic():
            # One at a time, so that the last free place is not given twice
            Room.objects.select_for_update().get(pk=room.pk)
            if inside(room).exclude(user=user).count() >= MAX_IN_ROOM:
                raise ValidationError(f"The room is full: {MAX_IN_ROOM} people are in it.")
            was_inside = is_inside(room, user)
            place = {"seen_at": now, "room": room, "room_seen_at": now}
            if not was_inside:
                place["joined_at"] = now
            Presence.objects.update_or_create(workspace=room.workspace, user=user, defaults=place)
            RoomRequest.objects.filter(room=room, to=user, status=Status.WAITING).update(status=Status.ACCEPTED)
        return Response({"request": None, "call": ticket(room, user)})

    def knock(self, room):
        user = self.request.user
        if room.access == Access.CLOSED:
            raise PermissionDenied("The door is closed. Try again later, or send a message.")
        if room.owner_id and not inside(room).exists():
            is_there = Presence.objects.filter(
                workspace=room.workspace, user=room.owner_id, seen_at__gt=timezone.now() - GONE_AFTER
            )
            if not is_there.exists():
                raise ValidationError("Nobody is in this office right now.")
        waiting = fresh_requests().filter(room=room, created_by=user, to=None, status=Status.WAITING).first()
        if waiting is None:
            waiting = RoomRequest.objects.create(room=room, created_by=user)
            push_request.delay(str(waiting.id))
        return Response({"request": request_row(waiting), "call": None}, status=status.HTTP_202_ACCEPTED)


class LeaveEndpoint(OfficeView):
    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug):
        """Leaves this room. Someone who already went on to another room stays there."""
        room_id = serializers.UUIDField().run_validation(request.data.get("room_id"))
        Presence.objects.filter(workspace__slug=slug, user=request.user, room_id=room_id).update(
            room=None, joined_at=None, room_seen_at=None
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class InviteEndpoint(OfficeView):
    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug, pk):
        """Calls people into the room that the person is in."""
        room = self.room(slug, pk)
        if not is_inside(room, request.user):
            raise PermissionDenied("Go into the room first.")
        ids = serializers.ListField(child=serializers.UUIDField(), min_length=1, max_length=MAX_IN_ROOM).run_validation(
            request.data.get("user_ids")
        )
        members = WorkspaceMember.objects.filter(
            workspace=room.workspace, member_id__in=people_in(room.workspace, ids), role__gt=ROLE.GUEST.value
        ).values_list("member_id", flat=True)
        already = set(inside(room).values_list("user_id", flat=True)) | set(
            fresh_requests().filter(room=room, status=Status.WAITING).exclude(to=None).values_list("to_id", flat=True)
        )
        for user_id in set(members) - already:
            invitation = RoomRequest.objects.create(room=room, created_by=request.user, to_id=user_id)
            push_request.delay(str(invitation.id))
        return Response(status=status.HTTP_204_NO_CONTENT)


class RequestEndpoint(OfficeView):
    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug, pk):
        """Answers a knock or a call."""
        user = request.user
        is_yes = serializers.BooleanField().run_validation(request.data.get("accept"))
        asked = get_object_or_404(fresh_requests().select_related("room"), room__workspace__slug=slug, pk=pk)
        can_answer = asked.to_id == user.id or (
            asked.to_id is None
            and asked.created_by_id != user.id
            and (asked.room.owner_id == user.id or is_inside(asked.room, user))
        )
        if not can_answer:
            raise PermissionDenied("Someone in the room has to answer this.")
        # The first answer counts
        RoomRequest.objects.filter(pk=asked.pk, status=Status.WAITING).update(
            status=Status.ACCEPTED if is_yes else Status.DECLINED
        )
        asked.refresh_from_db()
        return Response(request_row(asked))

    @allow_permission(MEMBERS, level="WORKSPACE")
    def delete(self, request, slug, pk):
        """Stops knocking or calling."""
        RoomRequest.objects.filter(
            room__workspace__slug=slug, pk=pk, created_by=request.user, status=Status.WAITING
        ).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
