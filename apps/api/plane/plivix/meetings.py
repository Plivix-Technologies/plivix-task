# SPDX-License-Identifier: AGPL-3.0-only

"""Planned meetings: who comes, in which room, the notes, and the ones that repeat."""

from calendar import monthrange
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo, available_timezones

from celery import shared_task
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
from .models import Meeting, Room
from .office_push import push_meeting

MEMBERS = [ROLE.ADMIN, ROLE.MEMBER]
Repeat = Meeting.Repeat
# From this long before the start, the door is open for the people of the meeting, and they are told
SOON = timedelta(minutes=10)
MAX_LENGTH = timedelta(hours=12)
MAX_WINDOW = timedelta(days=100)


class MeetingSerializer(serializers.ModelSerializer):
    title = serializers.CharField(max_length=255)
    room_id = serializers.PrimaryKeyRelatedField(source="room", queryset=Room.objects.all(), allow_null=True)
    people_ids = serializers.ListField(child=serializers.UUIDField(), max_length=200, write_only=True)
    notes = serializers.CharField(max_length=50_000, allow_blank=True, required=False)

    class Meta:
        model = Meeting
        fields = ["title", "starts_at", "ends_at", "room_id", "people_ids", "notes", "repeat", "time_zone"]

    def validate_time_zone(self, value):
        if value not in available_timezones():
            raise serializers.ValidationError("This time zone is not known.")
        return value

    def validate_room_id(self, room):
        if room and (room.workspace_id != self.context["workspace"].id or room.owner_id):
            raise serializers.ValidationError("Choose a room of this office.")
        return room

    def validate(self, data):
        def value(name):
            return data.get(name, getattr(self.instance, name, None))

        start, end = value("starts_at"), value("ends_at")
        if end <= start or end - start > MAX_LENGTH:
            raise serializers.ValidationError({"ends_at": "The end has to be after the start, and on the same day."})
        times_changed = not self.instance or {"starts_at", "ends_at", "room"} & set(data)
        if value("room") and times_changed:
            others = Meeting.objects.filter(room=value("room"), starts_at__lt=end, ends_at__gt=start)
            if self.instance:
                others = others.exclude(pk=self.instance.pk)
            if others.exists():
                raise serializers.ValidationError({"room_id": "Another meeting is in this room at that time."})
        return data


def next_start(meeting, start):
    """The start after this one of a meeting that repeats, at the same time on the clock."""
    zone = ZoneInfo(meeting.time_zone)
    local = start.astimezone(zone)
    day = local.date()
    if meeting.repeat == Repeat.MONTH:
        year, month = (day.year + 1, 1) if day.month == 12 else (day.year, day.month + 1)
        day = day.replace(year=year, month=month, day=min(meeting.repeat_day, monthrange(year, month)[1]))
    else:
        day += timedelta(days=7 if meeting.repeat == Repeat.WEEK else 1)
        while meeting.repeat == Repeat.WEEKDAY and day.weekday() > 4:
            day += timedelta(days=1)
    return datetime.combine(day, local.time(), tzinfo=zone).astimezone(ZoneInfo("UTC"))


def later_starts(meeting, start, end):
    """When a meeting that repeats comes back in this time. Those have no row of their own yet."""
    starts = []
    if meeting.repeat:
        at = next_start(meeting, meeting.starts_at)
        while at < end:
            if at >= start:
                starts.append(at)
            at = next_start(meeting, at)
    return starts


def visible(user, slug):
    mine = Meeting.people.through.objects.filter(user=user).values("meeting_id")
    return Meeting.objects.filter(Q(created_by=user) | Q(pk__in=mine), workspace__slug=slug)


def current_meetings(room):
    """The meetings that are in the room now, or start soon."""
    now = timezone.now()
    return Meeting.objects.filter(room=room, starts_at__lte=now + SOON, ends_at__gt=now)


def soon(workspace, user):
    now = timezone.now()
    meetings = visible(user, workspace.slug).filter(starts_at__lte=now + SOON, ends_at__gt=now)
    return [
        {
            "id": meeting.id,
            "title": meeting.title,
            "room_id": meeting.room_id,
            "starts_at": meeting.starts_at,
            "ends_at": meeting.ends_at,
        }
        for meeting in meetings
    ]


def meeting_row(meeting, later=()):
    return {
        "id": meeting.id,
        "title": meeting.title,
        "starts_at": meeting.starts_at,
        "ends_at": meeting.ends_at,
        "room_id": meeting.room_id,
        "people_ids": [person.id for person in meeting.people.all()],
        "notes": meeting.notes,
        "repeat": meeting.repeat,
        "created_by": meeting.created_by_id,
        "later": later,
    }


class MeetingEndpoint(BaseAPIView):
    def meeting(self, slug, pk):
        return get_object_or_404(visible(self.request.user, slug).select_related("workspace"), pk=pk)

    def check_lead(self, meeting):
        user = self.request.user
        is_admin = WorkspaceMember.objects.filter(
            workspace=meeting.workspace, member=user, is_active=True, role=ROLE.ADMIN.value
        ).exists()
        if meeting.created_by_id != user.id and not is_admin:
            raise PermissionDenied("Only who planned the meeting, or an admin in it, can change it.")

    def save(self, serializer, office, **rest):
        """Saves the meeting with its people, and gives back who is new in it."""
        ids = serializer.validated_data.pop("people_ids", None)
        with transaction.atomic():
            # One at a time, so that a room is not taken twice
            Workspace.objects.select_for_update().get(pk=office.pk)
            serializer.validate(serializer.validated_data)
            meeting = serializer.save(**rest)
            if ids is None:
                return meeting, set()
            members = WorkspaceMember.objects.filter(
                workspace=office, member_id__in=people_in(office, ids), role__gt=ROLE.GUEST.value
            )
            before = set(meeting.people.values_list("id", flat=True))
            people = set(members.values_list("member_id", flat=True))
            meeting.people.set(people)
        return meeting, people - before - {self.request.user.id}

    @allow_permission(MEMBERS, level="WORKSPACE")
    def get(self, request, slug):
        """The meetings of the person between two moments."""
        read = serializers.DateTimeField().run_validation
        start, end = read(request.query_params.get("start")), read(request.query_params.get("end"))
        if not start < end <= start + MAX_WINDOW:
            raise ValidationError("Choose at most 100 days.")
        rows = []
        in_time = Q(starts_at__lt=end, ends_at__gt=start) | (Q(starts_at__lt=end) & ~Q(repeat=""))
        for meeting in visible(request.user, slug).filter(in_time).prefetch_related("people"):
            later = later_starts(meeting, start, end)
            if later or meeting.ends_at > start:
                rows.append(meeting_row(meeting, later))
        return Response(rows)

    @allow_permission(MEMBERS, level="WORKSPACE")
    def post(self, request, slug):
        workspace = get_object_or_404(Workspace, slug=slug)
        serializer = MeetingSerializer(data=request.data, context={"workspace": workspace})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data["ends_at"] < timezone.now():
            raise ValidationError({"starts_at": "This time is over."})
        meeting, new = self.save(serializer, workspace, workspace=workspace, created_by=request.user, **day_of(data))
        push_meeting.delay(str(meeting.id), [str(user_id) for user_id in new], "invited")
        return Response(meeting_row(meeting), status=status.HTTP_201_CREATED)

    @allow_permission(MEMBERS, level="WORKSPACE")
    def patch(self, request, slug, pk):
        meeting = self.meeting(slug, pk)
        # Everyone in the meeting writes its notes, but not over what someone else wrote in the meantime
        if not set(request.data) <= {"notes", "notes_before"}:
            self.check_lead(meeting)
        if request.data.get("notes_before", meeting.notes) != meeting.notes:
            raise ValidationError("Someone else changed the notes. Copy yours, and open the meeting again.")
        before = meeting.starts_at
        context = {"workspace": meeting.workspace}
        serializer = MeetingSerializer(meeting, data=request.data, partial=True, context=context)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        is_moved = data.get("starts_at", before) != before
        rest = {"is_reminded": False, **day_of({"time_zone": meeting.time_zone, **data})} if is_moved else {}
        meeting, new = self.save(serializer, meeting.workspace, **rest)
        push_meeting.delay(str(meeting.id), [str(user_id) for user_id in new], "invited")
        if is_moved:
            others = set(meeting.people.values_list("id", flat=True)) - new - {request.user.id}
            push_meeting.delay(str(meeting.id), [str(user_id) for user_id in others], "moved")
        return Response(meeting_row(meeting))

    @allow_permission(MEMBERS, level="WORKSPACE")
    def delete(self, request, slug, pk):
        meeting = self.meeting(slug, pk)
        self.check_lead(meeting)
        meeting.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def day_of(data):
    zone = ZoneInfo(data.get("time_zone") or "UTC")
    return {"repeat_day": data["starts_at"].astimezone(zone).day}


def make_next(meeting):
    """The next one of a meeting that is over. Its notes start empty, and the old ones stay with the old one."""
    start = next_start(meeting, meeting.starts_at)
    length = meeting.ends_at - meeting.starts_at
    # After a long stop of the server, the ones that nobody could join are skipped
    while start + length <= timezone.now():
        start = next_start(meeting, start)
    following = Meeting.objects.create(
        workspace=meeting.workspace,
        title=meeting.title,
        starts_at=start,
        ends_at=start + length,
        room=meeting.room,
        repeat=meeting.repeat,
        time_zone=meeting.time_zone,
        repeat_day=meeting.repeat_day,
        created_by=meeting.created_by,
    )
    following.people.set(meeting.people.all())
    meeting.repeat = Repeat.NEVER
    meeting.save(update_fields=["repeat", "updated_at"])


@shared_task
def run_meetings():
    """Every minute: tells people that a meeting starts soon, and makes the next one of those that repeat."""
    now = timezone.now()
    with transaction.atomic():
        for meeting in Meeting.objects.select_for_update(skip_locked=True, of=("self",)).filter(
            ~Q(repeat=""), ends_at__lte=now
        ):
            make_next(meeting)
    starting = Meeting.objects.filter(is_reminded=False, starts_at__lte=now + SOON, ends_at__gt=now)
    for meeting in starting.prefetch_related("people"):
        if Meeting.objects.filter(pk=meeting.pk, is_reminded=False).update(is_reminded=True):
            ids = {person.id for person in meeting.people.all()} | {meeting.created_by_id}
            push_meeting.delay(str(meeting.id), [str(user_id) for user_id in ids - {None}], "soon")
