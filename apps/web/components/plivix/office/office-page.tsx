/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { AddOutline, BuildingOutline, BulletedListOutline } from "@makeplane/propel/icons";
import { useLocalStorage } from "@plane/hooks";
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
  const [canDraw, setCanDraw] = useState(true);
  const { storedValue: view, setValue: setView } = useLocalStorage<"floor" | "list">("plivix_office_view", "floor");
  const inCall = current?.workspaceSlug === workspaceSlug ? current : undefined;
  // Next to a call there is only space for the list
  const is3D = canDraw && view !== "list" && !inCall;

  return (
    <SectionPage
      icon={<BuildingOutline className="size-4 text-tertiary" />}
      title="Office"
      actions={
        <>
          {canDraw && !inCall && (
            <IconButton
              variant="ghost"
              size="md"
              icon={<Icon icon={is3D ? BulletedListOutline : BuildingOutline} />}
              aria-label={is3D ? "Show as a list" : "Show the floor"}
              title={is3D ? "Show as a list" : "Show the floor"}
              onClick={() => setView(is3D ? "list" : "floor")}
            />
          )}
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
      <div
        className={cn("bg-layer-1", is3D ? "h-full" : "min-h-full", inCall && "flex flex-col lg:h-full lg:flex-row")}
      >
        {inCall && (
          <div className="h-[75dvh] shrink-0 border-b border-subtle bg-surface-1 lg:h-full lg:min-w-0 lg:flex-1 lg:border-r lg:border-b-0">
            <CallView current={inCall} />
          </div>
        )}
        <div
          className={cn(
            "vertical-scrollbar scrollbar-sm",
            inCall && "lg:w-80 lg:shrink-0 lg:overflow-y-auto",
            is3D && "h-full"
          )}
        >
          {!!error && !office && (
            <p role="alert" className="p-4 text-body-xs-regular text-secondary">
              The office could not be loaded.{" "}
              <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
                Try again
              </button>
            </p>
          )}
          {!office && !error && (
            <Loader className="grid gap-3 p-4 sm:grid-cols-2 md:p-6 lg:grid-cols-3">
              <Loader.Item height="128px" />
              <Loader.Item height="128px" />
              <Loader.Item height="128px" />
            </Loader>
          )}
          <Floor workspaceSlug={workspaceSlug} isNarrow={!!inCall} is3D={is3D} onNo3D={() => setCanDraw(false)} />
        </div>
      </div>
    </SectionPage>
  );
});
