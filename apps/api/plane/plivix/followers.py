# SPDX-License-Identifier: AGPL-3.0-only

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission, issue_hidden_from_guest
from plane.app.views.base import BaseAPIView
from plane.db.models import IssueSubscriber, ProjectMember

from .task_views import EVERYONE, get_task


class FollowerEndpoint(BaseAPIView):
    """Who gets the news of a task. Guests follow for themselves only."""

    def get_task(self, request, slug, project_id, issue_id):
        task = get_task(slug, project_id, issue_id)
        if issue_hidden_from_guest(request, slug, project_id, issue_id):
            raise PermissionDenied("You are not allowed to view this task")
        return task

    def check_may_change(self, request, project_id, member_id):
        if (
            member_id != request.user.id
            and not ProjectMember.objects.filter(
                project_id=project_id, member=request.user, is_active=True, role__gte=ROLE.MEMBER.value
            ).exists()
        ):
            raise PermissionDenied("You can only follow for yourself")

    @allow_permission(EVERYONE)
    def get(self, request, slug, project_id, issue_id):
        task = self.get_task(request, slug, project_id, issue_id)
        people = ProjectMember.objects.filter(project_id=project_id, is_active=True).values("member")
        followers = IssueSubscriber.objects.filter(issue=task, subscriber__in=people).order_by("created_at")
        return Response(list(followers.values_list("subscriber_id", flat=True)))

    @allow_permission(EVERYONE)
    def put(self, request, slug, project_id, issue_id, member_id):
        task = self.get_task(request, slug, project_id, issue_id)
        self.check_may_change(request, project_id, member_id)
        get_object_or_404(ProjectMember, project_id=project_id, member_id=member_id, is_active=True)
        IssueSubscriber.objects.get_or_create(issue=task, subscriber_id=member_id, project_id=project_id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @allow_permission(EVERYONE)
    def delete(self, request, slug, project_id, issue_id, member_id):
        task = self.get_task(request, slug, project_id, issue_id)
        self.check_may_change(request, project_id, member_id)
        IssueSubscriber.objects.filter(issue=task, subscriber_id=member_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
