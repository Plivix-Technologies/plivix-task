# SPDX-License-Identifier: AGPL-3.0-only

"""The part of meetings that runs by itself. It imports no views: the tasks of Plane import it while they load."""

from calendar import monthrange
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from celery import shared_task
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .models import Meeting
from .office_push import push_meeting

Repeat = Meeting.Repeat
# From this long before the start, the door is open for the people of the meeting, and they are told
SOON = timedelta(minutes=10)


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
