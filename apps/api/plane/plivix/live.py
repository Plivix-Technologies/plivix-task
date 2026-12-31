# SPDX-License-Identifier: AGPL-3.0-only

"""What changed in a workspace, so that an open page shows it without a reload.

The app asks every few seconds and gets a short mark for each part of the workspace. A mark says nothing about what
changed, only that something did: the app then loads that part again, with the rights of the person who looks at it.
"""

import hashlib

from django.core.cache import cache
from django.db.models import BigIntegerField, Count, F, Func, Max, Q, Sum, TextField, Value
from django.db.models.functions import Cast, Concat
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import (
    Cycle,
    Estimate,
    Issue,
    IssueActivity,
    IssueView,
    Label,
    Module,
    Notification,
    Page,
    Project,
    ProjectMember,
    State,
    WorkspaceMember,
)

from .chat_push import reaction_for
from .models import (
    Automation,
    ChannelMember,
    Checklist,
    ChecklistItem,
    Field,
    FieldValue,
    Folder,
    FolderList,
    Goal,
    Message,
    MessageReaction,
    OrgChart,
    OrgPerson,
    Repeat,
    Target,
    Team,
    Whiteboard,
)
from .monitor_notice import notice_of
from .push import who_wants
from .tasks import one_per_task

# Everyone in a workspace shares one look at the database for this long
SHARED_FOR = 2
# More news than this at once is for the inbox
MAX_NEWS = 30


def _short(value):
    return hashlib.md5(repr(value).encode(), usedforsecurity=False).hexdigest()[:12]


def _last_change(at="updated_at"):
    return {"rows": Count("pk"), "last": Max(at)}


def _content(*fields):
    """For tables that don't keep when a row was changed: the sum of the hashes of what is in the rows."""
    parts = [part for name in fields for part in (Cast(name, TextField()), Value("|"))]
    row = Func(
        Concat(*parts, output_field=TextField()), Value(0), function="hashtextextended", output_field=BigIntegerField()
    )
    return {"rows": Count("pk"), "last": Sum(row)}


def _tasks(slug):
    """The tasks of each space and what belongs to them. Each change of a task writes an activity, also one that is
    kept in another table, such as its list, its tags or a comment."""
    space = "issue__project_id"
    return [
        (Issue.objects.filter(workspace__slug=slug), "project_id", _last_change()),
        (IssueActivity.objects.filter(workspace__slug=slug), "project_id", _last_change("created_at")),
        (Checklist.objects.filter(issue__workspace__slug=slug), space, _last_change()),
        (ChecklistItem.objects.filter(checklist__issue__workspace__slug=slug), f"checklist__{space}", _last_change()),
        (Repeat.objects.filter(issue__workspace__slug=slug), space, _last_change()),
        (Field.objects.filter(project__workspace__slug=slug), "project_id", _last_change()),
        (
            FieldValue.objects.filter(field__project__workspace__slug=slug),
            "field__project_id",
            _content("field_id", "issue_id", "value"),
        ),
        # Its count of runs changes with each run, and what it did to a task is an activity already
        (
            Automation.objects.filter(project__workspace__slug=slug),
            "project_id",
            {"rows": Count("pk"), "last": Count("pk", filter=Q(is_active=True))},
        ),
    ]


def _setup(slug):
    """What a space is made of: its statuses, tags, lists, sprints, views, folders and people."""
    models = (State, Label, Module, Cycle, IssueView, ProjectMember, Estimate)
    return [
        *((model.objects.filter(workspace__slug=slug), "project_id", _last_change()) for model in models),
        (Project.objects.filter(workspace__slug=slug), "id", _last_change()),
        (Folder.objects.filter(project__workspace__slug=slug), "project_id", _last_change()),
        (
            FolderList.objects.filter(folder__project__workspace__slug=slug),
            "folder__project_id",
            _content("module_id", "folder_id"),
        ),
    ]


def _by_space(sources):
    found = {}
    for number, (rows, space, change) in enumerate(sources):
        marks = rows.order_by().values(space_id=F(space)).annotate(**change)
        for space_id, count, last in marks.values_list("space_id", "rows", "last"):
            found.setdefault(str(space_id), []).append((number, count, str(last)))
    return {space_id: _short(marks) for space_id, marks in found.items()}


def _whole(*querysets):
    return _short([rows.order_by().aggregate(**_last_change()) for rows in querysets])


def workspace_marks(slug):
    key = f"plivix-live:{slug}"
    marks = cache.get(key)
    if marks is None:
        marks = {
            "tasks": _by_space(_tasks(slug)),
            "setup": _by_space(_setup(slug)),
            "people": _short(
                [
                    _whole(
                        WorkspaceMember.objects.filter(workspace__slug=slug),
                        Team.objects.filter(workspace__slug=slug),
                        OrgPerson.objects.filter(workspace__slug=slug),
                    ),
                    OrgChart.objects.filter(workspace__slug=slug, is_shared=True).exists(),
                ]
            ),
            "docs": _whole(Page.objects.filter(workspace__slug=slug)),
            "goals": _whole(
                Goal.objects.filter(workspace__slug=slug), Target.objects.filter(goal__workspace__slug=slug)
            ),
            "whiteboards": _whole(Whiteboard.objects.filter(workspace__slug=slug)),
        }
        cache.set(key, marks, SHARED_FOR)
    return marks


def inbox_marks(slug, user):
    inbox = Notification.objects.filter(workspace__slug=slug, receiver=user, entity_name="issue")
    is_unread = Q(read_at=None, archived_at=None) & (Q(snoozed_till=None) | Q(snoozed_till__lte=timezone.now()))
    is_mention = Q(sender__icontains="mentioned")
    return inbox.order_by().aggregate(
        **_last_change(),
        newest=Max("created_at"),
        unread=Count("pk", filter=is_unread & ~is_mention),
        unread_mentions=Count("pk", filter=is_unread & is_mention),
    )


def chat_mark(slug, user):
    mine = ChannelMember.objects.filter(channel__workspace__slug=slug, user=user)
    channels = mine.values("channel_id")
    return _short(
        [
            Message.objects.filter(channel_id__in=channels).order_by().aggregate(**_last_change()),
            MessageReaction.objects.filter(message__channel_id__in=channels).count(),
            # Read or muted on another device
            mine.aggregate(rows=Count("pk"), last=Max("last_read_at"), muted=Count("pk", filter=Q(is_muted=True))),
        ]
    )


class LiveEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST], level="WORKSPACE")
    def get(self, request, slug):
        marks = workspace_marks(slug)
        mine = {
            str(space_id)
            for space_id in ProjectMember.objects.filter(
                workspace__slug=slug, member=request.user, is_active=True
            ).values_list("project_id", flat=True)
        }
        inbox = inbox_marks(slug, request.user)
        return Response(
            {
                **marks,
                "tasks": {space_id: mark for space_id, mark in marks["tasks"].items() if space_id in mine},
                "setup": {space_id: mark for space_id, mark in marks["setup"].items() if space_id in mine},
                "inbox": _short(sorted(inbox.items())),
                "unread": inbox["unread"],
                "unread_mentions": inbox["unread_mentions"],
                "newest": inbox["newest"],
                "chat": chat_mark(slug, request.user),
                "notice": notice_of(request.user),
                "reaction": reaction_for(request.user),
            }
        )


class NewsEndpoint(BaseAPIView):
    """What came into the inbox since a moment, as the short messages that phones get too."""

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST], level="WORKSPACE")
    def get(self, request, slug):
        since = serializers.DateTimeField().run_validation(request.query_params.get("since"))
        rows = Notification.objects.filter(
            workspace__slug=slug,
            receiver=request.user,
            entity_name="issue",
            read_at=None,
            archived_at=None,
            created_at__gt=since,
        ).select_related("workspace", "triggered_by")
        rows = list(rows.order_by("-created_at")[:MAX_NEWS])
        ids = {}
        for row in rows:
            ids.setdefault(row.entity_identifier, []).append(str(row.id))
        return Response(
            [
                {**message, "ids": ids[notification.entity_identifier]}
                for kind, message, notification in one_per_task(reversed(rows))
                if who_wants([request.user.id], kind)
            ]
        )
