# SPDX-License-Identifier: AGPL-3.0-only

from zoneinfo import ZoneInfo

from celery import shared_task
from django.utils import timezone

from plane.db.models import Issue, Notification, User

from .automation import run_automations, run_due_date_automations  # noqa: F401  Celery finds the tasks of an app here
from .chat_push import push_message, push_reaction, remove_unsent_files  # noqa: F401
from .meeting_tasks import run_meetings  # noqa: F401
from .models import PushDevice
from .office_push import push_meeting, push_request  # noqa: F401
from .push import Kind, push
from .repeat import repeat_task  # noqa: F401

FIELD_NAMES = {
    "state": "the status",
    "name": "the name",
    "description": "the description",
    "priority": "the priority",
    "target_date": "the due date",
    "start_date": "the start date",
    "assignees": "the assignees",
    "labels": "the tags",
    "modules": "the list",
    "cycles": "the sprint",
    "parent": "the parent task",
    "attachment": "the attachments",
    "link": "the links",
}
MAX_TEXT = 180
# When people start their day, in their own time zone
DUE_TODAY_HOUR = 9


def describe(notification):
    """What kind of thing happened, and one line about it, such as "Sara changed the status to Done"."""
    activity = (notification.data or {}).get("issue_activity", {})
    field, verb = activity.get("field"), activity.get("verb")
    new_value = activity.get("new_value")
    actor = notification.triggered_by.display_name if notification.triggered_by else "Someone"
    kind = Kind.CHANGES
    if "mentioned" in notification.sender:
        kind, text = Kind.MENTIONS, "mentioned you"
    elif field == "comment":
        kind, text = Kind.COMMENTS, "commented" if verb == "created" else f"{verb} a comment"
    elif field == "assignees" and activity.get("new_identifier") == str(notification.receiver_id):
        kind, text = Kind.ASSIGNED, "assigned this task to you"
    elif field in ("state", "priority", "target_date", "start_date", "name") and new_value not in (None, "", "None"):
        text = f"changed {FIELD_NAMES[field]} to {new_value}"
    elif field in FIELD_NAMES:
        text = f"changed {FIELD_NAMES[field]}"
    else:
        text = "created this task" if verb == "created" else "changed this task"
    line = f"{actor} {text}"
    return kind, line if len(line) <= MAX_TEXT else f"{line[: MAX_TEXT - 1]}…"


# When several things happen to a task at once, a person hears about the first of these
IMPORTANCE = (Kind.MENTIONS, Kind.ASSIGNED, Kind.COMMENTS, Kind.CHANGES)


def one_per_task(notifications):
    """The one thing that a person should hear about each task: its kind, what a message says, and the inbox item."""
    chosen = {}
    for notification in notifications:
        kind, body = describe(notification)
        key = (notification.receiver_id, notification.entity_identifier)
        if key not in chosen or IMPORTANCE.index(kind) <= IMPORTANCE.index(chosen[key][0]):
            chosen[key] = (kind, body, notification)

    for kind, body, notification in chosen.values():
        issue = (notification.data or {}).get("issue", {})
        message = {
            "title": issue.get("name") or "Plivix Tasks",
            "body": body,
            "url": f"/{notification.workspace.slug}/browse/{issue.get('identifier')}-{issue.get('sequence_id')}/",
            "tag": str(notification.entity_identifier),
        }
        yield kind, message, notification


@shared_task
def push_notifications(notification_ids):
    """Sends new inbox items to the phones and browsers of their receivers: one message for each person and task."""
    notifications = Notification.objects.filter(id__in=notification_ids).select_related("workspace", "triggered_by")
    for kind, message, notification in one_per_task(notifications.order_by("created_at")):
        push([notification.receiver_id], kind, lambda person, message=message: message)


@shared_task
def push_due_today():
    """Every hour: the people whose working day has just begun hear once what they have to finish today."""
    now = timezone.now()
    people = User.objects.filter(pk__in=PushDevice.objects.values("created_by_id"), is_active=True)
    for person in people:
        local = now.astimezone(ZoneInfo(person.user_timezone or "UTC"))
        if local.hour != DUE_TODAY_HOUR:
            continue
        due = (
            Issue.issue_objects.filter(
                target_date=local.date(),
                issue_assignee__assignee=person,
                issue_assignee__deleted_at__isnull=True,
                project__project_projectmember__member=person,
                project__project_projectmember__is_active=True,
                workspace__workspace_member__member=person,
                workspace__workspace_member__is_active=True,
            )
            .exclude(state__group__in=["completed", "cancelled"])
            .select_related("project", "workspace")
            .order_by("sequence_id")
            .distinct()
        )
        by_workspace = {}
        for issue in due:
            by_workspace.setdefault(issue.workspace.slug, []).append(issue)
        for slug, issues in by_workspace.items():
            first = issues[0]
            is_one = len(issues) == 1
            message = {
                "title": first.name if is_one else f"{len(issues)} tasks are due today",
                "body": "Due today" if is_one else ", ".join(issue.name for issue in issues)[:MAX_TEXT],
                "url": f"/{slug}/browse/{first.project.identifier}-{first.sequence_id}/"
                if is_one
                else f"/{slug}/my-work/",
                "tag": f"due-today-{slug}",
            }
            push([person.id], Kind.DUE_TODAY, lambda person, message=message: message)
