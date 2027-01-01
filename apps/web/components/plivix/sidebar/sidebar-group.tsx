/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { AddOutline, ChevronRightOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import useLocalStorage from "@/hooks/use-local-storage";

type Props = { id: string; title: string; action?: { label: string; onClick: () => void }; children: ReactNode };

/** Lines of the sidebar under a title that opens and closes them */
export function SidebarGroup({ id, title, action, children }: Props) {
  const { storedValue, setValue } = useLocalStorage<boolean>(`plivix_${id}_open`, true);
  const isOpen = storedValue ?? true;
  return (
    <section aria-label={title} className="flex flex-col gap-0.5 max-md:gap-0">
      <div className="group/section flex h-8 items-center pr-1 pl-2.5 max-md:h-10 max-md:pl-2 md:h-7 md:justify-between">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setValue(!isOpen)}
          className="max-md:font-normal flex items-center gap-1 rounded-sm text-body-xs-medium text-tertiary max-md:h-full max-md:flex-1 max-md:text-[15px]"
        >
          {title}
          <ChevronRightOutline
            className={cn(
              "size-3 opacity-0 transition-transform group-hover/section:opacity-100 max-md:hidden",
              isOpen && "rotate-90"
            )}
          />
        </button>
        {/* A finger cannot hover over the title, so a phone has its arrow at the end */}
        {action && (
          <IconButton
            variant="ghost"
            size="xs"
            icon={<Icon icon={AddOutline} />}
            aria-label={action.label}
            onClick={action.onClick}
          />
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => setValue(!isOpen)}
          className="grid size-9 place-items-center text-tertiary md:hidden"
        >
          <ChevronRightOutline className={cn("size-5 transition-transform", isOpen && "rotate-90")} />
        </button>
      </div>
      {isOpen && children}
    </section>
  );
}
