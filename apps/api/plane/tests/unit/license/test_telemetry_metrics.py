# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Usage metrics must not leave the server unless OTLP_ENDPOINT names a collector of our own."""

import pytest

from plane.license.bgtasks import telemetry_metrics


@pytest.mark.unit
@pytest.mark.parametrize(("endpoint", "pushed"), [(None, 0), ("", 0), ("https://metrics.example.com", 1)])
def test_metrics_go_out_only_to_a_collector_of_our_own(monkeypatch, endpoint, pushed):
    calls = []
    monkeypatch.setattr(telemetry_metrics, "_collect_and_push_metrics", lambda: calls.append(1))
    if endpoint is None:
        monkeypatch.delenv("OTLP_ENDPOINT", raising=False)
    else:
        monkeypatch.setenv("OTLP_ENDPOINT", endpoint)

    telemetry_metrics.push_instance_metrics()

    assert len(calls) == pushed
