# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for the office and its meetings, which Plivix adds to Plane."""

from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

import jwt
import pytest
from django.utils import timezone

from plane.db.models import Workspace, WorkspaceMember
from plane.plivix import office
from plane.plivix.meeting_tasks import run_meetings
from plane.plivix.models import Meeting, Presence, PushDevice, Room, RoomRequest
from plane.plivix.office_push import push_meeting, push_request
from plane.tests.contract.app.test_plivix_app import _user

SECRET = "a-secret-of-more-than-thirty-two-letters"


class Person:
    def __init__(self, workspace, **rest):
        self.user, self.client = _user(workspace, **rest)
        self.id = self.user.id
        self.base = f"/api/workspaces/{workspace.slug}/office/"

    def __getattr__(self, method):
        def request(path="", data=None):
            return getattr(self.client, method)(f"{self.base}{path}", data, format="json")

        return request

    def look(self, room=None):
        response = self.post("", {"room_id": room})
        assert response.status_code == 200, response.data
        return response.data

    def office(self):
        self.look()
        return str(Room.objects.get(owner=self.user).id)

    def join(self, room):
        return self.post(f"rooms/{room}/join/")

    def place(self):
        """The room that others see this person in"""
        return next((row["room_id"] for row in self.look()["people"] if row["user_id"] == self.id), None)

    def plan(self, start, minutes=30, **rest):
        data = {
            "title": "Standup",
            "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(minutes=minutes)).isoformat(),
            "room_id": None,
            "people_ids": [],
            **rest,
        }
        return self.post("meetings/", data)

    def meetings(self, start, end):
        return self.client.get(f"{self.base}meetings/", {"start": start.isoformat(), "end": end.isoformat()}).data


@pytest.fixture(autouse=True)
def pushes():
    with patch.object(office.push_request, "delay"), patch("plane.plivix.meeting_tasks.push_meeting.delay") as delay:
        yield delay


@pytest.fixture
def sara(workspace):
    return Person(workspace)


@pytest.fixture
def ali(workspace):
    return Person(workspace)


@pytest.fixture
def admin(workspace):
    return Person(workspace, workspace_role=20)


@pytest.fixture
def room(workspace):
    return str(Room.objects.create(workspace=workspace, kind="meeting", name="Blue room").id)


def _later(**rest):
    return timezone.now().replace(microsecond=0) + timedelta(**rest)


@pytest.mark.contract
@pytest.mark.django_db
class TestRooms:
    def test_a_new_office_has_rooms_and_one_office_for_each_member(self, workspace, sara, ali):
        guest = Person(workspace, workspace_role=5)
        sara.look()
        rooms = sara.look()["rooms"]
        assert sorted(room["kind"] for room in rooms if not room["owner_id"]) == ["meeting", "team"]
        owners = [room["owner_id"] for room in rooms if room["owner_id"]]
        assert {sara.id, ali.id} <= set(owners) and len(owners) == len(set(owners))
        assert guest.id not in owners
        assert guest.post("", {"room_id": None}).status_code == 403

    def test_someone_who_left_the_workspace_has_no_office(self, sara, ali):
        desk = ali.office()
        WorkspaceMember.objects.filter(member=ali.user).update(is_active=False)
        assert ali.id not in [room["owner_id"] for room in sara.look()["rooms"]]
        assert sara.join(desk).status_code == 404

    def test_who_changes_a_room(self, sara, ali, admin):
        room = sara.post("rooms/", {"name": "Design", "kind": "team"}).data["id"]
        assert ali.patch(f"rooms/{room}/", {"name": "Mine"}).status_code == 403
        assert ali.patch(f"rooms/{room}/", {"access": "closed"}).status_code == 403
        assert ali.join(room).status_code == 200
        assert ali.patch(f"rooms/{room}/", {"access": "closed"}).status_code == 200
        assert ali.patch(f"rooms/{room}/", {"access": "open", "name": "Mine"}).status_code == 403
        assert admin.delete(f"rooms/{room}/").status_code == 400
        ali.post("leave/", {"room_id": room})
        assert admin.delete(f"rooms/{room}/").status_code == 204

    def test_an_office_only_has_a_door(self, sara, ali, admin):
        desk = sara.office()
        assert sara.patch(f"rooms/{desk}/", {"access": "open", "name": "Boss"}).status_code == 200
        assert Room.objects.get(pk=desk).name == ""
        assert admin.patch(f"rooms/{desk}/", {"access": "closed"}).status_code == 403
        assert sara.delete(f"rooms/{desk}/").status_code == 400
        assert sara.post("rooms/", {"name": "Second", "kind": "office"}).status_code == 400

    def test_another_workspace_is_out_of_reach(self, sara, room):
        elsewhere = Workspace.objects.create(name="Other", slug="other", owner=sara.user)
        stranger = Person(elsewhere, workspace_role=20)
        assert stranger.join(room).status_code == 404
        assert stranger.patch(f"rooms/{room}/", {"name": "x"}).status_code == 404
        sara.base = stranger.base
        assert sara.post("", {"room_id": None}).status_code == 403


@pytest.mark.contract
@pytest.mark.django_db
class TestBeingThere:
    def test_a_person_is_in_one_room_at_a_time(self, sara, ali, room):
        sara.join(room)
        assert str(sara.place()) == room
        desk = sara.office()
        sara.join(desk)
        assert str(sara.place()) == desk
        # The page that is still busy leaving the first room changes nothing
        sara.post("leave/", {"room_id": room})
        assert str(sara.place()) == desk
        sara.post("leave/", {"room_id": desk})
        assert sara.place() is None

    def test_who_does_not_come_back_is_gone(self, sara, ali, room):
        sara.join(room)
        long_ago = timezone.now() - office.GONE_AFTER - timedelta(seconds=1)
        Presence.objects.filter(user=sara.user).update(room_seen_at=long_ago)
        # The app is open, but the call is not
        assert sara.place() is None
        Presence.objects.filter(user=sara.user).update(seen_at=long_ago)
        assert sara.id not in [row["user_id"] for row in ali.look()["people"]]

    def test_saying_where_you_are_opens_no_door(self, sara, ali):
        desk = ali.office()
        sara.look(desk)
        assert sara.place() is None

    def test_the_call_of_a_room(self, settings, sara, room):
        assert sara.join(room).data["call"] is None
        assert sara.look()["has_calls"] is False
        settings.LIVEKIT_API_SECRET, settings.LIVEKIT_URL = SECRET, "wss://example.com/livekit"
        call = sara.join(room).data["call"]
        claims = jwt.decode(call["token"], SECRET, algorithms=["HS256"])
        assert claims["sub"] == str(sara.id)
        assert claims["video"]["room"] == room
        assert "roomAdmin" not in claims["video"]

    def test_a_full_room(self, sara, ali, room):
        with patch.object(office, "MAX_IN_ROOM", 1):
            assert sara.join(room).status_code == 200
            assert ali.join(room).status_code == 400
            assert sara.join(room).status_code == 200


@pytest.mark.contract
@pytest.mark.django_db
class TestKnocking:
    def test_knock_and_come_in(self, sara, ali, admin):
        desk = ali.office()
        knock = sara.join(desk)
        assert knock.status_code == 202 and knock.data["call"] is None
        # Pressing again is still the same knock
        assert sara.join(desk).data["request"]["id"] == knock.data["request"]["id"]
        url = f"requests/{knock.data['request']['id']}/"
        assert [row["from_id"] for row in ali.look()["requests"]] == [sara.id]
        assert admin.look()["requests"] == []
        assert admin.post(url, {"accept": True}).status_code == 403
        assert sara.post(url, {"accept": True}).status_code == 403
        assert ali.post(url, {"accept": True}).data["status"] == "accepted"
        assert sara.look()["requests"][0]["status"] == "accepted"
        assert sara.join(desk).status_code == 200
        assert str(sara.place()) == desk

    def test_a_no_stays_a_no(self, sara, ali):
        desk = ali.office()
        url = f"requests/{sara.join(desk).data['request']['id']}/"
        ali.post(url, {"accept": False})
        assert ali.post(url, {"accept": True}).data["status"] == "declined"
        assert sara.join(desk).status_code == 202

    def test_an_old_yes_is_worth_nothing(self, sara, ali):
        desk = ali.office()
        ali.post(f"requests/{sara.join(desk).data['request']['id']}/", {"accept": True})
        RoomRequest.objects.update(created_at=timezone.now() - office.REQUEST_LASTS)
        assert sara.join(desk).status_code == 202

    def test_nobody_to_open(self, sara, ali):
        desk = ali.office()
        Presence.objects.filter(user=ali.user).delete()
        assert sara.join(desk).status_code == 400
        ali.look()
        ali.patch(f"rooms/{desk}/", {"access": "closed"})
        assert sara.join(desk).status_code == 403

    def test_a_shared_room_is_opened_by_who_is_in_it(self, sara, ali, admin, room):
        Room.objects.filter(pk=room).update(access="knock")
        assert sara.join(room).status_code == 200
        knock = ali.join(room)
        assert knock.status_code == 202
        assert len(sara.look()["requests"]) == 1
        assert sara.post(f"requests/{knock.data['request']['id']}/", {"accept": True}).status_code == 200
        assert ali.join(room).status_code == 200

    def test_calling_someone_in(self, sara, ali, admin, room):
        Room.objects.filter(pk=room).update(access="closed")
        assert sara.post(f"rooms/{room}/invite/", {"user_ids": [str(ali.id)]}).status_code == 403
        Room.objects.filter(pk=room).update(access="open")
        sara.join(room)
        sara.patch(f"rooms/{room}/", {"access": "closed"})
        for _ in range(2):
            assert sara.post(f"rooms/{room}/invite/", {"user_ids": [str(ali.id)]}).status_code == 204
        assert len(ali.look()["requests"]) == 1
        assert admin.join(room).status_code == 403
        assert ali.join(room).status_code == 200
        assert ali.look()["requests"] == []

    def test_the_message_on_a_phone(self, sara, ali):
        desk = ali.office()
        for person in (sara, ali):
            PushDevice.objects.create(
                endpoint=f"https://fcm.googleapis.com/{person.id}", p256dh="p", auth="a", created_by=person.user
            )
        knock = sara.join(desk).data["request"]["id"]
        with patch("plane.plivix.office_push.send", return_value=True) as send:
            push_request(str(knock))
            RoomRequest.objects.update(status="accepted")
            push_request(str(knock))
        assert [call.args[0] for call in send.call_args_list] == [f"https://fcm.googleapis.com/{ali.id}"]


@pytest.mark.contract
@pytest.mark.django_db
class TestMeetings:
    def test_only_its_people_see_a_meeting(self, sara, ali, admin, pushes):
        start = _later(hours=2)
        meeting = sara.plan(start, people_ids=[str(ali.id)])
        assert meeting.status_code == 201, meeting.data
        assert pushes.call_args.args == (str(meeting.data["id"]), [str(ali.id)], "invited")
        window = (start - timedelta(hours=1), start + timedelta(hours=1))
        assert len(sara.meetings(*window)) == len(ali.meetings(*window)) == 1
        assert admin.meetings(*window) == []
        url = f"meetings/{meeting.data['id']}/"
        assert admin.patch(url, {"notes": "x"}).status_code == 404
        assert ali.patch(url, {"notes": "We decided"}).data["notes"] == "We decided"
        assert sara.patch(url, {"notes": "Mine", "notes_before": ""}).status_code == 400
        assert sara.patch(url, {"notes": "Both", "notes_before": "We decided"}).status_code == 200
        assert ali.patch(url, {"notes": "x", "title": "Mine"}).status_code == 403
        assert ali.delete(url).status_code == 403
        assert sara.delete(url).status_code == 204

    def test_a_room_is_booked_once(self, sara, ali, room):
        start = _later(hours=2)
        first = sara.plan(start, room_id=room)
        assert first.status_code == 201
        assert ali.plan(start + timedelta(minutes=15), room_id=room).status_code == 400
        assert ali.plan(start + timedelta(minutes=30), room_id=room).status_code == 201
        url = f"meetings/{first.data['id']}/"
        assert sara.patch(url, {"title": "Daily"}).status_code == 200
        assert sara.patch(url, {"ends_at": (start + timedelta(hours=1)).isoformat()}).status_code == 400

    def test_what_is_refused(self, sara, ali):
        start = _later(hours=2)
        assert sara.plan(start, minutes=0).status_code == 400
        assert sara.plan(start, minutes=60 * 13).status_code == 400
        assert sara.plan(_later(days=-1)).status_code == 400
        assert sara.plan(start, time_zone="Mars/Base").status_code == 400
        assert sara.plan(start, room_id=ali.office()).status_code == 400
        bad = sara.client.get(f"{sara.base}meetings/", {"start": "x", "end": "y"})
        assert bad.status_code == 400

    def test_moving_it_tells_the_others(self, sara, ali, pushes):
        meeting = sara.plan(_later(hours=2), people_ids=[str(ali.id)]).data
        Meeting.objects.update(is_reminded=True)
        start = _later(hours=5)
        times = {"starts_at": start.isoformat(), "ends_at": (start + timedelta(minutes=30)).isoformat()}
        assert sara.patch(f"meetings/{meeting['id']}/", times).status_code == 200
        assert pushes.call_args.args == (str(meeting["id"]), [str(ali.id)], "moved")
        assert Meeting.objects.get().is_reminded is False

    def test_its_people_can_go_in_when_it_starts(self, sara, ali, admin, room):
        assert admin.join(room).status_code == 200
        sara.plan(_later(minutes=5), room_id=room, people_ids=[str(ali.id)])
        Room.objects.filter(pk=room).update(access="closed")
        assert [row["title"] for row in ali.look()["meetings"]] == ["Standup"]
        assert ali.join(room).status_code == 200
        assert admin.look()["meetings"] == []

    def test_a_weekday_meeting_comes_back_with_empty_notes(self, sara, ali, room):
        zone = ZoneInfo("Asia/Karachi")
        friday = datetime(2030, 1, 4, 10, tzinfo=zone)
        made = sara.plan(
            friday, room_id=room, people_ids=[str(ali.id)], repeat="weekday", time_zone="Asia/Karachi", notes="Old"
        )
        assert made.status_code == 201, made.data
        row = ali.meetings(friday - timedelta(hours=1), friday + timedelta(days=5))[0]
        assert [at.astimezone(zone).day for at in row["later"]] == [7, 8]
        assert len(ali.meetings(friday + timedelta(days=3), friday + timedelta(days=4))) == 1

        with patch("plane.plivix.meeting_tasks.timezone.now", return_value=friday + timedelta(hours=1)):
            run_meetings()
            run_meetings()
        old, new = Meeting.objects.order_by("starts_at")
        assert (old.notes, old.repeat) == ("Old", "")
        assert (new.notes, new.repeat, new.starts_at) == ("", "weekday", friday + timedelta(days=3))
        assert [person.id for person in new.people.all()] == [ali.id]

    @pytest.mark.parametrize(
        ("zone", "repeat", "first", "expected"),
        [
            # The clocks change on 31 March, and the meeting stays at ten o'clock
            ("Europe/London", "week", datetime(2030, 3, 28, 10), [datetime(2030, 4, 4, 10), datetime(2030, 4, 11, 10)]),
            ("UTC", "month", datetime(2030, 1, 31, 9), [datetime(2030, 2, 28, 9), datetime(2030, 3, 31, 9)]),
            ("UTC", "day", datetime(2030, 12, 31, 9), [datetime(2031, 1, 1, 9), datetime(2031, 1, 2, 9)]),
        ],
    )
    def test_when_it_comes_back(self, sara, zone, repeat, first, expected):
        first = first.replace(tzinfo=ZoneInfo(zone))
        sara.plan(first, repeat=repeat, time_zone=zone)
        row = sara.meetings(first, first + timedelta(days=65))[0]
        assert row["later"][:2] == [at.replace(tzinfo=ZoneInfo(zone)) for at in expected]

    def test_reminder_once(self, sara, ali, pushes):
        meeting = sara.plan(_later(minutes=8), people_ids=[str(ali.id)]).data
        sara.plan(_later(hours=3))
        pushes.reset_mock()
        run_meetings()
        run_meetings()
        assert pushes.call_count == 1
        meeting_id, ids, what = pushes.call_args.args
        assert (meeting_id, set(ids), what) == (str(meeting["id"]), {str(sara.id), str(ali.id)}, "soon")

    def test_the_message_has_the_time_of_the_person(self, sara, ali):
        ali.user.user_timezone = "Asia/Karachi"
        ali.user.save()
        meeting = sara.plan(datetime(2030, 1, 4, 5, tzinfo=ZoneInfo("UTC")), people_ids=[str(ali.id)]).data
        PushDevice.objects.create(endpoint="https://fcm.googleapis.com/1", p256dh="p", auth="a", created_by=ali.user)
        with patch("plane.plivix.office_push.send", return_value=True) as send:
            push_meeting(str(meeting["id"]), [str(ali.id)], "invited")
        assert b"Fri 4 Jan, 10:00" in send.call_args.args[3]
