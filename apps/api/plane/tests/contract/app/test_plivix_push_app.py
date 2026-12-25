# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for the notifications on phones, which Plivix adds to Plane."""

import json
from datetime import date, datetime, timezone
from unittest.mock import patch
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from rest_framework.test import APIClient

from plane.db.models import Issue, IssueAssignee, Notification, Project, ProjectMember, User, WorkspaceMember
from plane.plivix import web_push
from plane.plivix.models import PushDevice
from plane.plivix.tasks import push_due_today, push_notifications

URL = "/api/users/me/push-devices/"
PREFERENCES = "/api/users/me/push-preferences/"
# The example in RFC 8291, appendix A
P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"
AUTH = "BTBZMqHH6r4Tts7J_aSIgg"
DEVICE = {"endpoint": "https://fcm.googleapis.com/fcm/send/abc", "p256dh": P256DH, "auth": AUTH}


def _user():
    unique_id = uuid4().hex[:8]
    user = User.objects.create(
        email=f"user-{unique_id}@plane.so", username=f"user_{unique_id}", display_name=f"user {unique_id}"
    )
    client = APIClient()
    client.force_authenticate(user=user)
    return user, client


def _notification(workspace, receiver, actor, issue_id, **activity):
    return Notification.objects.create(
        workspace=workspace,
        project=Project.objects.filter(workspace=workspace).first(),
        sender="in_app:issue_activities:subscribed",
        triggered_by=actor,
        receiver=receiver,
        entity_identifier=issue_id,
        entity_name="issue",
        data={
            "issue": {"name": "Buy the domain", "identifier": "WEB", "sequence_id": 7},
            "issue_activity": {"verb": "updated", "field": "state", "new_value": "Done", **activity},
        },
    )


@pytest.mark.unit
class TestWebPush:
    def test_encrypts_like_the_example_of_the_standard(self):
        private_key = ec.derive_private_key(
            int.from_bytes(web_push.decode("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), "big"), ec.SECP256R1()
        )
        body = web_push.encrypt(
            b"When I grow up, I want to be a watermelon",
            P256DH,
            AUTH,
            private_key=private_key,
            salt=web_push.decode("DGv6ra1nlYgDCS1FRnbzlw"),
        )
        assert web_push.encode(body) == (
            "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PB"
            "ru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
        )

    @pytest.mark.parametrize(
        "endpoint",
        [
            "http://fcm.googleapis.com/x",
            "https://fcm.googleapis.com.example.com/x",
            "https://evilfcm.googleapis.com/x",
            "https://user@fcm.googleapis.com/x",
            "https://fcm.googleapis.com:8000/x",
            "https://plane-db:5432/",
            "https://127.0.0.1/",
            "nonsense",
        ],
    )
    def test_calls_only_known_push_services(self, endpoint):
        with patch("plane.plivix.web_push.requests.post") as post:
            assert web_push.send(endpoint, P256DH, AUTH, b"{}") is False
        post.assert_not_called()

    def test_signs_the_message_for_the_push_service(self):
        with patch("plane.plivix.web_push.requests.post") as post:
            post.return_value.status_code = 201
            assert web_push.send("https://web.push.apple.com/abc", P256DH, AUTH, b"{}") is True
        token = post.call_args.kwargs["headers"]["Authorization"].split("t=")[1].split(",")[0]
        claims = jwt.decode(
            token, web_push.server_key().public_key(), algorithms=["ES256"], audience="https://web.push.apple.com"
        )
        assert claims["exp"]


@pytest.mark.contract
@pytest.mark.django_db
class TestPushDevices:
    def test_needs_a_signed_in_person(self):
        assert APIClient().post(URL, DEVICE, format="json").status_code in (401, 403)

    def test_saves_a_device_once_and_removes_it(self):
        user, client = _user()
        assert client.get(URL).data["public_key"] == web_push.public_key()
        assert client.post(URL, DEVICE, format="json").status_code == 204
        assert client.post(URL, DEVICE, format="json").status_code == 204
        assert PushDevice.objects.get().created_by == user
        assert client.delete(URL, {"endpoint": DEVICE["endpoint"]}, format="json").status_code == 204
        assert not PushDevice.objects.exists()

    def test_a_browser_belongs_to_the_last_person_who_signed_in(self):
        _, first = _user()
        second_user, second = _user()
        first.post(URL, DEVICE, format="json")
        second.post(URL, DEVICE, format="json")
        assert PushDevice.objects.get().created_by == second_user
        first.delete(URL, {"endpoint": DEVICE["endpoint"]}, format="json")
        assert PushDevice.objects.count() == 1

    @pytest.mark.parametrize("change", [{"endpoint": "https://example.com/x"}, {"p256dh": "abc"}, {"auth": "é"}])
    def test_refuses_wrong_details(self, change):
        _, client = _user()
        assert client.post(URL, {**DEVICE, **change}, format="json").status_code == 400


@pytest.mark.contract
@pytest.mark.django_db
class TestPushNotifications:
    def test_sends_one_message_for_each_task_to_the_receiver_only(self, workspace):
        actor, _ = _user()
        receiver, client = _user()
        _, other = _user()
        client.post(URL, DEVICE, format="json")
        client.patch(PREFERENCES, {"changes": True}, format="json")
        other.post(URL, {**DEVICE, "endpoint": DEVICE["endpoint"] + "2"}, format="json")
        issue_id = uuid4()
        ids = [
            str(_notification(workspace, receiver, actor, issue_id, new_value=status).id)
            for status in ("In Progress", "Done")
        ]
        with patch("plane.plivix.push.send", return_value=True) as send:
            push_notifications(ids)
        send.assert_called_once()
        endpoint, _, _, message = send.call_args.args
        assert endpoint == DEVICE["endpoint"]
        assert json.loads(message) == {
            "title": "Buy the domain",
            "body": f"{actor.display_name} changed the status to Done",
            "url": f"/{workspace.slug}/browse/WEB-7/",
            "tag": str(issue_id),
        }

    def test_forgets_a_browser_that_is_gone_and_goes_on_after_an_error(self, workspace):
        actor, _ = _user()
        receiver, client = _user()
        for number in range(3):
            client.post(URL, {**DEVICE, "endpoint": f"{DEVICE['endpoint']}{number}"}, format="json")
        notification = _notification(workspace, receiver, actor, uuid4(), field="comment", verb="created")
        with patch("plane.plivix.push.send", side_effect=[False, ConnectionError, True]) as send:
            push_notifications([str(notification.id)])
        assert send.call_count == 3
        assert PushDevice.objects.count() == 2

    def _bodies(self, ids):
        with patch("plane.plivix.push.send", return_value=True) as send:
            push_notifications([str(pk) for pk in ids])
        return [json.loads(call.args[3])["body"] for call in send.call_args_list]

    def test_each_kind_has_a_switch(self, workspace):
        actor, _ = _user()
        receiver, client = _user()
        client.post(URL, DEVICE, format="json")
        name = actor.display_name
        change = _notification(workspace, receiver, actor, uuid4()).id
        comment = _notification(
            workspace, receiver, actor, uuid4(), field="comment", verb="created", issue_comment="Our price is 500"
        ).id
        assigned = _notification(
            workspace, receiver, actor, uuid4(), field="assignees", new_identifier=str(receiver.id)
        ).id
        # Changes are off until someone asks for them, and what people wrote never shows on a locked phone
        assert self._bodies([change, comment, assigned]) == [f"{name} commented", f"{name} assigned this task to you"]
        assert client.get(PREFERENCES).data["comments"] is True
        answer = client.patch(PREFERENCES, {"comments": False, "changes": True}, format="json")
        assert answer.data["comments"] is False and answer.data["assigned"] is True
        assert self._bodies([change, comment]) == [f"{name} changed the status to Done"]

    def test_many_become_one(self, workspace):
        actor, _ = _user()
        receiver, client = _user()
        client.post(URL, DEVICE, format="json")
        ids = [_notification(workspace, receiver, actor, uuid4(), field="comment", verb="created").id for _ in range(5)]
        assert self._bodies(ids)[2:] == [f"{actor.display_name} commented", "4 new comments", "5 new comments"]

    def test_tells_in_the_morning_what_is_due(self, workspace):
        person, client = _user()
        person.user_timezone = "Asia/Karachi"
        person.save()
        client.post(URL, DEVICE, format="json")
        WorkspaceMember.objects.create(workspace=workspace, member=person, role=15)
        project = Project.objects.create(name="Website", identifier="WEB", workspace=workspace)
        ProjectMember.objects.create(project=project, workspace=workspace, member=person, role=15)
        for name, day in (("Pay the hosting", 25), ("Call the bank", 26)):
            issue = Issue.objects.create(
                name=name, project=project, workspace=workspace, target_date=date(2026, 12, day)
            )
            IssueAssignee.objects.create(issue=issue, assignee=person, project=project, workspace=workspace)
        with patch("plane.plivix.push.send", return_value=True) as send:
            for hour in (3, 4, 5):  # 8, 9 and 10 in Karachi
                now = datetime(2026, 12, 25, hour, tzinfo=timezone.utc)
                with patch("plane.plivix.tasks.timezone.now", return_value=now):
                    push_due_today()
        send.assert_called_once()
        message = json.loads(send.call_args.args[3])
        assert (message["title"], message["body"]) == ("Pay the hosting", "Due today")
