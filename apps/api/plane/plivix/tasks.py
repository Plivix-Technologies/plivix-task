# SPDX-License-Identifier: AGPL-3.0-only

import json

from celery import shared_task

from plane.db.models import Notification
from plane.utils.exception_logger import log_exception

from .automation import run_automations, run_due_date_automations  # noqa: F401  Celery finds the tasks of an app here
from .chat_push import push_message  # noqa: F401
from .meeting_tasks import run_meetings  # noqa: F401
from .models import PushDevice
from .office_push import push_meeting, push_request  # noqa: F401
from .repeat import repeat_task  # noqa: F401
from .web_push import send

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


def describe(notification):
    """One line about what happened, such as "Sara changed the status to Done"."""
    activity = (notification.data or {}).get("issue_activity", {})
    field, verb = activity.get("field"), activity.get("verb")
    new_value = activity.get("new_value")
    actor = notification.triggered_by.display_name if notification.triggered_by else "Someone"
    if "mentioned" in notification.sender:
        text = "mentioned you"
    elif field == "comment":
        text = f"commented: {activity.get('issue_comment') or ''}" if verb == "created" else f"{verb} a comment"
    elif field == "assignees" and activity.get("new_identifier") == str(notification.receiver_id):
        text = "assigned this task to you"
    elif field in ("state", "priority", "target_date", "start_date", "name") and new_value not in (None, "", "None"):
        text = f"changed {FIELD_NAMES[field]} to {new_value}"
    elif field in FIELD_NAMES:
        text = f"changed {FIELD_NAMES[field]}"
    else:
        text = "created this task" if verb == "created" else "changed this task"
    line = f"{actor} {text}"
    return line if len(line) <= MAX_TEXT else f"{line[: MAX_TEXT - 1]}…"


@shared_task
def push_notifications(notification_ids):
    """Sends new inbox items to the phones and browsers of their receivers: one message for each person and task."""
    notifications = Notification.objects.filter(id__in=notification_ids).select_related("workspace", "triggered_by")
    newest = {}
    for notification in notifications.order_by("created_at"):
        newest[(notification.receiver_id, notification.entity_identifier)] = notification

    for device in PushDevice.objects.filter(
        created_by_id__in={receiver_id for receiver_id, _ in newest}, created_by__is_active=True
    ):
        for (receiver_id, _), notification in newest.items():
            if receiver_id != device.created_by_id:
                continue
            issue = (notification.data or {}).get("issue", {})
            message = {
                "title": issue.get("name") or "Plivix Tasks",
                "body": describe(notification),
                "url": f"/{notification.workspace.slug}/browse/{issue.get('identifier')}-{issue.get('sequence_id')}/",
                "tag": str(notification.entity_identifier),
            }
            try:
                if not send(device.endpoint, device.p256dh, device.auth, json.dumps(message).encode()):
                    device.delete()
                    break
            except Exception as e:
                # One phone that can't be reached must not stop the others
                log_exception(e)
