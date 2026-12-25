/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { AddOutline, BuildingOutline } from "@makeplane/propel/icons";
import { Loader } from "@plane/blocks/skeleton";
import { cn } from "@plane/utils";
import { SectionPage } from "../section-page";
import { useCall } from "./call";
import { CallView } from "./call-view";
import { Floor } from "./floor";
import { OfficeTabs } from "./office-tabs";
import { RoomDialog } from "./room-dialog";
import { useOffice } from "./use-office";

export const OfficePage = observer(function OfficePage({ workspaceSlug }: { workspaceSlug: string }) {
  const { office, error, refresh } = useOffice(workspaceSlug);
  const { call: current } = useCall();
  const [isOpen, setIsOpen] = useState(false);
  const inCall = current?.workspaceSlug === workspaceSlug ? current : undefined;

  return (
    <SectionPage
      icon={<BuildingOutline className="size-4 text-tertiary" />}
      title="Office"
      actions={
        <>
          <OfficeTabs workspaceSlug={workspaceSlug} active="office" />
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            icon={<Icon icon={AddOutline} />}
            label="Room"
            onClick={() => setIsOpen(true)}
          />
        </>
      }
    >
      <RoomDialog
        workspaceSlug={workspaceSlug}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={() => void refresh()}
      />
      <div className={cn("min-h-full bg-layer-1", inCall && "flex flex-col lg:h-full lg:flex-row")}>
        {inCall && (
          <div className="h-[75dvh] shrink-0 border-b border-subtle bg-surface-1 lg:h-full lg:min-w-0 lg:flex-1 lg:border-r lg:border-b-0">
            <CallView current={inCall} />
          </div>
        )}
        <div
          className={cn(
            "vertical-scrollbar scrollbar-sm p-4 md:p-6",
            inCall ? "lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:p-4" : "mx-auto max-w-6xl"
          )}
        >
          {!!error && !office && (
            <p role="alert" className="text-body-xs-regular text-secondary">
              The office could not be loaded.{" "}
              <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
                Try again
              </button>
            </p>
          )}
          {!office && !error && (
            <Loader className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Loader.Item height="128px" />
              <Loader.Item height="128px" />
              <Loader.Item height="128px" />
            </Loader>
          )}
          <Floor workspaceSlug={workspaceSlug} isNarrow={!!inCall} />
        </div>
      </div>
    </SectionPage>
  );
});
