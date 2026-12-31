# SPDX-License-Identifier: AGPL-3.0-only

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class PlivixModel(models.Model):
    id = models.UUIDField(default=uuid.uuid4, primary_key=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")

    class Meta:
        abstract = True


class Folder(PlivixModel):
    """Groups lists (Plane's modules) inside a space (Plane's project)."""

    project = models.ForeignKey("db.Project", on_delete=models.CASCADE, related_name="plivix_folders")
    name = models.CharField(max_length=255)
    sort_order = models.FloatField(default=65535)

    class Meta:
        db_table = "plivix_folders"
        ordering = ("sort_order", "created_at")


class FolderList(models.Model):
    """The folder a list is in. A list without a row sits directly in its space."""

    module = models.OneToOneField(
        "db.Module", on_delete=models.CASCADE, primary_key=True, related_name="plivix_folder_list"
    )
    folder = models.ForeignKey(Folder, on_delete=models.CASCADE, related_name="lists")

    class Meta:
        db_table = "plivix_folder_lists"


class Team(PlivixModel):
    """A named group of people in a workspace. It gives no access by itself."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_teams")
    name = models.CharField(max_length=255)
    color = models.CharField(max_length=7, default="#2c2163")
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True, related_name="plivix_teams", db_table="plivix_team_members"
    )

    class Meta:
        db_table = "plivix_teams"
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=["workspace", "name"], name="plivix_team_unique_name")]


class OrgChart(models.Model):
    """Who sees the org chart of a workspace. Without a row only admins do, so that they can prepare it."""

    workspace = models.OneToOneField(
        "db.Workspace", on_delete=models.CASCADE, primary_key=True, related_name="plivix_org_chart"
    )
    is_shared = models.BooleanField(default=False)

    class Meta:
        db_table = "plivix_org_charts"


class OrgPerson(PlivixModel):
    """A card in the org chart, below the card of the manager."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_org_people")
    # Empty for someone who has no account in the workspace yet
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name="+")
    # Only for someone without an account, the others have the name of their profile
    name = models.CharField(max_length=255, blank=True)
    title = models.CharField(max_length=255, blank=True)
    manager = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, related_name="reports")

    class Meta:
        db_table = "plivix_org_people"
        ordering = ("created_at", "id")
        constraints = [models.UniqueConstraint(fields=["workspace", "user"], name="plivix_org_person_unique_user")]


class PushDevice(PlivixModel):
    """A phone or browser that shows the notifications of the person who made it (`created_by`)."""

    endpoint = models.CharField(max_length=1000, unique=True)
    p256dh = models.CharField(max_length=100)
    auth = models.CharField(max_length=50)

    class Meta:
        db_table = "plivix_push_devices"


class PushPreference(PlivixModel):
    """What the devices of a person (`created_by`) tell them about. Without a row: what is on here."""

    class Kind(models.TextChoices):
        ASSIGNED = "assigned"
        MENTIONS = "mentions"
        COMMENTS = "comments"
        DUE_TODAY = "due_today"
        CHAT = "chat"
        # What is said in a channel to nobody in particular
        CHANNELS = "channels"
        CALLS = "calls"
        # A new status, date and so on
        CHANGES = "changes"

    assigned = models.BooleanField(default=True)
    mentions = models.BooleanField(default=True)
    comments = models.BooleanField(default=True)
    due_today = models.BooleanField(default=True)
    chat = models.BooleanField(default=True)
    channels = models.BooleanField(default=True)
    calls = models.BooleanField(default=True)
    changes = models.BooleanField(default=False)
    # Whether a notification of the chat says what was written, also on a locked phone
    show_text = models.BooleanField(default=True)

    class Meta:
        db_table = "plivix_push_preferences"
        constraints = [models.UniqueConstraint(fields=["created_by"], name="plivix_push_preference_unique")]


class Checklist(PlivixModel):
    issue = models.ForeignKey("db.Issue", on_delete=models.CASCADE, related_name="plivix_checklists")
    name = models.CharField(max_length=255, default="Checklist")
    sort_order = models.FloatField(default=65535)

    class Meta:
        db_table = "plivix_checklists"
        ordering = ("sort_order", "created_at")


class ChecklistItem(PlivixModel):
    checklist = models.ForeignKey(Checklist, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=500)
    is_done = models.BooleanField(default=False)
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    sort_order = models.FloatField(default=65535)

    class Meta:
        db_table = "plivix_checklist_items"
        ordering = ("sort_order", "created_at")


class Repeat(PlivixModel):
    """A task that comes back when it is done, with its dates moved on."""

    class Unit(models.TextChoices):
        DAY = "day"
        WEEKDAY = "weekday"
        WEEK = "week"
        MONTH = "month"
        YEAR = "year"

    issue = models.OneToOneField("db.Issue", on_delete=models.CASCADE, related_name="plivix_repeat")
    unit = models.CharField(max_length=10, choices=Unit.choices)
    every = models.PositiveSmallIntegerField(default=1)
    # False opens the same task again, True keeps it done and makes the next one
    new_task = models.BooleanField(default=False)

    class Meta:
        db_table = "plivix_repeats"


class Field(PlivixModel):
    """A field that a space adds to its tasks."""

    class Type(models.TextChoices):
        TEXT = "text"
        NUMBER = "number"
        DATE = "date"
        DROPDOWN = "dropdown"
        CHECKBOX = "checkbox"
        URL = "url"

    project = models.ForeignKey("db.Project", on_delete=models.CASCADE, related_name="plivix_fields")
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=10, choices=Type.choices)
    # The choices of a dropdown: [{"id", "name", "color"}]
    options = models.JSONField(default=list, blank=True)
    sort_order = models.FloatField(default=65535)

    class Meta:
        db_table = "plivix_fields"
        ordering = ("sort_order", "created_at")


class FieldValue(models.Model):
    field = models.ForeignKey(Field, on_delete=models.CASCADE, related_name="values")
    issue = models.ForeignKey("db.Issue", on_delete=models.CASCADE, related_name="plivix_field_values")
    value = models.JSONField()

    class Meta:
        db_table = "plivix_field_values"
        constraints = [models.UniqueConstraint(fields=["field", "issue"], name="plivix_field_value_unique")]


class Automation(PlivixModel):
    """When something happens to a task of a space, and the task fits, change the task."""

    class Trigger(models.TextChoices):
        CREATED = "created"
        STATUS = "status"
        PRIORITY = "priority"
        ASSIGNEE_ADDED = "assignee_added"
        ASSIGNEE_REMOVED = "assignee_removed"
        TAG_ADDED = "tag_added"
        TAG_REMOVED = "tag_removed"
        LIST_ADDED = "list_added"
        START_DATE = "start_date"
        DUE_DATE = "due_date"
        DUE_DATE_ARRIVES = "due_date_arrives"
        COMMENT = "comment"

    project = models.ForeignKey("db.Project", on_delete=models.CASCADE, related_name="plivix_automations")
    name = models.CharField(max_length=255)
    is_active = models.BooleanField(default=True)
    trigger = models.CharField(max_length=20, choices=Trigger.choices)
    # What it changed from and to. An empty list is anything.
    trigger_from = models.JSONField(default=list, blank=True)
    trigger_to = models.JSONField(default=list, blank=True)
    # [{"type", "values", "is_not"}], and all of them have to fit
    conditions = models.JSONField(default=list, blank=True)
    # [{"type", "value"}], done in this order
    actions = models.JSONField(default=list)
    run_count = models.PositiveIntegerField(default=0)
    last_run_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "plivix_automations"
        ordering = ("created_at",)


class Channel(PlivixModel):
    """A place to chat: a channel with a name, or a conversation between a few people."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_channels")
    name = models.CharField(max_length=80, blank=True)
    topic = models.CharField(max_length=250, blank=True)
    # Everyone in the workspace but guests can find and join a channel that is not private
    is_private = models.BooleanField(default=False)
    # Set for a conversation: the same people always get the same one
    direct_key = models.CharField(max_length=64, null=True)
    last_message_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "plivix_channels"
        ordering = ("name", "created_at")
        constraints = [models.UniqueConstraint(fields=["workspace", "direct_key"], name="plivix_channel_unique_direct")]


class ChannelMember(models.Model):
    channel = models.ForeignKey(Channel, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="plivix_channels")
    last_read_at = models.DateTimeField(default=timezone.now)
    is_muted = models.BooleanField(default=False)

    class Meta:
        db_table = "plivix_channel_members"
        constraints = [models.UniqueConstraint(fields=["channel", "user"], name="plivix_channel_member_unique")]


class ChatStart(models.Model):
    """Someone who opened the chat of a workspace before, and was put in its open channels then."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="+")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")

    class Meta:
        db_table = "plivix_chat_starts"
        constraints = [models.UniqueConstraint(fields=["workspace", "user"], name="plivix_chat_start_unique")]


class Message(PlivixModel):
    channel = models.ForeignKey(Channel, on_delete=models.CASCADE, related_name="messages")
    # The message that this one replies to. Replies have no replies of their own.
    parent = models.ForeignKey("self", on_delete=models.CASCADE, null=True, related_name="replies")
    html = models.TextField(blank=True)
    # The ids of the people that are mentioned
    mentions = models.JSONField(default=list, blank=True)
    edited_at = models.DateTimeField(null=True)
    # The text is gone, the row stays for its replies
    is_deleted = models.BooleanField(default=False)
    # The words without the markup, to search in
    text = models.TextField(blank=True)
    # A reply that shows in the channel too
    is_shared = models.BooleanField(default=False)
    pinned_at = models.DateTimeField(null=True)
    pinned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")

    class Meta:
        db_table = "plivix_messages"
        ordering = ("-created_at", "-id")
        indexes = [models.Index(fields=["channel", "-created_at"], name="plivix_message_channel_idx")]


class MessageReaction(models.Model):
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="reactions")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    emoji = models.CharField(max_length=50)

    class Meta:
        db_table = "plivix_message_reactions"
        ordering = ("id",)
        constraints = [
            models.UniqueConstraint(fields=["message", "user", "emoji"], name="plivix_message_reaction_unique")
        ]


class MessageFile(PlivixModel):
    """A file in a channel. It is uploaded first, and belongs to a message once that is sent."""

    channel = models.ForeignKey(Channel, on_delete=models.CASCADE, related_name="files")
    message = models.ForeignKey(Message, on_delete=models.CASCADE, null=True, related_name="files")
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=120)
    size = models.PositiveBigIntegerField()
    # Where it is in the storage
    key = models.CharField(max_length=400)

    class Meta:
        db_table = "plivix_message_files"
        ordering = ("created_at",)


class SavedMessage(models.Model):
    """A message that someone keeps for later. Only they see it."""

    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="saves")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "plivix_saved_messages"
        ordering = ("-created_at",)
        constraints = [models.UniqueConstraint(fields=["message", "user"], name="plivix_saved_message_unique")]


class ThreadRead(models.Model):
    """Up to when someone read the replies to a message."""

    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="reads")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    last_read_at = models.DateTimeField()

    class Meta:
        db_table = "plivix_thread_reads"
        constraints = [models.UniqueConstraint(fields=["message", "user"], name="plivix_thread_read_unique")]


class Goal(PlivixModel):
    """Something that people of a workspace want to reach. How far it is comes from its targets."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_goals")
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=7, default="#2c2163")
    due_date = models.DateField(null=True)
    # Only the owners and who made it see a private goal
    is_private = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    owners = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True, related_name="plivix_goals", db_table="plivix_goal_owners"
    )

    class Meta:
        db_table = "plivix_goals"
        ordering = ("due_date", "created_at")


class Target(PlivixModel):
    class Type(models.TextChoices):
        NUMBER = "number"
        MONEY = "money"
        DONE = "done"
        # As many as there are tasks in the lists, and as far as they are done
        TASKS = "tasks"

    goal = models.ForeignKey(Goal, on_delete=models.CASCADE, related_name="targets")
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=10, choices=Type.choices)
    # Such as "visits" or "Rs"
    unit = models.CharField(max_length=20, blank=True)
    start = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    end = models.DecimalField(max_digits=18, decimal_places=2, default=1)
    current = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    lists = models.ManyToManyField("db.Module", blank=True, related_name="+", db_table="plivix_target_lists")
    sort_order = models.FloatField(default=65535)

    class Meta:
        db_table = "plivix_targets"
        ordering = ("sort_order", "created_at")


class Whiteboard(PlivixModel):
    """A board to draw on together."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_whiteboards")
    name = models.CharField(max_length=255)
    # Only who made it sees a private board
    is_private = models.BooleanField(default=False)
    # Goes up with each change to the drawing
    revision = models.PositiveIntegerField(default=0)
    # For each element of the drawing, by its id: {"revision": when it last changed, "element": what the app draws}
    elements = models.JSONField(default=dict)
    # The uploaded picture of each file id in the drawing
    files = models.JSONField(default=dict)

    class Meta:
        db_table = "plivix_whiteboards"
        ordering = ("-updated_at",)


class Room(PlivixModel):
    """A room of the office of a workspace. Every member has one of their own, the others are for everyone."""

    class Kind(models.TextChoices):
        OFFICE = "office"
        # To talk, with the camera off
        TEAM = "team"
        MEETING = "meeting"

    class Access(models.TextChoices):
        OPEN = "open"
        KNOCK = "knock"
        # Nobody comes in or knocks
        CLOSED = "closed"

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_rooms")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    # Empty for an office, which has the name of its owner
    name = models.CharField(max_length=80, blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name="+")
    access = models.CharField(max_length=10, choices=Access.choices, default=Access.OPEN)

    class Meta:
        db_table = "plivix_rooms"
        ordering = ("created_at", "id")
        constraints = [models.UniqueConstraint(fields=["workspace", "owner"], name="plivix_room_unique_owner")]


class Presence(models.Model):
    """Who is in the app, and in which room. A row that was not renewed for a while counts as gone."""

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="+")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    seen_at = models.DateTimeField()
    room = models.ForeignKey(Room, on_delete=models.SET_NULL, null=True, related_name="presences")
    joined_at = models.DateTimeField(null=True)
    room_seen_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "plivix_presences"
        constraints = [models.UniqueConstraint(fields=["workspace", "user"], name="plivix_presence_unique")]


class RoomRequest(PlivixModel):
    """Someone knocks on a room (`to` is empty), or calls someone into it. `created_by` asks."""

    class Status(models.TextChoices):
        WAITING = "waiting"
        ACCEPTED = "accepted"
        DECLINED = "declined"

    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name="requests")
    to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name="+")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.WAITING)

    class Meta:
        db_table = "plivix_room_requests"
        ordering = ("created_at",)
        indexes = [models.Index(fields=["room", "-created_at"], name="plivix_room_request_idx")]


class Meeting(PlivixModel):
    """A planned meeting. `created_by` leads it, and only the people of a meeting see it."""

    class Repeat(models.TextChoices):
        NEVER = ""
        DAY = "day"
        WEEKDAY = "weekday"
        WEEK = "week"
        MONTH = "month"

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="plivix_meetings")
    title = models.CharField(max_length=255)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    room = models.ForeignKey(Room, on_delete=models.SET_NULL, null=True, related_name="meetings")
    people = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True, related_name="plivix_meetings", db_table="plivix_meeting_people"
    )
    notes = models.TextField(blank=True)
    # When it is over, the next one is made, at the same time of the day in this time zone
    repeat = models.CharField(max_length=10, choices=Repeat.choices, blank=True)
    time_zone = models.CharField(max_length=64, default="UTC")
    # The day of the first one: a monthly meeting on the 31st stays on the 31st after a shorter month
    repeat_day = models.PositiveSmallIntegerField(default=1)
    is_reminded = models.BooleanField(default=False)

    class Meta:
        db_table = "plivix_meetings"
        ordering = ("starts_at", "id")
        indexes = [models.Index(fields=["workspace", "starts_at"], name="plivix_meeting_start_idx")]


class TimeAccess(PlivixModel):
    """Whose time, screenshots and screen someone sees in Plivix Monitor. Without a row: only their own time."""

    class Access(models.TextChoices):
        SELF = "self"
        # The chosen people and those of the team
        PEOPLE = "people"
        EVERYONE = "everyone"

    workspace = models.ForeignKey("db.Workspace", on_delete=models.CASCADE, related_name="+")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    access = models.CharField(max_length=10, choices=Access.choices, default=Access.SELF)
    people = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True, related_name="+", db_table="plivix_time_access_people"
    )
    team = models.ForeignKey(Team, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    live_view = models.BooleanField(default=False)
    remote_control = models.BooleanField(default=False)

    class Meta:
        db_table = "plivix_time_access"
        constraints = [models.UniqueConstraint(fields=["workspace", "user"], name="plivix_time_access_unique")]
