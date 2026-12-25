# SPDX-License-Identifier: AGPL-3.0-only

"""The account that Plivix Monitor uses in the public API (/api/v1), with the key that both servers share.

It reads every space of one workspace, and may add, change and remove links on tasks. Nothing else.
"""

import secrets
import uuid
from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.permissions import SAFE_METHODS

from plane.app.permissions import ROLE
from plane.db.models import Project, ProjectMember, User, Workspace, WorkspaceMember

BOT_TYPE = "PLIVIX_MONITOR"
# A short key could be guessed
MIN_KEY_LENGTH = 32


def is_on():
    return bool(settings.PLIVIX_MONITOR_URL) and len(settings.PLIVIX_MONITOR_KEY) >= MIN_KEY_LENGTH


def is_monitor_key(key):
    return is_on() and secrets.compare_digest(key.encode(), settings.PLIVIX_MONITOR_KEY.encode())


def monitor_workspace():
    workspaces = Workspace.objects.order_by("created_at")
    if settings.PLIVIX_MONITOR_WORKSPACE:
        workspaces = workspaces.filter(slug=settings.PLIVIX_MONITOR_WORKSPACE)
    return workspaces.first()


def _bot(workspace):
    username = f"plivix_monitor_{workspace.id}"
    host = urlsplit(settings.WEB_URL or "").hostname or "localhost"
    bot, _ = User.objects.get_or_create(
        username=username,
        defaults={
            "email": f"{username}@{host}",
            "display_name": "Plivix Monitor",
            "first_name": "Plivix Monitor",
            "is_bot": True,
            "bot_type": BOT_TYPE,
            "password": make_password(uuid.uuid4().hex),
            "is_password_autoset": True,
        },
    )
    return bot


def _join(workspace, bot):
    """Puts the account in the workspace and in the spaces that it is not in yet, such as new ones."""
    role = ROLE.MEMBER.value
    is_in = {"is_active": True, "role": role}
    if not WorkspaceMember.objects.filter(workspace=workspace, member=bot, **is_in).exists():
        WorkspaceMember.objects.update_or_create(workspace=workspace, member=bot, defaults=is_in)
    mine = ProjectMember.objects.filter(member=bot, **is_in).values("project_id")
    missing = Project.objects.filter(workspace=workspace).exclude(pk__in=mine)
    for project in missing:
        ProjectMember.objects.update_or_create(project=project, member=bot, defaults={**is_in, "workspace": workspace})


def monitor_account(request):
    match = getattr(request, "_request", request).resolver_match
    workspace = monitor_workspace()
    if workspace is None:
        raise AuthenticationFailed("There is no workspace yet.")
    if match.kwargs.get("slug", workspace.slug) != workspace.slug:
        raise PermissionDenied("This key is for another workspace.")
    is_link = "issue_id" in match.kwargs and "/links/" in match.route
    if request.method not in SAFE_METHODS and not is_link:
        raise PermissionDenied("This key can only read, and change the links of tasks.")
    with transaction.atomic():
        # One at a time: two first requests would both make the account
        Workspace.objects.select_for_update().get(pk=workspace.pk)
        bot = _bot(workspace)
        _join(workspace, bot)
    return bot
