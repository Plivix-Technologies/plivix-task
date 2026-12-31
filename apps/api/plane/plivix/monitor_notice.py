# SPDX-License-Identifier: AGPL-3.0-only

"""What Plivix Monitor tells people, such as to start their timer: on their devices, and as a card in the open app.

The Monitor decides who may send and how often. Here it is only delivered.
"""

from urllib.parse import urlsplit
from uuid import uuid4

from django.conf import settings
from django.core.cache import cache
from rest_framework import serializers, status
from rest_framework.response import Response

from plane.app.permissions import ROLE
from plane.app.views.base import BaseAPIView

from .monitor import MonitorView, members_of
from .push import push_now

# After this it is no longer about now
SHOWN_FOR = 2 * 60 * 60


def _key(user_id):
    return f"plivix-monitor-notice:{user_id}"


def notice_of(user):
    return cache.get(_key(user.id))


class NoticeSerializer(serializers.Serializer):
    user_ids = serializers.ListField(child=serializers.UUIDField(), min_length=1, max_length=200)
    title = serializers.CharField(max_length=80)
    body = serializers.CharField(max_length=200)
    url = serializers.CharField(max_length=500)

    def validate_url(self, value):
        """Only the Monitor and this app, so that nobody can be sent to another site."""
        ours = {urlsplit(address or "").netloc for address in (settings.PLIVIX_MONITOR_URL, settings.WEB_URL)} - {""}
        try:
            url = urlsplit(value)
        except ValueError:
            url = None
        # A browser reads a backslash as a slash, and Python does not
        if url is None or "\\" in value or url.scheme != "https" or url.netloc not in ours:
            raise serializers.ValidationError("This has to be an address of Plivix Monitor or Plivix Tasks.")
        return value


class NotifyEndpoint(MonitorView):
    def post(self, request):
        serializer = NoticeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        members = members_of(self.workspace).filter(member_id__in=data["user_ids"], role__gt=ROLE.GUEST.value)
        user_ids = set(members.values_list("member_id", flat=True))
        message = {"title": data["title"], "body": data["body"], "url": data["url"]}
        for user_id in user_ids:
            cache.set(_key(user_id), {"id": uuid4().hex, **message}, SHOWN_FOR)
        # With a tag of its own, a reminder that is sent again alerts again, also where the same tag stays silent
        reached = push_now(user_ids, {**message, "tag": f"monitor-{uuid4().hex}"})
        return Response({"results": {str(id): {"app": True, "devices": reached.get(id, 0)} for id in user_ids}})


class MyNoticeEndpoint(BaseAPIView):
    def delete(self, request, notice_id):
        """Closes the card on every device of the person. A newer one stays."""
        notice = notice_of(request.user)
        if notice and notice["id"] == notice_id:
            cache.delete(_key(request.user.id))
        return Response(status=status.HTTP_204_NO_CONTENT)
