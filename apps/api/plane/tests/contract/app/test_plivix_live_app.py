# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for the marks that tell an open page what changed."""

from uuid import uuid4

import pytest
from django.core.cache import cache
from django.utils import timezone

from plane.db.models import IssueActivity, Label, Module, Notification, Project
from plane.plivix.models import Channel, ChannelMember, Field, FieldValue, Folder, FolderList, Message
from plane.tests.contract.app.test_plivix_push_app import _notification, _user
from plane.tests.contract.app.test_plivix_tasks_app import _member, space, task  # noqa: F401

pytestmark = [pytest.mark.contract, pytest.mark.django_db]


@pytest.fixture
def look(space):  # noqa: F811
    user, client = _member(space)

    def look():
        cache.delete(f"plivix-live:{space.workspace.slug}")
        response = client.get(f"/api/workspaces/{space.workspace.slug}/live/")
        assert response.status_code == 200, response.data
        return response.data

    look.user, look.client = user, client
    return look


def _changed(before, after):
    return {part for part in after if before[part] != after[part]}


def test_nothing_changes_by_looking(look, task):  # noqa: F811
    assert _changed(look(), look()) == set()


def test_a_changed_new_or_deleted_task_marks_only_the_tasks_of_its_space(look, space, task):  # noqa: F811
    marks = look()
    task.name = "Write a better report"
    task.save()
    changed = look()
    assert _changed(marks, changed) == {"tasks"}
    assert set(changed["tasks"]) == {str(space.id)}
    task.delete()
    assert _changed(changed, look()) == {"tasks"}


def test_what_belongs_to_a_task_marks_the_tasks(look, space, task):  # noqa: F811
    marks = look()
    IssueActivity.objects.create(issue=task, project=space, field="labels", verb="updated")
    after_activity = look()
    assert _changed(marks, after_activity) == {"tasks"}
    field = Field.objects.create(project=space, name="Price", type="number")
    value = FieldValue.objects.create(field=field, issue=task, value=1)
    before = look()
    value.value = 2
    value.save()
    assert _changed(before, look()) == {"tasks"}


def test_a_list_that_moves_to_another_folder_marks_the_space(look, space):  # noqa: F811
    folders = [Folder.objects.create(project=space, name=name) for name in ("One", "Two")]
    place = FolderList.objects.create(module=Module.objects.create(project=space, name="List"), folder=folders[0])
    marks = look()
    place.folder = folders[1]
    place.save()
    moved = look()
    assert _changed(marks, moved) == {"setup"}
    Label.objects.create(project=space, workspace=space.workspace, name="Urgent")
    assert _changed(moved, look()) == {"setup"}


def test_the_inbox_counts_what_is_unread_for_this_person(look, workspace):
    marks = look()
    row = {"workspace": workspace, "entity_name": "issue", "title": "x"}
    Notification.objects.create(receiver=workspace.owner, sender="in_app", **row)
    assert _changed(marks, look()) == set()
    Notification.objects.create(receiver=look.user, sender="in_app", **row)
    Notification.objects.create(receiver=look.user, sender="in_app:mentioned", **row)
    after = look()
    assert (after["unread"], after["unread_mentions"]) == (1, 1)
    assert after["inbox"] != marks["inbox"]


def test_news_says_one_thing_for_each_task_and_leaves_out_what_is_turned_off(look, workspace):
    start = timezone.now().isoformat()
    first, second = uuid4(), uuid4()
    _notification(workspace, look.user, workspace.owner, first, field="comment", verb="created")
    mine = {"field": "assignees", "new_identifier": str(look.user.id)}
    _notification(workspace, look.user, workspace.owner, first, **mine)
    # Changes of a task are off until someone turns them on
    _notification(workspace, look.user, workspace.owner, second)
    news = look.client.get(f"/api/workspaces/{workspace.slug}/live/news/", {"since": start}).data
    assert len(news) == 1
    assert news[0]["body"].endswith("assigned this task to you")
    assert news[0]["url"] == f"/{workspace.slug}/browse/WEB-7/"
    assert len(news[0]["ids"]) == 2
    later = {"since": timezone.now().isoformat()}
    assert look.client.get(f"/api/workspaces/{workspace.slug}/live/news/", later).data == []
    assert look.client.get(f"/api/workspaces/{workspace.slug}/live/news/").status_code == 400


def test_a_chat_message_marks_only_the_chat_of_its_people(look, workspace):
    channel = Channel.objects.create(workspace=workspace, name="General")
    marks = look()
    Message.objects.create(channel=channel, html="<p>Hi</p>")
    assert _changed(marks, look()) == set()
    ChannelMember.objects.create(channel=channel, user=look.user)
    joined = look()
    Message.objects.create(channel=channel, html="<p>Again</p>")
    assert _changed(joined, look()) == {"chat"}


def test_shows_only_spaces_of_the_person_and_nothing_to_others(look, space, workspace):  # noqa: F811
    Project.objects.create(name="Secret", identifier="SEC", workspace=workspace)
    assert set(look()["setup"]) == {str(space.id)}
    assert _user()[1].get(f"/api/workspaces/{workspace.slug}/live/").status_code == 403
