# SPDX-License-Identifier: AGPL-3.0-only

"""Plivix Monitor signs people in with their account here, and asks here who may see whose time.

The Monitor sends the browser to `authorize`, which sends it back with a code that works once and for a minute. The
server of the Monitor then trades that code, with the key that both servers share, for who the person is.
"""

import base64
import hashlib
import re
import secrets
from urllib.parse import urlencode

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.http import Http404, HttpResponseBadRequest, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.views import View
from rest_framework import serializers, status
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed, NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from plane.app.permissions import ROLE
from plane.app.views.base import BaseAPIView
from plane.authentication.utils.host import base_host
from plane.db.models import Workspace, WorkspaceMember

from .models import Team, TimeAccess
from .monitor_account import is_monitor_key, is_on, monitor_workspace

CODE_SECONDS = 60
Access = TimeAccess.Access
STATE = re.compile(r"[A-Za-z0-9_-]{16,200}")
# What SHA-256 gives in base64url
CHALLENGE = re.compile(r"[A-Za-z0-9_-]{43}")
VERIFIER = re.compile(r"[A-Za-z0-9._~-]{43,128}")


def members_of(workspace):
    return WorkspaceMember.objects.filter(
        workspace=workspace, is_active=True, member__is_active=True, member__is_bot=False
    )


def code_key(code):
    return f"plivix-monitor-code:{hashlib.sha256(code.encode()).hexdigest()}"


def people_rows(workspace, only=None):
    """What the Monitor knows about people. `only` leaves out everyone but this person."""
    members = list(members_of(workspace).select_related("member").order_by("created_at"))
    active = {member.member_id for member in members}
    teams = list(Team.objects.filter(workspace=workspace).prefetch_related("members"))
    team_ids = {team.id: {user.id for user in team.members.all()} & active for team in teams}
    rules = {rule.user_id: rule for rule in TimeAccess.objects.filter(workspace=workspace).prefetch_related("people")}

    def access_of(member):
        rule = rules.get(member.member_id)
        if member.role <= ROLE.GUEST.value:
            return {"access": "none", "people": [], "live_view": False, "remote_control": False}
        if member.member_id == workspace.owner_id:
            return {"access": Access.EVERYONE, "people": [], "live_view": True, "remote_control": True}
        if rule is None:
            return {"access": Access.SELF, "people": [], "live_view": False, "remote_control": False}
        people = set()
        if rule.access == Access.PEOPLE:
            people = {user.id for user in rule.people.all()} & active | team_ids.get(rule.team_id, set())
        return {
            "access": rule.access,
            "people": sorted(str(user_id) for user_id in people - {member.member_id}),
            "live_view": rule.live_view,
            "remote_control": rule.remote_control,
        }

    def row(member):
        user = member.member
        team = next((team for team in teams if user.id in team_ids[team.id]), None)
        return {
            "id": str(user.id),
            "email": user.email,
            "email_verified": user.is_email_verified,
            "name": f"{user.first_name} {user.last_name}".strip() or user.display_name,
            "role": member.role,
            "workspace_owner": user.id == workspace.owner_id,
            "team": {"id": str(team.id), "name": team.name} if team else None,
            "monitor": access_of(member),
        }

    return [row(member) for member in members if only is None or member.member_id == only]


class AuthorizeEndpoint(View):
    http_method_names = ["get"]

    def get(self, request):
        if not is_on():
            raise Http404
        state, challenge = request.GET.get("state", ""), request.GET.get("code_challenge", "")
        if not STATE.fullmatch(state) or not CHALLENGE.fullmatch(challenge):
            return HttpResponseBadRequest("Open Plivix Monitor again.")
        if not request.user.is_authenticated:
            back = f"{request.path}?{urlencode({'state': state, 'code_challenge': challenge})}"
            app = base_host(request=request, is_app=True).rstrip("/")
            return self.send_to(f"{app}/?{urlencode({'next_path': back})}")
        workspace = monitor_workspace()
        members = members_of(workspace).filter(member=request.user, role__gt=ROLE.GUEST.value)
        if workspace is None or not members.exists():
            return self.answer(error="access_denied", state=state)
        code = secrets.token_urlsafe(32)
        cache.set(code_key(code), {"user_id": str(request.user.id), "challenge": challenge}, CODE_SECONDS)
        return self.answer(code=code, state=state)

    def answer(self, **query):
        # The address comes from the settings, never from the request
        return self.send_to(f"{settings.PLIVIX_MONITOR_URL}/sso/callback?{urlencode(query)}")

    def send_to(self, url):
        response = HttpResponseRedirect(url)
        response["Cache-Control"] = "no-store"
        response["Referrer-Policy"] = "no-referrer"
        return response


class MonitorKeyAuthentication(BaseAuthentication):
    def authenticate(self, request):
        kind, _, key = request.headers.get("Authorization", "").partition(" ")
        if kind.lower() != "bearer" or not is_monitor_key(key.strip()):
            raise AuthenticationFailed("This key is not valid.")
        return None

    def authenticate_header(self, request):
        return "Bearer"


class MonitorView(APIView):
    """Only for the server of the Monitor."""

    authentication_classes = [MonitorKeyAuthentication]
    permission_classes = [AllowAny]
    throttle_classes = []

    def initial(self, request, *args, **kwargs):
        if not is_on():
            raise NotFound
        super().initial(request, *args, **kwargs)
        self.workspace = monitor_workspace()
        if self.workspace is None:
            raise NotFound

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response


class TokenEndpoint(MonitorView):
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        code, verifier = data.get("code"), data.get("code_verifier")
        refused = Response({"error": "invalid_grant"}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(code, str) or not isinstance(verifier, str) or not VERIFIER.fullmatch(verifier):
            return refused
        key = code_key(code)
        saved = cache.get(key)
        # Of two requests with the same code, only one deletes it
        if saved is None or not cache.delete(key):
            return refused
        digest = hashlib.sha256(verifier.encode()).digest()
        challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
        if not secrets.compare_digest(challenge, saved["challenge"]):
            return refused
        rows = people_rows(self.workspace, only=serializers.UUIDField().to_internal_value(saved["user_id"]))
        if not rows or rows[0]["role"] <= ROLE.GUEST.value:
            return refused
        return Response({"user": rows[0]})


class PeopleEndpoint(MonitorView):
    def get(self, request):
        return Response({"workspace": self.workspace.slug, "people": people_rows(self.workspace)})


class TimeAccessSerializer(serializers.Serializer):
    access = serializers.ChoiceField(choices=Access.choices)
    people_ids = serializers.ListField(child=serializers.UUIDField(), max_length=500)
    team_id = serializers.UUIDField(allow_null=True)
    live_view = serializers.BooleanField()
    remote_control = serializers.BooleanField()


def rule_row(rule, active):
    return {
        "user_id": rule.user_id,
        "access": rule.access,
        "people_ids": [user.id for user in rule.people.all() if user.id in active],
        "team_id": rule.team_id,
        "live_view": rule.live_view,
        "remote_control": rule.remote_control,
    }


class TimeAccessEndpoint(BaseAPIView):
    """Who may see whose time. Only the owner of the workspace reads and changes it, no other admin."""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        workspace = monitor_workspace() if is_on() else None
        if workspace is None or workspace.slug != kwargs["slug"]:
            raise NotFound
        if workspace.owner_id != request.user.id or not members_of(workspace).filter(member=request.user).exists():
            raise PermissionDenied("Only the owner of the workspace can do this.")
        self.workspace = workspace

    def get(self, request, slug):
        active = set(members_of(self.workspace).values_list("member_id", flat=True))
        rules = TimeAccess.objects.filter(workspace=self.workspace, user__in=active).prefetch_related("people")
        return Response([rule_row(rule, active) for rule in rules])

    def put(self, request, slug, user_id):
        get_object_or_404(members_of(self.workspace), member_id=user_id, role__gt=ROLE.GUEST.value)
        if user_id == self.workspace.owner_id:
            raise ValidationError("The owner always sees everyone.")
        serializer = TimeAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        active = set(members_of(self.workspace).values_list("member_id", flat=True))
        people, team = set(), None
        if data["access"] == Access.PEOPLE:
            people = set(data["people_ids"]) & active - {user_id}
            if data["team_id"]:
                team = get_object_or_404(Team, pk=data["team_id"], workspace=self.workspace)
            if not people and not team:
                raise ValidationError({"people_ids": "Choose people or a team."})
        with transaction.atomic():
            Workspace.objects.select_for_update().get(pk=self.workspace.pk)
            rule, _ = TimeAccess.objects.update_or_create(
                workspace=self.workspace,
                user_id=user_id,
                defaults={
                    "access": data["access"],
                    "team": team,
                    "live_view": data["live_view"],
                    "remote_control": data["remote_control"],
                    "created_by": request.user,
                },
            )
            rule.people.set(people)
        return Response(rule_row(rule, active))
