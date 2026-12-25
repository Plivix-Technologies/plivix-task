# SPDX-License-Identifier: AGPL-3.0-only

from django.urls import path

from .monitor import AuthorizeEndpoint, PeopleEndpoint, TokenEndpoint

urlpatterns = [
    path("authorize/", AuthorizeEndpoint.as_view(), name="plivix-monitor-authorize"),
    path("token/", TokenEndpoint.as_view(), name="plivix-monitor-token"),
    path("people/", PeopleEndpoint.as_view(), name="plivix-monitor-people"),
]
