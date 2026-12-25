# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for chat, which Plivix adds to Plane."""

import json
from unittest.mock import patch

import pytest

from plane.db.models import Workspace, WorkspaceMember
from plane.plivix.chat import PAGE_SIZE
from plane.plivix.chat_push import push_message
from plane.plivix.models import Channel, Message, PushDevice
from plane.tests.contract.app.test_plivix_app import _user


def _mention(user):
    return f'<mention-component id="1" entity_identifier="{user.id}" entity_name="user_mention"></mention-component>'


class Chat:
    """One person in the chat of a workspace."""

    def __init__(self, workspace, **rest):
        self.user, self.client = _user(workspace, **rest)
        self.base = f"/api/workspaces/{workspace.slug}/chat/"

    def __getattr__(self, method):
        def request(path, data=None):
            return getattr(self.client, method)(f"{self.base}{path}", data, format="json")

        return request

    def make(self, name, **rest):
        response = self.post("channels/", {"name": name, **rest})
        assert response.status_code == 201, response.data
        return response.data["id"]

    def direct(self, *others):
        return self.post("direct/", {"member_ids": [str(other.user.id) for other in others]})

    def say(self, channel, html="<p>Hello</p>", **rest):
        response = self.post(f"channels/{channel}/messages/", {"html": html, **rest})
        assert response.status_code == 201, response.data
        return response.data

    def messages(self, channel, query=""):
        response = self.client.get(f"{self.base}channels/{channel}/messages/{query}")
        assert response.status_code == 200, response.data
        return response.data

    def row(self, channel):
        rows = self.client.get(f"{self.base}channels/").data
        return next((row for row in rows if str(row["id"]) == str(channel)), None)


@pytest.fixture
def sara(workspace):
    return Chat(workspace)


@pytest.fixture
def ali(workspace):
    return Chat(workspace)


@pytest.fixture
def guest(workspace):
    return Chat(workspace, workspace_role=5)


@pytest.mark.contract
@pytest.mark.django_db
class TestChannels:
    def test_an_open_channel_is_for_everyone_but_guests(self, sara, ali, guest):
        channel = sara.make("#Web  Design")
        assert sara.row(channel)["name"] == "web-design"
        assert ali.row(channel)["is_member"] is False
        assert ali.post(f"channels/{channel}/members/").data["is_member"] is True
        assert guest.row(channel) is None
        assert guest.post(f"channels/{channel}/members/").status_code == 404
        assert guest.post("channels/", {"name": "x"}).status_code == 403

    def test_a_private_channel_is_only_for_its_people(self, sara, ali, guest, workspace):
        channel = sara.make("secret", is_private=True, member_ids=[str(guest.user.id)])
        sara.say(channel)
        assert ali.row(channel) is None
        for path in ("messages/", "members/", "read/"):
            assert ali.post(f"channels/{channel}/{path}", {"html": "<p>x</p>"}).status_code == 404
        assert ali.get(f"channels/{channel}/messages/").status_code == 404
        assert len(guest.messages(channel)["messages"]) == 1
        # Not even an admin finds it, and its name does not show itself
        admin = Chat(workspace, workspace_role=20)
        assert admin.row(channel) is None
        assert admin.delete(f"channels/{channel}/").status_code == 404
        assert ali.make("secret") != channel

    def test_other_workspaces_have_no_access(self, sara):
        channel = sara.make("general")
        other = Workspace.objects.create(name="Other", slug="other", owner=sara.user)
        outsider = Chat(other)
        assert outsider.get(f"channels/{channel}/messages/").status_code == 404
        outsider.base = sara.base
        assert outsider.get("channels/").status_code == 403
        assert sara.direct(outsider).status_code == 400

    def test_someone_who_left_the_workspace_is_out(self, sara, ali):
        channel = sara.make("general", member_ids=[str(ali.user.id)])
        WorkspaceMember.objects.filter(member=ali.user).update(is_active=False)
        assert ali.get(f"channels/{channel}/messages/").status_code == 403

    def test_only_its_maker_and_admins_delete_a_channel(self, sara, ali, workspace):
        channel = sara.make("general", member_ids=[str(ali.user.id)])
        assert ali.patch(f"channels/{channel}/", {"topic": "Everything"}).data["topic"] == "Everything"
        assert ali.patch(f"channels/{channel}/", {"is_private": True}).status_code == 403
        assert ali.delete(f"channels/{channel}/").status_code == 403
        assert Chat(workspace, workspace_role=20).delete(f"channels/{channel}/").status_code == 204

    def test_names_are_unique(self, sara):
        channel = sara.make("general")
        assert sara.post("channels/", {"name": "General"}).status_code == 400
        assert sara.patch(f"channels/{channel}/", {"name": "general"}).status_code == 200
        assert sara.post("channels/", {"name": " # "}).status_code == 400

    def test_leave_and_mute(self, sara, ali):
        channel = sara.make("general", member_ids=[str(ali.user.id)])
        assert ali.patch(f"channels/{channel}/members/", {"is_muted": True}).data["is_muted"] is True
        assert sara.row(channel)["is_muted"] is False
        assert ali.delete(f"channels/{channel}/members/").status_code == 204
        assert ali.row(channel)["is_member"] is False


@pytest.mark.contract
@pytest.mark.django_db
class TestConversations:
    def test_the_same_people_get_the_same_conversation(self, sara, ali, guest):
        first = sara.direct(ali).data
        assert first["is_direct"] and len(first["member_ids"]) == 2
        assert ali.direct(sara).data["id"] == first["id"]
        assert sara.direct(ali, guest).data["id"] != first["id"]
        assert guest.row(first["id"]) is None
        assert guest.get(f"channels/{first['id']}/messages/").status_code == 404

    def test_it_cannot_be_opened_to_others(self, sara, ali, guest):
        channel = sara.direct(ali).data["id"]
        assert sara.post(f"channels/{channel}/members/", {"member_ids": [str(guest.user.id)]}).status_code == 400
        assert sara.patch(f"channels/{channel}/", {"is_private": False}).status_code == 400
        assert sara.delete(f"channels/{channel}/").status_code == 400
        sara.say(channel, _mention(guest.user))
        assert guest.row(channel) is None


@pytest.mark.contract
@pytest.mark.django_db
class TestMessages:
    def test_unread_and_read(self, sara, ali):
        channel = sara.make("general", member_ids=[str(ali.user.id)])
        sara.say(channel)
        last = sara.say(channel, f"<p>Look {_mention(ali.user)}</p>")
        assert (ali.row(channel)["unread"], ali.row(channel)["unread_mentions"]) == (2, 1)
        assert sara.row(channel)["unread"] == 0
        assert ali.post(f"channels/{channel}/read/", {"read_at": last["created_at"]}).status_code == 204
        assert ali.row(channel)["unread"] == 0

    def test_threads(self, sara, ali):
        channel = sara.make("general")
        parent = sara.say(channel)
        reply = ali.say(channel, "<p>Yes</p>", parent_id=str(parent["id"]))
        rows = sara.messages(channel)["messages"]
        assert [row["reply_count"] for row in rows] == [1]
        thread = sara.messages(channel, f"?thread={parent['id']}")
        assert [row["id"] for row in thread["messages"]] == [reply["id"]]
        assert thread["parent"]["id"] == parent["id"]
        # a reply has no replies, and a thread stays in its channel
        again = {"html": "<p>x</p>", "parent_id": str(reply["id"])}
        assert sara.post(f"channels/{channel}/messages/", again).status_code == 404
        elsewhere = {"html": "<p>x</p>", "parent_id": str(parent["id"])}
        assert sara.post(f"channels/{sara.make('other')}/messages/", elsewhere).status_code == 404

    def test_edit_and_delete(self, sara, ali, workspace):
        channel = sara.make("general")
        message = sara.say(channel)
        url = f"channels/{channel}/messages/{message['id']}/"
        assert ali.patch(url, {"html": "<p>x</p>"}).status_code == 403
        ali.say(channel, parent_id=str(message["id"]))
        assert ali.patch(url, {"html": "<p>x</p>"}).status_code == 403
        assert ali.delete(url).status_code == 403
        assert sara.patch(url, {"html": "<p>Bye</p>"}).data["edited_at"]
        assert Chat(workspace, workspace_role=20).delete(url).status_code == 204
        # it has a reply, so its place stays, without the text
        row = sara.messages(channel)["messages"][0]
        assert row["is_deleted"] and row["html"] == ""
        alone = sara.say(channel)
        assert sara.delete(f"channels/{channel}/messages/{alone['id']}/").status_code == 204
        assert len(sara.messages(channel)["messages"]) == 1

    def test_an_admin_cannot_delete_in_a_conversation(self, sara, workspace):
        admin = Chat(workspace, workspace_role=20)
        channel = sara.direct(admin).data["id"]
        message = sara.say(channel)
        assert admin.delete(f"channels/{channel}/messages/{message['id']}/").status_code == 403

    def test_unsafe_and_empty_text(self, sara):
        channel = sara.make("general")
        assert "script" not in sara.say(channel, "<p>Hi</p><script>alert(1)</script>")["html"]
        for html in ("", "<p></p>", "<p> </p><script>x</script>", "<p>" + "x" * 30_000 + "</p>", None, 5):
            assert sara.post(f"channels/{channel}/messages/", {"html": html}).status_code == 400

    def test_reactions(self, sara, ali):
        channel = sara.make("general", member_ids=[str(ali.user.id)])
        message = sara.say(channel)
        url = f"channels/{channel}/messages/{message['id']}/reactions/"
        sara.post(url, {"emoji": "128077"})
        assert len(ali.post(url, {"emoji": "128077"}).data["reactions"][0]["user_ids"]) == 2
        assert ali.post(url, {"emoji": "128077"}).data["reactions"][0]["user_ids"] == [sara.user.id]

    def test_older_messages_come_in_pages(self, sara):
        channel = sara.make("general")
        for number in range(PAGE_SIZE + 3):
            Message.objects.create(channel_id=channel, html=f"<p>{number}</p>", created_by=sara.user)
        first = sara.messages(channel)
        assert first["messages"][0]["html"] == f"<p>{PAGE_SIZE + 2}</p>"
        second = sara.messages(channel, f"?before={first['before']}")
        assert [row["html"] for row in second["messages"]] == ["<p>2</p>", "<p>1</p>", "<p>0</p>"]
        assert second["before"] is None


@pytest.mark.contract
@pytest.mark.django_db
class TestPush:
    @pytest.fixture
    def sent(self):
        with patch("plane.plivix.push.send", return_value=True) as send:
            yield lambda: {call.args[0]: json.loads(call.args[3]) for call in send.call_args_list}

    def _device(self, *people):
        for person in people:
            PushDevice.objects.create(endpoint=person.user.username, p256dh="x", auth="x", created_by=person.user)

    def test_a_channel_only_tells_who_is_mentioned(self, sara, ali, guest, workspace, sent):
        other = Chat(workspace)
        self._device(sara, ali, other)
        channel = sara.make("general", member_ids=[str(other.user.id)])
        # Ali was not in the channel yet
        message = sara.say(channel, f"<p>Look {_mention(ali.user)} at <b>this</b></p>")
        push_message(message["id"])
        assert list(sent()) == [ali.user.username]
        notification = sent()[ali.user.username]
        assert notification["title"] == f"{sara.user.display_name} in #general"
        assert notification["body"] == "Sent a message"
        assert ali.row(channel)["is_member"] is True

    def test_a_conversation_tells_everyone_who_did_not_mute_it(self, sara, ali, guest, sent):
        self._device(sara, ali, guest)
        channel = sara.direct(ali, guest).data["id"]
        guest.patch(f"channels/{channel}/members/", {"is_muted": True})
        push_message(sara.say(channel)["id"])
        assert list(sent()) == [ali.user.username]

    def test_a_reply_tells_who_took_part(self, sara, ali, guest, sent):
        self._device(sara, ali, guest)
        channel = sara.make("general", member_ids=[str(guest.user.id)])
        parent = sara.say(channel)
        push_message(ali.say(channel, parent_id=str(parent["id"]))["id"])
        assert list(sent()) == [sara.user.username]
        assert f"?thread={parent['id']}" in sent()[sara.user.username]["url"]

    def test_deleting_a_channel_takes_its_messages(self, sara):
        channel = sara.make("general")
        sara.say(channel)
        assert sara.delete(f"channels/{channel}/").status_code == 204
        assert not Channel.objects.exists() and not Message.objects.exists()
