/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Outlet } from "react-router";
import { AuthenticationWrapper } from "@/lib/wrappers/authentication-wrapper";
import { AppUpdate } from "@/components/plivix/app-update/app-update";
import { LiveHost } from "@/components/plivix/live/live-host";
import { PushGate } from "@/components/plivix/push-gate";
import { OfficeHost } from "@/components/plivix/office/office-host";
import { WorkspaceContentWrapper } from "@/components/workspace/content-wrapper";
import { AppRailVisibilityProvider } from "@/lib/app-rail";
import { WorkspaceAuthWrapper } from "@/layouts/auth-layout/workspace-wrapper";

export default function WorkspaceLayout() {
  return (
    <AuthenticationWrapper>
      <WorkspaceAuthWrapper>
        <AppRailVisibilityProvider isEnabled>
          <PushGate>
            <WorkspaceContentWrapper>
              <Outlet />
            </WorkspaceContentWrapper>
            <OfficeHost />
          </PushGate>
          <LiveHost />
          <AppUpdate />
        </AppRailVisibilityProvider>
      </WorkspaceAuthWrapper>
    </AuthenticationWrapper>
  );
}
