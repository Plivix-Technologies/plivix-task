# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for the inbox: what waits for later comes back, and all can be cleared at once."""

from datetime import timedelta

import pytest
from django.utils import timezone

from plane.db.models import Notification
from plane.tests.contract.app.test_plivix_app import _user

pytestmark = pytest.mark.django_db


@pytest.fixture
def inbox(workspace):
    user, client = _user(workspace)
    base = f"/api/workspaces/{workspace.slug}/"

    def add(name, **rest):
        return Notification.objects.create(
            workspace=workspace, receiver=user, entity_name="issue", title=name, **{"sender": "in_app", **rest}
        )

    def titles(query=""):
        response = client.get(f"{base}users/notifications/{query}")
        assert response.status_code == 200
        return {row["title"] for row in response.data}

    add.client, add.base, add.titles = client, base, titles
    return add


def test_what_waits_for_later_comes_back(inbox):
    now = timezone.now()
    inbox("now")
    inbox("later", snoozed_till=now + timedelta(days=1))
    inbox("came back", snoozed_till=now - timedelta(minutes=1))
    assert inbox.titles() == {"now", "came back"}
    assert inbox.titles("?snoozed=true") == {"later"}
    count = inbox.client.get(f"{inbox.base}users/notifications/unread/").data
    assert count["total_unread_notifications_count"] == 2


def test_clear_all_keeps_mentions_and_later(inbox, workspace):
    inbox("news")
    inbox("mention", sender="in_app:issue_activities:mentioned")
    inbox("later", snoozed_till=timezone.now() + timedelta(days=1))
    other = Notification.objects.create(
        workspace=workspace, receiver=_user(workspace)[0], entity_name="issue", title="other", sender="in_app"
    )
    assert inbox.client.post(f"{inbox.base}inbox/clear/", {}, format="json").status_code == 204
    assert inbox.titles() == set()
    assert inbox.titles("?mentioned=true") == {"mention"}
    assert inbox.titles("?snoozed=true") == {"later"}
    inbox.client.post(f"{inbox.base}inbox/clear/", {"mentions": True}, format="json")
    assert inbox.titles("?archived=true&mentioned=all") == {"news", "mention"}
    other.refresh_from_db()
    assert other.archived_at is None


def test_only_people_of_the_workspace_clear(inbox, workspace):
    from plane.db.models import WorkspaceMember

    WorkspaceMember.objects.all().update(is_active=False)
    assert inbox.client.post(f"{inbox.base}inbox/clear/", {}, format="json").status_code == 403
