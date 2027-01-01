# SPDX-License-Identifier: AGPL-3.0-only

# ruff: noqa: F811  Fixtures of the other test file, asked for by name

"""Contract tests for what Plivix Monitor asks: sign-in, who may see whose time, and its account in the public API."""

import base64
import hashlib
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest
from django.core.cache import cache
from django.test import Client
from rest_framework.test import APIClient

from plane.db.models import IssueLink, Project, ProjectMember, User, Workspace, WorkspaceMember
from plane.plivix.models import PushDevice, Team, TimeAccess
from plane.tests.contract.app.test_plivix_app import _user
from plane.tests.contract.app.test_plivix_tasks_app import space, task  # noqa: F401

KEY = "k" * 40
STATE = "s" * 32
VERIFIER = "v" * 43
CHALLENGE = base64.urlsafe_b64encode(hashlib.sha256(VERIFIER.encode()).digest()).rstrip(b"=").decode()
AUTHORIZE = "/auth/monitor/authorize/"
TOKEN = "/auth/monitor/token/"
PEOPLE = "/auth/monitor/people/"
NOTIFY = "/auth/monitor/notify/"


@pytest.fixture(autouse=True)
def _on(settings):
    settings.PLIVIX_MONITOR_URL = "https://monitor.example.com"
    settings.PLIVIX_MONITOR_KEY = KEY
    settings.PLIVIX_MONITOR_WORKSPACE = ""
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    cache.clear()


@pytest.fixture
def server():
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {KEY}")
    return client


@pytest.fixture
def owner(workspace):
    WorkspaceMember.objects.get_or_create(workspace=workspace, member=workspace.owner, defaults={"role": 20})
    client = APIClient()
    client.force_authenticate(user=workspace.owner)
    return client


def _authorize(user=None, **query):
    client = Client()
    if user:
        client.force_login(user)
    return client.get(AUTHORIZE, {"state": STATE, "code_challenge": CHALLENGE, **query})


def _query(response):
    return {key: value[0] for key, value in parse_qs(urlsplit(response["Location"]).query).items()}


def _trade(server, code, verifier=VERIFIER):
    return server.post(TOKEN, {"code": code, "code_verifier": verifier}, format="json")


def _rule(**rest):
    return {
        "access": "self",
        "people_ids": [],
        "team_id": None,
        "live_view": False,
        "remote_control": False,
        **rest,
    }


def _access(workspace, user=None):
    return f"/api/workspaces/{workspace.slug}/time-access/{f'{user.id}/' if user else ''}"


@pytest.mark.contract
@pytest.mark.django_db
class TestSignIn:
    def test_a_member_comes_back_with_a_code_that_works_once(self, workspace, server):
        user, _ = _user(workspace)
        response = _authorize(user, redirect_uri="https://evil.example.com")
        assert response["Location"].startswith("https://monitor.example.com/sso/callback?")
        assert response["Cache-Control"] == "no-store"
        query = _query(response)
        assert query["state"] == STATE
        data = _trade(server, query["code"]).data["user"]
        assert data["id"] == str(user.id) and data["email"] == user.email and data["role"] == 15
        assert not data["workspace_owner"] and data["monitor"]["access"] == "self"
        assert _trade(server, query["code"]).status_code == 400

    def test_a_wrong_verifier_uses_the_code_up(self, workspace, server):
        user, _ = _user(workspace)
        code = _query(_authorize(user))["code"]
        assert _trade(server, code, "w" * 43).status_code == 400
        assert _trade(server, code).status_code == 400

    def test_who_is_signed_out_signs_in_first(self, workspace):
        response = _authorize()
        path = _query(response)["next_path"]
        assert urlsplit(path).path == AUTHORIZE
        assert parse_qs(urlsplit(path).query) == {"state": [STATE], "code_challenge": [CHALLENGE]}

    def test_guests_and_others_are_refused(self, workspace, server):
        guest, _ = _user(workspace, workspace_role=5)
        gone, _ = _user(workspace)
        code = _query(_authorize(gone))["code"]
        WorkspaceMember.objects.filter(member=gone).update(is_active=False)
        assert _trade(server, code).status_code == 400
        outsider, _ = _user(Workspace.objects.create(name="Other", slug="other", owner=workspace.owner))
        for user in (guest, gone, outsider):
            assert _query(_authorize(user)) == {"error": "access_denied", "state": STATE}

    def test_a_bad_request_goes_nowhere(self, workspace):
        user, _ = _user(workspace)
        assert _authorize(user, state="short").status_code == 400
        assert _authorize(user, code_challenge="plain").status_code == 400

    def test_only_with_the_key(self, workspace, server):
        for headers in ({}, {"HTTP_AUTHORIZATION": "Bearer wrong"}, {"HTTP_AUTHORIZATION": KEY}):
            client = APIClient()
            client.credentials(**headers)
            assert client.get(PEOPLE).status_code == 401
            assert client.post(TOKEN, {}, format="json").status_code == 401
            assert client.post(NOTIFY, {}, format="json").status_code == 401

    @pytest.mark.parametrize("name, value", [("URL", ""), ("KEY", ""), ("KEY", "short")])
    def test_everything_is_off_without_the_settings(self, workspace, server, owner, settings, name, value):
        setattr(settings, f"PLIVIX_MONITOR_{name}", value)
        user, _ = _user(workspace)
        assert _authorize(user).status_code == 404
        assert server.get(PEOPLE).status_code == 404
        assert server.post(NOTIFY, _notice(user), format="json").status_code == 404
        assert owner.get(_access(workspace)).status_code == 404
        client = APIClient()
        client.credentials(HTTP_X_API_KEY=value or KEY)
        assert client.get(f"/api/v1/workspaces/{workspace.slug}/projects/").status_code in (401, 403)


@pytest.mark.contract
@pytest.mark.django_db
class TestAccess:
    def _people(self, server):
        return {row["id"]: row for row in server.get(PEOPLE).data["people"]}

    def test_the_owner_decides_who_sees_whom(self, workspace, server, owner):
        lead, _ = _user(workspace)
        first, _ = _user(workspace)
        second, _ = _user(workspace)
        guest, _ = _user(workspace, workspace_role=5)
        team = Team.objects.create(workspace=workspace, name="Design")
        team.members.set([lead, second])
        rule = _rule(access="people", people_ids=[str(first.id)], team_id=str(team.id), live_view=True)
        response = owner.put(_access(workspace, lead), rule, format="json")
        assert response.status_code == 200, response.data
        people = self._people(server)
        assert people[str(lead.id)]["monitor"] == {
            "access": "people",
            "people": sorted([str(first.id), str(second.id)]),
            "live_view": True,
            "remote_control": False,
        }
        assert people[str(lead.id)]["team"] == {"id": str(team.id), "name": "Design"}
        assert people[str(first.id)]["monitor"]["access"] == "self"
        assert people[str(guest.id)]["monitor"]["access"] == "none"
        boss = people[str(workspace.owner_id)]
        assert boss["workspace_owner"] and boss["monitor"]["access"] == "everyone" and boss["monitor"]["live_view"]
        # Who leaves is no longer seen, and a team that is deleted gives nothing
        WorkspaceMember.objects.filter(member=first).update(is_active=False)
        team.delete()
        assert self._people(server)[str(lead.id)]["monitor"]["people"] == []
        assert str(first.id) not in self._people(server)

    def test_no_other_admin_can(self, workspace, owner):
        admin, admin_client = _user(workspace, workspace_role=20)
        member, member_client = _user(workspace)
        for client in (admin_client, member_client):
            assert client.get(_access(workspace)).status_code == 403
            rule = _rule(access="everyone")
            assert client.put(_access(workspace, admin), rule, format="json").status_code == 403
        assert not TimeAccess.objects.exists()
        assert owner.put(_access(workspace, member), _rule(access="everyone"), format="json").status_code == 200
        assert [row["access"] for row in owner.get(_access(workspace)).data] == ["everyone"]

    def test_what_makes_no_sense_is_refused(self, workspace, owner):
        member, _ = _user(workspace)
        guest, _ = _user(workspace, workspace_role=5)
        other = Workspace.objects.create(name="Other", slug="other", owner=workspace.owner)
        outsider, _ = _user(other)
        team = Team.objects.create(workspace=other, name="Theirs")
        assert owner.put(_access(workspace, member), _rule(access="people"), format="json").status_code == 400
        rule = _rule(access="people", people_ids=[str(outsider.id)])
        assert owner.put(_access(workspace, member), rule, format="json").status_code == 400
        rule = _rule(access="people", team_id=str(team.id))
        assert owner.put(_access(workspace, member), rule, format="json").status_code == 404
        assert owner.put(_access(workspace, member), _rule(access="none"), format="json").status_code == 400
        for user in (guest, outsider):
            assert owner.put(_access(workspace, user), _rule(), format="json").status_code == 404
        assert owner.put(_access(workspace, workspace.owner), _rule(), format="json").status_code == 400
        assert owner.get(_access(other)).status_code == 404


@pytest.mark.contract
@pytest.mark.django_db
class TestAccount:
    @pytest.fixture
    def monitor(self):
        client = APIClient()
        client.credentials(HTTP_X_API_KEY=KEY)
        return client

    def test_it_reads_every_space_also_new_ones(self, space, monitor):
        url = f"/api/v1/workspaces/{space.workspace.slug}/projects/"
        assert [row["name"] for row in monitor.get(url).data["results"]] == ["Website"]
        Project.objects.create(name="Secret", identifier="SEC", workspace=space.workspace, network=0)
        assert len(monitor.get(url).data["results"]) == 2
        bot = User.objects.get(is_bot=True)
        assert WorkspaceMember.objects.filter(member=bot).count() == 1
        assert ProjectMember.objects.filter(member=bot).count() == 2

    def test_it_only_changes_links(self, space, task, monitor):
        base = f"/api/v1/workspaces/{space.workspace.slug}/projects/{space.id}/"
        links = f"{base}work-items/{task.id}/links/"
        response = monitor.post(links, {"url": "https://monitor.example.com/t/1", "title": "Time"}, format="json")
        assert response.status_code == 201, response.data
        assert IssueLink.objects.get().created_by.is_bot
        assert monitor.patch(f"{base}work-items/{task.id}/", {"name": "x"}, format="json").status_code == 403
        assert monitor.delete(f"{base}work-items/{task.id}/").status_code == 403
        assert monitor.delete(base).status_code == 403
        task.refresh_from_db()
        assert task.name == "Write the report"

    def test_it_sees_no_other_workspace_and_is_not_listed(self, space, monitor, server):
        other = Workspace.objects.create(name="Other", slug="other", owner=space.workspace.owner)
        assert monitor.get(f"/api/v1/workspaces/{other.slug}/projects/").status_code == 403
        assert monitor.get(f"/api/v1/workspaces/{space.workspace.slug}/projects/").status_code == 200
        assert "Plivix Monitor" not in [row["name"] for row in server.get(PEOPLE).data["people"]]

    def test_the_account_cannot_sign_in(self, space, monitor):
        monitor.get(f"/api/v1/workspaces/{space.workspace.slug}/projects/")
        assert _query(_authorize(User.objects.get(is_bot=True)))["error"] == "access_denied"

    def test_other_keys_still_work(self, workspace, api_key_client):
        assert api_key_client.get(f"/api/v1/workspaces/{workspace.slug}/projects/").status_code == 200
        client = APIClient()
        client.credentials(HTTP_X_API_KEY=uuid4().hex)
        assert client.get(f"/api/v1/workspaces/{workspace.slug}/projects/").status_code in (401, 403)


def _notice(*users, **rest):
    return {
        "user_ids": [str(user.id) for user in users],
        "title": "Please start your timer",
        "body": "Plivix asks you to turn your timer on.",
        "url": "https://monitor.example.com/sso?next=/start",
        **rest,
    }


def _device(user, name):
    return PushDevice.objects.create(
        created_by=user, endpoint=f"https://fcm.googleapis.com/fcm/send/{name}", p256dh="p", auth="a"
    )


@pytest.mark.contract
@pytest.mark.django_db
class TestNotify:
    def test_it_reaches_the_devices_and_the_open_app(self, workspace, server):
        user, client = _user(workspace)
        other, other_client = _user(workspace)
        for name in ("phone", "gone", "broken"):
            _device(user, name)

        def send(endpoint, p256dh, auth, message):
            if endpoint.endswith("broken"):
                raise OSError("No answer")
            return not endpoint.endswith("gone")

        with patch("plane.plivix.push.send", side_effect=send) as sent:
            response = server.post(NOTIFY, _notice(user, other), format="json")
        assert response.status_code == 200, response.data
        assert response.data["results"] == {
            str(user.id): {"app": True, "devices": 1},
            str(other.id): {"app": True, "devices": 0},
        }
        assert sent.call_count == 3
        assert {device.endpoint[-5:] for device in PushDevice.objects.all()} == {"phone", "roken"}

        live = f"/api/workspaces/{workspace.slug}/live/"
        notice = client.get(live).data["notice"]
        assert notice["title"] == "Please start your timer"
        # Someone else, or an older card, closes nothing
        other_client.delete(f"/api/users/me/monitor-notice/{notice['id']}/")
        client.delete("/api/users/me/monitor-notice/old/")
        assert client.get(live).data["notice"] == notice
        assert client.delete(f"/api/users/me/monitor-notice/{notice['id']}/").status_code == 204
        assert client.get(live).data["notice"] is None
        assert other_client.get(live).data["notice"]

    def test_only_active_members_get_it(self, workspace, server):
        guest, _ = _user(workspace, workspace_role=5)
        gone, _ = _user(workspace)
        WorkspaceMember.objects.filter(member=gone).update(is_active=False)
        outsider, _ = _user(Workspace.objects.create(name="Other", slug="other", owner=workspace.owner))
        with patch("plane.plivix.push.send") as sent:
            response = server.post(NOTIFY, _notice(guest, gone, outsider), format="json")
        assert response.data == {"results": {}} and not sent.called

    @pytest.mark.parametrize(
        "change",
        [
            {"url": "http://monitor.example.com/"},
            {"url": "https://evil.example.com/"},
            {"url": "https://monitor.example.com@evil.example.com/"},
            {"url": "https://monitor.example.com\\@evil.example.com/"},
            {"url": "javascript:alert(1)"},
            {"url": "/start"},
            {"title": ""},
            {"title": "x" * 81},
            {"user_ids": []},
            {"user_ids": ["me"]},
        ],
    )
    def test_a_bad_notice_is_refused(self, workspace, server, change):
        user, _ = _user(workspace)
        assert server.post(NOTIFY, _notice(user, **change), format="json").status_code == 400
