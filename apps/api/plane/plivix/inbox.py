# SPDX-License-Identifier: AGPL-3.0-only

from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response

from plane.app.permissions import ROLE, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import Notification


class ClearInboxEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST], level="WORKSPACE")
    def post(self, request, slug):
        """Clears what is in the inbox, or only the mentions or the rest. What waits for later stays."""
        now = timezone.now()
        shown = Notification.objects.filter(
            Q(snoozed_till__lte=now) | Q(snoozed_till=None),
            workspace__slug=slug,
            receiver=request.user,
            entity_name="issue",
            archived_at=None,
        )
        is_mentions = serializers.BooleanField().run_validation(request.data.get("mentions", False))
        mentions = Q(sender__icontains="mentioned")
        shown.filter(mentions if is_mentions else ~mentions).update(archived_at=now, updated_at=now)
        return Response(status=status.HTTP_204_NO_CONTENT)
