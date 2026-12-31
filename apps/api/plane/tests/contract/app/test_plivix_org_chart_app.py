# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for the org chart, which Plivix adds to Plane."""

import pytest
from django.core.cache import cache

from plane.db.models import User, Workspace
from plane.plivix.live import workspace_marks
from plane.plivix.models import OrgPerson
from plane.tests.contract.app.test_plivix_app import _user


def _url(workspace, rest=""):
    return f"/api/workspaces/{workspace.slug}/org-chart/{rest}"


def _add(client, workspace, **data):
    response = client.post(_url(workspace, "people/"), data, format="json")
    assert response.status_code == 201, response.data
    return response.data


@pytest.mark.contract
@pytest.mark.django_db
class TestOrgChart:
    def test_members_see_it_only_once_it_is_shared(self, workspace):
        _, admin = _user(workspace, workspace_role=20)
        user, member = _user(workspace)
        boss = _add(admin, workspace, name="Sam", title="CEO")
        _add(admin, workspace, user_id=str(user.id), title="Designer", manager_id=boss["id"])
        assert len(admin.get(_url(workspace)).data["people"]) == 2
        assert member.get(_url(workspace)).data == {"is_shared": False, "people": []}

        assert admin.patch(_url(workspace), {"is_shared": True}, format="json").status_code == 200
        shown = member.get(_url(workspace)).data
        assert shown["is_shared"] and [person["title"] for person in shown["people"]] == ["CEO", "Designer"]

        admin.patch(_url(workspace), {"is_shared": False}, format="json")
        assert member.get(_url(workspace)).data["people"] == []

    def test_only_admins_change_it(self, workspace):
        _, admin = _user(workspace, workspace_role=20)
        _, member = _user(workspace)
        person = _add(admin, workspace, name="Sam")
        url = _url(workspace, f"people/{person['id']}/")
        assert member.patch(_url(workspace), {"is_shared": True}, format="json").status_code == 403
        assert member.post(_url(workspace, "people/"), {"name": "x"}, format="json").status_code == 403
        assert member.patch(url, {"title": "x"}, format="json").status_code == 403
        assert member.delete(url).status_code == 403

    def test_guests_and_other_workspaces_have_no_access(self, workspace):
        other = Workspace.objects.create(name="Other", slug="other", owner=workspace.owner)
        _, outsider = _user(other, workspace_role=20)
        _, admin = _user(workspace, workspace_role=20)
        _, guest = _user(workspace, workspace_role=5)
        person = _add(admin, workspace, name="Sam")
        assert guest.get(_url(workspace)).status_code == 403
        assert outsider.get(_url(workspace)).status_code == 403
        assert outsider.delete(_url(other, f"people/{person['id']}/")).status_code == 404
        response = outsider.post(_url(other, "people/"), {"name": "x", "manager_id": person["id"]}, format="json")
        assert response.status_code == 400

    def test_nobody_reports_to_someone_below_them(self, workspace):
        _, admin = _user(workspace, workspace_role=20)
        top = _add(admin, workspace, name="A")
        middle = _add(admin, workspace, name="B", manager_id=top["id"])
        low = _add(admin, workspace, name="C", manager_id=middle["id"])
        url = _url(workspace, f"people/{top['id']}/")
        for person in (top, middle, low):
            assert admin.patch(url, {"manager_id": person["id"]}, format="json").status_code == 400
        moved = admin.patch(_url(workspace, f"people/{low['id']}/"), {"manager_id": top["id"]}, format="json")
        assert str(moved.data["manager_id"]) == top["id"]

    def test_reports_move_up_when_a_card_is_removed(self, workspace):
        _, admin = _user(workspace, workspace_role=20)
        top = _add(admin, workspace, name="A")
        middle = _add(admin, workspace, name="B", manager_id=top["id"])
        low = _add(admin, workspace, name="C", manager_id=middle["id"])
        assert admin.delete(_url(workspace, f"people/{middle['id']}/")).status_code == 204
        assert str(OrgPerson.objects.get(pk=low["id"]).manager_id) == top["id"]

    def test_a_card_is_a_member_once_or_has_a_name(self, workspace):
        user, admin = _user(workspace, workspace_role=20)
        stranger = User.objects.create(email="stranger@plane.so", username="stranger")
        people = _url(workspace, "people/")
        assert admin.post(people, {"title": "x"}, format="json").status_code == 400
        assert admin.post(people, {"user_id": str(stranger.id)}, format="json").status_code == 400
        card = _add(admin, workspace, name="Bill")
        # They have joined
        joined = admin.patch(_url(workspace, f"people/{card['id']}/"), {"user_id": str(user.id)}, format="json")
        assert joined.status_code == 200 and joined.data["name"] == ""
        assert admin.post(people, {"user_id": str(user.id)}, format="json").status_code == 400

    def test_open_pages_hear_of_a_change(self, workspace):
        def mark():
            cache.delete(f"plivix-live:{workspace.slug}")
            return workspace_marks(workspace.slug)["people"]

        _, admin = _user(workspace, workspace_role=20)
        marks = [mark()]
        _add(admin, workspace, name="Sam")
        marks.append(mark())
        admin.patch(_url(workspace), {"is_shared": True}, format="json")
        marks.append(mark())
        assert len(set(marks)) == 3
