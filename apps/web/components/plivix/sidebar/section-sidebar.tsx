/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { ScrollArea } from "@makeplane/propel/components/scroll-area";
import { AddOutline } from "@makeplane/propel/icons";
import { AppSidebarToggleButton } from "@/components/sidebar/sidebar-toggle-button";

type Props = {
  title: string;
  /** The button that makes something new, or a button of the section's own */
  create?: { label: string; onClick: () => void } | ReactNode;
  children: ReactNode;
};

const isButton = (create: Props["create"]): create is { label: string; onClick: () => void } =>
  !!create && typeof create === "object" && "onClick" in create;

/** The sidebar next to the rail for every section but Home */
export function SectionSidebar({ title, create, children }: Props) {
  return (
    <nav aria-label={title} className="relative flex h-full w-full animate-fade-in flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-1 pr-2 pl-4">
        <span className="text-body-md-semibold text-primary">{title}</span>
        <div className="flex items-center gap-1">
          <AppSidebarToggleButton />
          {isButton(create) ? (
            <IconButton
              variant="primary"
              size="sm"
              icon={<Icon icon={AddOutline} />}
              aria-label={create.label}
              onClick={create.onClick}
            />
          ) : (
            create
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <ScrollArea orientation="vertical" visibility="auto" size="sm">
          <div className="flex min-h-full w-full flex-col gap-3 overflow-x-hidden px-2 pb-4">{children}</div>
        </ScrollArea>
      </div>
    </nav>
  );
}

/** Says that a group has no lines yet */
export const SidebarNote = ({ children }: { children: ReactNode }) => (
  <p className="px-2.5 py-1 text-caption-md-regular text-placeholder">{children}</p>
);
