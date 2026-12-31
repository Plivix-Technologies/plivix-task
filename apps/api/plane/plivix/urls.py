# SPDX-License-Identifier: AGPL-3.0-only

from django.urls import path

from .chat import (
    ChannelEndpoint,
    ChannelMemberEndpoint,
    DirectEndpoint,
    MessageEndpoint,
    ReactionEndpoint,
    ReadEndpoint,
    PinEndpoint,
    SaveEndpoint,
)
from .chat_finds import FileEndpoint, SavedEndpoint, SearchEndpoint, ThreadReadEndpoint, ThreadsEndpoint
from .followers import FollowerEndpoint
from .goals import GoalEndpoint, TargetEndpoint
from .inbox import ClearInboxEndpoint
from .live import LiveEndpoint, NewsEndpoint
from .meetings import MeetingEndpoint
from .monitor import TimeAccessEndpoint
from .monitor_notice import MyNoticeEndpoint
from .office import (
    InviteEndpoint,
    JoinEndpoint,
    LeaveEndpoint,
    OfficeEndpoint,
    RequestEndpoint,
    RoomEndpoint,
)
from .org_chart import OrgChartEndpoint, OrgPersonEndpoint
from .people import PersonEndpoint, PersonPictureEndpoint
from .task_views import (
    AutomationEndpoint,
    ChecklistEndpoint,
    ChecklistItemEndpoint,
    FieldEndpoint,
    FieldValueEndpoint,
    RepeatEndpoint,
    SpaceExtrasEndpoint,
    TaskExtrasEndpoint,
)
from .views import (
    FolderEndpoint,
    HierarchyEndpoint,
    ListFolderEndpoint,
    PushDeviceEndpoint,
    PushPreferenceEndpoint,
    TeamEndpoint,
)
from .whiteboards import SceneEndpoint, WhiteboardEndpoint

PROJECT = "workspaces/<str:slug>/projects/<uuid:project_id>"
TASK = f"{PROJECT}/issues/<uuid:issue_id>"
CHECKLIST = f"{TASK}/checklists/<uuid:checklist_id>/items"
CHAT = "workspaces/<str:slug>/chat"
CHANNEL = f"{CHAT}/channels/<uuid:channel_id>/messages"
GOALS = "workspaces/<str:slug>/goals"
BOARDS = "workspaces/<str:slug>/whiteboards"
OFFICE = "workspaces/<str:slug>/office"

urlpatterns = [
    path("users/me/push-devices/", PushDeviceEndpoint.as_view(), name="plivix-push-devices"),
    path("users/me/push-preferences/", PushPreferenceEndpoint.as_view(), name="plivix-push-preferences"),
    path("users/me/monitor-notice/<str:notice_id>/", MyNoticeEndpoint.as_view(), name="plivix-monitor-notice"),
    path("workspaces/<str:slug>/live/", LiveEndpoint.as_view(), name="plivix-live"),
    path("workspaces/<str:slug>/live/news/", NewsEndpoint.as_view(), name="plivix-live-news"),
    path("workspaces/<str:slug>/people/<uuid:user_id>/", PersonEndpoint.as_view(), name="plivix-person"),
    path(
        "workspaces/<str:slug>/people/<uuid:user_id>/picture/",
        PersonPictureEndpoint.as_view(),
        name="plivix-person-picture",
    ),
    path("workspaces/<str:slug>/hierarchy/", HierarchyEndpoint.as_view(), name="plivix-hierarchy"),
    path(f"{PROJECT}/folders/", FolderEndpoint.as_view(http_method_names=["post"]), name="plivix-folders"),
    path(
        f"{PROJECT}/folders/<uuid:pk>/",
        FolderEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-folder",
    ),
    path(f"{PROJECT}/modules/<uuid:module_id>/folder/", ListFolderEndpoint.as_view(), name="plivix-list-folder"),
    path("workspaces/<str:slug>/teams/", TeamEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-teams"),
    path(
        "workspaces/<str:slug>/teams/<uuid:pk>/",
        TeamEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-team",
    ),
    path("workspaces/<str:slug>/org-chart/", OrgChartEndpoint.as_view(), name="plivix-org-chart"),
    path(
        "workspaces/<str:slug>/org-chart/people/",
        OrgPersonEndpoint.as_view(http_method_names=["post"]),
        name="plivix-org-people",
    ),
    path(
        "workspaces/<str:slug>/org-chart/people/<uuid:pk>/",
        OrgPersonEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-org-person",
    ),
    path(f"{PROJECT}/extras/", SpaceExtrasEndpoint.as_view(), name="plivix-space-extras"),
    path(f"{PROJECT}/fields/", FieldEndpoint.as_view(http_method_names=["post"]), name="plivix-fields"),
    path(
        f"{PROJECT}/fields/<uuid:pk>/",
        FieldEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-field",
    ),
    path(
        f"{PROJECT}/automations/",
        AutomationEndpoint.as_view(http_method_names=["get", "post"]),
        name="plivix-automations",
    ),
    path(
        f"{PROJECT}/automations/<uuid:pk>/",
        AutomationEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-automation",
    ),
    path(f"{TASK}/extras/", TaskExtrasEndpoint.as_view(), name="plivix-task-extras"),
    path(f"{TASK}/repeat/", RepeatEndpoint.as_view(), name="plivix-repeat"),
    path(f"{TASK}/fields/<uuid:pk>/", FieldValueEndpoint.as_view(), name="plivix-field-value"),
    path(f"{TASK}/checklists/", ChecklistEndpoint.as_view(http_method_names=["post"]), name="plivix-checklists"),
    path(
        f"{TASK}/checklists/<uuid:pk>/",
        ChecklistEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-checklist",
    ),
    path(f"{CHECKLIST}/", ChecklistItemEndpoint.as_view(http_method_names=["post"]), name="plivix-checklist-items"),
    path(
        f"{CHECKLIST}/<uuid:pk>/",
        ChecklistItemEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-checklist-item",
    ),
    path(f"{CHAT}/channels/", ChannelEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-channels"),
    path(
        f"{CHAT}/channels/<uuid:pk>/",
        ChannelEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-channel",
    ),
    path(f"{CHAT}/direct/", DirectEndpoint.as_view(), name="plivix-direct"),
    path(f"{CHAT}/channels/<uuid:pk>/members/", ChannelMemberEndpoint.as_view(), name="plivix-channel-members"),
    path(f"{CHAT}/channels/<uuid:pk>/read/", ReadEndpoint.as_view(), name="plivix-channel-read"),
    path(f"{CHANNEL}/", MessageEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-messages"),
    path(
        f"{CHANNEL}/<uuid:pk>/",
        MessageEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-message",
    ),
    path(f"{CHANNEL}/<uuid:pk>/reactions/", ReactionEndpoint.as_view(), name="plivix-message-reactions"),
    path(f"{CHANNEL}/<uuid:pk>/pin/", PinEndpoint.as_view(), name="plivix-message-pin"),
    path(f"{CHANNEL}/<uuid:pk>/save/", SaveEndpoint.as_view(), name="plivix-message-save"),
    path(f"{CHANNEL}/<uuid:pk>/read/", ThreadReadEndpoint.as_view(), name="plivix-thread-read"),
    path(f"{CHAT}/threads/", ThreadsEndpoint.as_view(), name="plivix-threads"),
    path(f"{CHAT}/saved/", SavedEndpoint.as_view(), name="plivix-saved-messages"),
    path(f"{CHAT}/search/", SearchEndpoint.as_view(), name="plivix-chat-search"),
    path(
        f"{CHAT}/channels/<uuid:channel_id>/files/",
        FileEndpoint.as_view(http_method_names=["get", "post"]),
        name="plivix-chat-files",
    ),
    path(
        f"{CHAT}/channels/<uuid:channel_id>/files/<uuid:pk>/",
        FileEndpoint.as_view(http_method_names=["get"]),
        name="plivix-chat-file",
    ),
    path(f"{GOALS}/", GoalEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-goals"),
    path(f"{GOALS}/<uuid:pk>/", GoalEndpoint.as_view(http_method_names=["patch", "delete"]), name="plivix-goal"),
    path(f"{GOALS}/<uuid:goal_id>/targets/", TargetEndpoint.as_view(http_method_names=["post"]), name="plivix-targets"),
    path(
        f"{GOALS}/<uuid:goal_id>/targets/<uuid:pk>/",
        TargetEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-target",
    ),
    path(f"{BOARDS}/", WhiteboardEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-whiteboards"),
    path(
        f"{BOARDS}/<uuid:pk>/",
        WhiteboardEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-whiteboard",
    ),
    path(f"{BOARDS}/<uuid:pk>/scene/", SceneEndpoint.as_view(), name="plivix-whiteboard-scene"),
    path(f"{OFFICE}/", OfficeEndpoint.as_view(), name="plivix-office"),
    path(f"{OFFICE}/leave/", LeaveEndpoint.as_view(), name="plivix-office-leave"),
    path(f"{OFFICE}/rooms/", RoomEndpoint.as_view(http_method_names=["post"]), name="plivix-rooms"),
    path(
        f"{OFFICE}/rooms/<uuid:pk>/",
        RoomEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-room",
    ),
    path(f"{OFFICE}/rooms/<uuid:pk>/join/", JoinEndpoint.as_view(), name="plivix-room-join"),
    path(f"{OFFICE}/rooms/<uuid:pk>/invite/", InviteEndpoint.as_view(), name="plivix-room-invite"),
    path(f"{OFFICE}/requests/<uuid:pk>/", RequestEndpoint.as_view(), name="plivix-room-request"),
    path(f"{OFFICE}/meetings/", MeetingEndpoint.as_view(http_method_names=["get", "post"]), name="plivix-meetings"),
    path(
        f"{OFFICE}/meetings/<uuid:pk>/",
        MeetingEndpoint.as_view(http_method_names=["patch", "delete"]),
        name="plivix-meeting",
    ),
    path(
        "workspaces/<str:slug>/time-access/", TimeAccessEndpoint.as_view(http_method_names=["get"]), name="plivix-time"
    ),
    path(
        "workspaces/<str:slug>/time-access/<uuid:user_id>/",
        TimeAccessEndpoint.as_view(http_method_names=["put"]),
        name="plivix-time-access",
    ),
    path("workspaces/<str:slug>/inbox/clear/", ClearInboxEndpoint.as_view(), name="plivix-inbox-clear"),
    path(f"{TASK}/followers/", FollowerEndpoint.as_view(http_method_names=["get"]), name="plivix-followers"),
    path(
        f"{TASK}/followers/<uuid:member_id>/",
        FollowerEndpoint.as_view(http_method_names=["put", "delete"]),
        name="plivix-followers",
    ),
]
