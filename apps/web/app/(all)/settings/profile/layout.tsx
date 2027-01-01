/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Outlet } from "react-router";
// components
import { useAccountRefresh } from "@/components/plivix/live/use-pull-to-refresh";
import { ProjectsAppPowerKProvider } from "@/components/power-k/projects-app-provider";
// lib
import { AuthenticationWrapper } from "@/lib/wrappers/authentication-wrapper";

export default function ProfileSettingsLayout() {
  useAccountRefresh();
  return (
    <>
      <ProjectsAppPowerKProvider />
      <AuthenticationWrapper>
        <div className="plivix-frame relative flex size-full overflow-hidden max-md:pt-[calc(env(safe-area-inset-top)+12px)] md:p-2">
          <main className="relative flex size-full flex-col overflow-hidden bg-surface-1 md:rounded-lg">
            <div className="size-full overflow-hidden">
              <Outlet />
            </div>
          </main>
        </div>
      </AuthenticationWrapper>
    </>
  );
}
