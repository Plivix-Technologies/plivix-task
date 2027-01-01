# SPDX-License-Identifier: AGPL-3.0-only

"""Contract tests for editing the details of a person, which Plivix adds to Plane."""

from unittest.mock import patch
from uuid import uuid4

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from plane.db.models import FileAsset, User, Workspace, WorkspaceMember
from plane.license.models import Instance, InstanceAdmin


def _user(workspace, role=15):
    unique_id = uuid4().hex[:8]
    user = User.objects.create(email=f"user-{unique_id}@plane.so", username=unique_id, display_name=unique_id)
    WorkspaceMember.objects.create(workspace=workspace, member=user, role=role)
    client = APIClient()
    client.force_authenticate(user=user)
    return user, client


def _url(workspace, user):
    return f"/api/workspaces/{workspace.slug}/people/{user.id}/"


def _picture(user, entity_type="USER_AVATAR"):
    return FileAsset.objects.create(attributes={}, asset=uuid4().hex, size=1, user=user, entity_type=entity_type)


@pytest.fixture
def person(db, workspace):
    return _user(workspace)[0]


@pytest.fixture
def admin(db, workspace):
    return _user(workspace, role=20)


@pytest.mark.contract
@pytest.mark.django_db
class TestPeople:
    def test_admin_changes_the_details_and_open_apps_notice(self, workspace, person, admin):
        _, client = admin
        live = f"/api/workspaces/{workspace.slug}/live/"
        members = f"/api/workspaces/{workspace.slug}/members/"
        # The test before this one may have left its look at a workspace of the same name
        cache.delete(f"plivix-live:{workspace.slug}")
        with patch("plane.plivix.live.SHARED_FOR", 0):
            before = client.get(live).data["people"]
            details = {
                "display_name": " Muneeb Awan ",
                "first_name": "Muneeb",
                "last_name": "",
                "job_title": "Designer",
            }
            response = client.patch(_url(workspace, person), details, format="json")
            assert response.status_code == 204, response.data
            assert client.get(live).data["people"] != before
        shown = next(row for row in client.get(members).data if str(row["member"]["id"]) == str(person.id))
        assert shown["member"]["display_name"] == "Muneeb Awan"
        assert shown["member"]["first_name"] == "Muneeb"
        assert shown["company_role"] == "Designer"

    @pytest.mark.parametrize("role", [5, 15])
    def test_only_admins(self, workspace, person, role):
        _, client = _user(workspace, role=role)
        assert client.patch(_url(workspace, person), {"display_name": "X"}, format="json").status_code == 403
        assert client.post(f"{_url(workspace, person)}picture/", {}, format="json").status_code == 403

    @pytest.mark.parametrize(
        "data",
        [
            {"email": "new@plane.so"},
            {"password": "x"},
            {"role": 20},
            {"display_name": ""},
            {"display_name": "a<b>"},
            {"display_name": "a" * 51},
            {"first_name": "see https://bad.example"},
            {"job_title": "https://bad.example"},
        ],
    )
    def test_refused_details(self, workspace, person, admin, data):
        response = admin[1].patch(_url(workspace, person), {"last_name": "New", **data}, format="json")
        assert response.status_code == 400
        person.refresh_from_db()
        assert person.last_name == ""

    def test_only_people_of_this_workspace(self, workspace, admin):
        other = Workspace.objects.create(name="Other", slug="other", owner=admin[0])
        stranger, _ = _user(other)
        assert admin[1].patch(_url(workspace, stranger), {"display_name": "X"}, format="json").status_code == 404
        gone, _ = _user(workspace)
        WorkspaceMember.objects.filter(member=gone).update(is_active=False)
        assert admin[1].patch(_url(workspace, gone), {"display_name": "X"}, format="json").status_code == 404

    def test_the_owner_changes_their_own(self, workspace, admin, session_client, create_user):
        assert workspace.owner == create_user
        assert admin[1].patch(_url(workspace, create_user), {"job_title": "X"}, format="json").status_code == 403
        assert session_client.patch(_url(workspace, create_user), {"job_title": "X"}, format="json").status_code == 204

    def test_an_account_shared_with_a_workspace_of_others(self, workspace, person, admin, create_user):
        user, client = admin
        other = Workspace.objects.create(name="Other", slug="other", owner=create_user)
        WorkspaceMember.objects.create(workspace=other, member=person, role=15)
        url = _url(workspace, person)
        assert client.patch(url, {"display_name": "X"}, format="json").status_code == 403
        assert client.post(f"{url}picture/", {}, format="json").status_code == 403
        # The job title is only this workspace's
        assert client.patch(url, {"job_title": "Designer"}, format="json").status_code == 204
        assert WorkspaceMember.objects.get(workspace=other, member=person).company_role is None

        instance = Instance.objects.create(
            instance_name="Test", instance_id=uuid4().hex, current_version="1", last_checked_at=timezone.now()
        )
        InstanceAdmin.objects.create(instance=instance, user=user)
        assert client.patch(url, {"display_name": "X"}, format="json").status_code == 204

    def test_picture(self, workspace, person, admin):
        _, client = admin
        url = _url(workspace, person)
        file = {"name": "me.png", "type": "image/png", "size": 100}
        with patch("plane.plivix.people.S3Storage") as storage:
            storage.return_value.generate_presigned_post.return_value = {"url": "x", "fields": {}}
            assert client.post(f"{url}picture/", {**file, "type": "text/html"}, format="json").status_code == 400
            response = client.post(f"{url}picture/", file, format="json")
        assert response.status_code == 200, response.data
        person.refresh_from_db()
        assert person.avatar_asset_id is None

        old = _picture(person)
        User.objects.filter(pk=person.pk).update(avatar_asset=old, avatar="https://old.example/a.png")
        with patch("plane.plivix.people.get_asset_object_metadata"):
            chosen = client.patch(url, {"avatar_asset": response.data["asset_id"]}, format="json")
        assert chosen.status_code == 204, chosen.data
        person.refresh_from_db()
        assert (str(person.avatar_asset_id), person.avatar) == (response.data["asset_id"], "")
        assert person.avatar_asset.is_uploaded
        assert not FileAsset.objects.filter(pk=old.pk).exists()

        assert client.patch(url, {"avatar_asset": None}, format="json").status_code == 204
        person.refresh_from_db()
        assert person.avatar_url is None

    def test_only_a_picture_of_that_person(self, workspace, person, admin):
        user, client = admin
        for asset in (_picture(user), _picture(person, "USER_COVER")):
            response = client.patch(_url(workspace, person), {"avatar_asset": str(asset.id)}, format="json")
            assert response.status_code == 404
