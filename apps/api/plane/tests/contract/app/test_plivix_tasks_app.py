# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for checklists, repeating tasks and custom fields, which Plivix adds to Plane."""

from datetime import date, timedelta
from unittest.mock import patch
from uuid import uuid4

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from plane.bgtasks.issue_activities_task import issue_activity
from plane.db.models import Issue, IssueAssignee, Project, ProjectMember, State, User, WorkspaceMember
from plane.plivix.models import Checklist, ChecklistItem, FieldValue, Repeat
from plane.plivix.repeat import next_date, repeat_task


def _member(space, role=15):
    unique_id = uuid4().hex[:8]
    user = User.objects.create(email=f"user-{unique_id}@plane.so", username=f"user_{unique_id}")
    WorkspaceMember.objects.create(workspace=space.workspace, member=user, role=role)
    ProjectMember.objects.create(project=space, member=user, workspace=space.workspace, role=role)
    client = APIClient()
    client.force_authenticate(user=user)
    return user, client


@pytest.fixture
def space(db, workspace):
    space = Project.objects.create(name="Website", identifier="WEB", workspace=workspace)
    State.objects.create(name="Todo", project=space, group="unstarted", default=True, color="#000000")
    State.objects.create(name="Done", project=space, group="completed", color="#00ff00")
    return space


@pytest.fixture
def task(space):
    return Issue.objects.create(name="Write the report", project=space)


def _url(space, task=None, rest=""):
    url = f"/api/workspaces/{space.workspace.slug}/projects/{space.id}/"
    return f"{url}issues/{task.id}/{rest}" if task else f"{url}{rest}"


@pytest.mark.contract
@pytest.mark.django_db
class TestChecklists:
    def test_member_makes_a_checklist_and_the_list_shows_how_far_it_is(self, space, task):
        user, client = _member(space)
        checklist = client.post(_url(space, task, "checklists/"), {"name": "Before launch"}, format="json")
        assert checklist.status_code == 201, checklist.data
        items = _url(space, task, f"checklists/{checklist.data['id']}/items/")
        first = client.post(items, {"name": "Test", "assignee_id": str(user.id)}, format="json")
        assert first.status_code == 201, first.data
        client.post(items, {"name": "Publish"}, format="json")
        assert client.patch(f"{items}{first.data['id']}/", {"is_done": True}, format="json").status_code == 200

        saved = client.get(_url(space, task, "extras/")).data["checklists"][0]
        assert [(item["name"], item["is_done"]) for item in saved["items"]] == [("Test", True), ("Publish", False)]
        assert client.get(_url(space, rest="extras/")).data["checklists"] == {str(task.id): [1, 2]}

        assert client.delete(f"{items}{first.data['id']}/").status_code == 204
        assert client.delete(_url(space, task, f"checklists/{checklist.data['id']}/")).status_code == 204
        assert not Checklist.objects.exists()

    def test_an_item_is_only_for_people_of_the_space(self, space, task):
        _, client = _member(space)
        outsider = User.objects.create(email="outsider@plane.so", username="outsider")
        checklist = Checklist.objects.create(issue=task)
        url = _url(space, task, f"checklists/{checklist.id}/items/")
        assert client.post(url, {"name": "Test", "assignee_id": str(outsider.id)}, format="json").status_code == 400

    def test_guest_reads_only_own_tasks_and_changes_nothing(self, space, task):
        guest, client = _member(space, role=5)
        ChecklistItem.objects.create(checklist=Checklist.objects.create(issue=task), name="Secret")
        assert client.get(_url(space, task, "extras/")).status_code == 403
        assert client.get(_url(space, rest="extras/")).data["checklists"] == {}
        assert client.post(_url(space, task, "checklists/"), {"name": "Mine"}, format="json").status_code == 403
        Issue.objects.filter(pk=task.pk).update(created_by=guest)
        assert client.get(_url(space, task, "extras/")).status_code == 200

    def test_a_checklist_is_not_reached_through_another_space(self, workspace, space, task):
        other = Project.objects.create(name="Other", identifier="OTH", workspace=workspace)
        _, client = _member(other)
        checklist = Checklist.objects.create(issue=task)
        assert client.delete(_url(other, task, f"checklists/{checklist.id}/")).status_code == 404
        assert client.delete(_url(space, task, f"checklists/{checklist.id}/")).status_code == 403
        assert Checklist.objects.exists()


@pytest.mark.unit
class TestNextDate:
    @pytest.mark.parametrize(
        "start, unit, every, today, expected",
        [
            (date(2026, 12, 25), "day", 1, date(2026, 12, 25), date(2026, 12, 26)),
            (date(2026, 12, 25), "weekday", 1, date(2026, 12, 25), date(2026, 12, 28)),
            (date(2026, 12, 25), "week", 2, date(2026, 12, 20), date(2027, 1, 8)),
            # Three weeks late: it goes on from now, in the same rhythm
            (date(2026, 12, 1), "week", 1, date(2026, 12, 24), date(2026, 12, 29)),
            (date(2027, 1, 31), "month", 1, date(2027, 1, 31), date(2027, 2, 28)),
            (date(2027, 1, 31), "month", 1, date(2027, 3, 5), date(2027, 3, 31)),
            (date(2028, 2, 29), "year", 1, date(2028, 2, 29), date(2029, 2, 28)),
        ],
    )
    def test_dates(self, start, unit, every, today, expected):
        assert next_date(start, unit, every, today) == expected


@pytest.mark.contract
@pytest.mark.django_db(transaction=True)
class TestRepeat:
    def _finish(self, task):
        task.state = State.objects.get(project=task.project, group="completed")
        task.save()

    def test_member_sets_changes_and_removes_it(self, space, task):
        _, client = _member(space)
        url = _url(space, task, "repeat/")
        assert client.put(url, {"unit": "week", "every": 2}, format="json").status_code == 200
        assert client.put(url, {"unit": "month", "new_task": True}, format="json").status_code == 200
        assert client.get(_url(space, task, "extras/")).data["repeat"] == {
            "unit": "month",
            "every": 1,
            "new_task": True,
        }
        assert client.put(url, {"unit": "century"}, format="json").status_code == 400
        assert client.put(url, {"unit": "day", "every": 0}, format="json").status_code == 400
        assert client.delete(url).status_code == 204
        assert client.get(_url(space, task, "extras/")).data["repeat"] is None

    @patch("plane.bgtasks.issue_activities_task.issue_activity.delay")
    def test_a_done_task_opens_again_with_later_dates(self, activity, space, task):
        user, _ = _member(space)
        today = timezone.now().date()
        task.start_date, task.target_date = today - timedelta(days=2), today
        self._finish(task)
        item = ChecklistItem.objects.create(checklist=Checklist.objects.create(issue=task), name="A", is_done=True)
        Repeat.objects.create(issue=task, unit="week")

        repeat_task(str(task.id), str(user.id))
        repeat_task(str(task.id), str(user.id))

        task = Issue.objects.get(pk=task.pk)
        item.refresh_from_db()
        assert (task.state.group, task.completed_at) == ("unstarted", None)
        assert (task.start_date, task.target_date) == (today + timedelta(days=5), today + timedelta(days=7))
        assert item.is_done is False
        assert activity.call_count == 1

    @patch("plane.bgtasks.issue_activities_task.issue_activity.delay")
    def test_or_the_next_task_is_made_and_this_one_stays_done(self, activity, space, task):
        user, _ = _member(space)
        self._finish(task)
        IssueAssignee.objects.create(issue=task, assignee=user, project=space)
        ChecklistItem.objects.create(checklist=Checklist.objects.create(issue=task), name="A", is_done=True)
        Repeat.objects.create(issue=task, unit="day", new_task=True)

        repeat_task(str(task.id), str(user.id))
        repeat_task(str(task.id), str(user.id))

        assert Issue.objects.count() == 2
        copy = Issue.objects.exclude(pk=task.pk).get()
        assert Issue.objects.get(pk=task.pk).state.group == "completed"
        assert (copy.name, copy.state.group, copy.sequence_id) == (task.name, "unstarted", task.sequence_id + 1)
        assert list(copy.assignees.all()) == [user]
        assert [item.is_done for item in copy.plivix_checklists.get().items.all()] == [False]
        assert Repeat.objects.get().issue_id == copy.id

    @patch("plane.bgtasks.issue_activities_task.repeat_task.delay")
    @patch("plane.bgtasks.issue_activities_task.notifications.delay")
    def test_a_change_of_a_repeating_task_is_looked_at(self, _, repeat, space, task):
        user, _ = _member(space)
        change = {
            "type": "issue.activity.updated",
            "requested_data": '{"priority": "high"}',
            "current_instance": '{"priority": "none"}',
            "issue_id": str(task.id),
            "actor_id": str(user.id),
            "project_id": str(space.id),
            "epoch": 1,
        }
        issue_activity(**change)
        repeat.assert_not_called()
        Repeat.objects.create(issue=task, unit="day")
        issue_activity(**change)
        repeat.assert_called_once_with(str(task.id), str(user.id))


@pytest.mark.contract
@pytest.mark.django_db
class TestFields:
    def _field(self, client, space, **data):
        response = client.post(_url(space, rest="fields/"), data, format="json")
        assert response.status_code == 201, response.data
        return response.data["id"]

    @pytest.mark.parametrize(
        "type, good, bad",
        [
            ("text", "Hello", 5),
            ("number", 12.5, "12"),
            ("number", 0, True),
            ("date", "2026-12-25", "2026-13-45"),
            ("checkbox", True, "yes"),
            ("url", "https://plivix.tech", "javascript:alert(1)"),
        ],
    )
    def test_a_value_fits_its_field(self, space, task, type, good, bad):
        _, client = _member(space)
        field = self._field(client, space, name="Extra", type=type)
        url = _url(space, task, f"fields/{field}/")
        assert client.put(url, {"value": bad}, format="json").status_code == 400
        assert client.put(url, {"value": good}, format="json").status_code == 200
        assert client.get(_url(space, task, "extras/")).data["values"] == {field: good}
        assert client.get(_url(space, rest="extras/")).data["values"] == {str(task.id): {field: good}}
        assert client.put(url, {"value": None}, format="json").status_code == 200
        assert client.get(_url(space, task, "extras/")).data["values"] == {}

    def test_dropdown(self, space, task):
        _, client = _member(space)
        assert client.post(_url(space, rest="fields/"), {"name": "Client", "type": "dropdown"}).status_code == 400
        options = [{"id": "a", "name": "Acme", "color": "#2c2163"}, {"id": "b", "name": "Bolt", "color": "#ff0000"}]
        field = self._field(client, space, name="Client", type="dropdown", options=options)
        value = _url(space, task, f"fields/{field}/")
        assert client.put(value, {"value": "c"}, format="json").status_code == 400
        assert client.put(value, {"value": "a"}, format="json").status_code == 200
        # An option that is removed is also removed from the tasks
        response = client.patch(_url(space, rest=f"fields/{field}/"), {"options": options[1:]}, format="json")
        assert response.status_code == 200, response.data
        assert not FieldValue.objects.exists()

    def test_filter_tasks_by_a_field(self, space, task):
        _, client = _member(space)
        other = Issue.objects.create(name="Other", project=space, workspace=space.workspace)
        options = [{"id": "a", "name": "Acme", "color": "#2c2163"}, {"id": "b", "name": "Bolt", "color": "#ff0000"}]
        client_field = self._field(client, space, name="Client", type="dropdown", options=options)
        paid = self._field(client, space, name="Paid", type="checkbox")
        client.put(_url(space, task, f"fields/{client_field}/"), {"value": "a"}, format="json")
        client.put(_url(space, task, f"fields/{paid}/"), {"value": True}, format="json")
        client.put(_url(space, other, f"fields/{paid}/"), {"value": False}, format="json")

        def shown(value):
            response = client.get(_url(space, rest="issues/"), {"plivix_field": value})
            assert response.status_code == 200
            return {row["name"] for row in response.data["results"]}

        both = {task.name, other.name}
        assert shown(f"{client_field}:a") == shown(f"{client_field}:*") == shown(f"{paid}:*") == {task.name}
        assert shown(f"{client_field}:b") == set()
        assert shown(f"{client_field}:-") == shown(f"{paid}:-") == {other.name}
        # A field that is gone, or a value that makes no sense, hides nothing
        assert shown("7f10972e-632f-45ed-8f71-0e71e35a92bc:a") == shown("nonsense") == both

    def test_only_an_admin_deletes_a_field_and_its_type_stays(self, space):
        _, client = _member(space)
        _, admin = _member(space, role=20)
        field = _url(space, rest=f"fields/{self._field(client, space, name='Cost', type='number')}/")
        assert client.patch(field, {"type": "text"}, format="json").status_code == 400
        assert client.patch(field, {"name": "Price"}, format="json").status_code == 200
        assert client.delete(field).status_code == 403
        assert admin.delete(field).status_code == 204

    def test_field_of_another_space(self, workspace, space, task):
        other = Project.objects.create(name="Other", identifier="OTH", workspace=workspace)
        _, client = _member(other)
        user, member = _member(space)
        field = self._field(client, other, name="Cost", type="number")
        assert member.put(_url(space, task, f"fields/{field}/"), {"value": 1}, format="json").status_code == 404


@pytest.mark.contract
@pytest.mark.django_db
class TestFollowers:
    def test_member_sets_who_follows_and_a_guest_only_for_oneself(self, space, task):
        space.guest_view_all_features = True
        space.save()
        user, client = _member(space)
        guest, guest_client = _member(space, role=5)
        url = _url(space, task, "followers/")
        for person in (user, guest, guest):
            assert client.put(f"{url}{person.id}/").status_code == 204
        assert client.get(url).data == [user.id, guest.id]

        assert guest_client.delete(f"{url}{user.id}/").status_code == 403
        assert guest_client.delete(f"{url}{guest.id}/").status_code == 204
        assert client.get(url).data == [user.id]

    def test_only_people_of_the_space_who_see_the_task(self, space, task):
        _, client = _member(space)
        _, guest_client = _member(space, role=5)
        outsider = User.objects.create(email="outsider@plane.so", username="outsider")
        url = _url(space, task, "followers/")
        assert client.put(f"{url}{outsider.id}/").status_code == 404
        assert guest_client.get(url).status_code == 403


@pytest.mark.contract
@pytest.mark.django_db
class TestFavoriteTask:
    def test_a_favorite_task_has_its_name_until_it_is_hidden(self, space, task):
        user, client = _member(space)
        url = f"/api/workspaces/{space.workspace.slug}/user-favorites/"
        data = {"entity_type": "issue", "entity_identifier": str(task.id), "project_id": str(space.id)}
        assert client.post(url, data, format="json").status_code == 200
        assert client.get(url).data[0]["entity_data"]["name"] == "Write the report"

        ProjectMember.objects.filter(member=user).update(role=5)
        assert client.get(url).data[0]["entity_data"] is None
