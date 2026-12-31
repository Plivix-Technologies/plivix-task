/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
import { NotAuthorizedView } from "@/components/auth-screens/not-authorized-view";
import { PageHead } from "@/components/core/page-title";
import { AccessList } from "@/components/plivix/time/access-list";
import { useIsTimeAccessShown } from "@/components/plivix/time/monitor";
import { TimerDialog } from "@/components/plivix/time/timer-dialog";
import { SettingsContentWrapper } from "@/components/settings/content-wrapper";
import { SettingsHeading } from "@/components/settings/heading";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser } from "@/hooks/store/user";
import type { Route } from "./+types/page";
import { TimeAccessHeader } from "./header";

function TimeAccessPage({ params }: Route.ComponentProps) {
  const { currentWorkspace } = useWorkspace();
  const { data: me } = useUser();
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const isShown = useIsTimeAccessShown();

  if (!currentWorkspace || !me) return null;
  if (!isShown) return <NotAuthorizedView section="settings" className="h-auto" />;

  return (
    <SettingsContentWrapper header={<TimeAccessHeader />}>
      <PageHead title={`${currentWorkspace.name} - Time access`} />
      <div className="flex w-full flex-col gap-y-6">
        <SettingsHeading
          title="Time access"
          description="Who sees whose time, screenshots and screen in Plivix Monitor. Only you, the owner, can change this."
          control={
            <Button
              variant="secondary"
              size="md"
              stretch="auto"
              label="Download the timer"
              onClick={() => setIsTimerOpen(true)}
            />
          }
        />
        <TimerDialog isOpen={isTimerOpen} onClose={() => setIsTimerOpen(false)} />
        <AccessList workspaceSlug={params.workspaceSlug} />
      </div>
    </SettingsContentWrapper>
  );
}

export default observer(TimeAccessPage);
