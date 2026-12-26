/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { AnimatedIcon, AnimatedMore } from "@plivix/icons/animated";
import { AppSidebarItem } from "@/components/sidebar/sidebar-item";
import { useRailItems } from "./rail-items";
import type { TRailItem } from "./rail-items";

const GAP = 8;

const TILE =
  "flex flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-caption-md-medium text-secondary outline-none hover:bg-layer-transparent-hover focus-visible:ring-2 focus-visible:ring-accent-strong";

function Tile({ item, onOpen }: { item: TRailItem; onOpen: () => void }) {
  const { label, icon, color, href = "#", isExternal } = item;
  const open = () => {
    item.onClick?.();
    onOpen();
  };
  const content = (
    <>
      <span className="grid size-9 place-items-center rounded-lg text-white" style={{ background: color }}>
        {icon}
      </span>
      {label}
    </>
  );
  return isExternal ? (
    <a href={href} className={TILE} onClick={open} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    <Link href={href} className={TILE} onClick={open}>
      {content}
    </Link>
  );
}

/** The items that fit in the height of the rail. "More" holds the others. */
export const RailNav = observer(function RailNav({ showLabel }: { showLabel: boolean }) {
  const items = useRailItems().filter(({ shouldRender }) => shouldRender);
  const [height, setHeight] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer_ = new ResizeObserver(() => setHeight(element.clientHeight));
    observer_.observe(element);
    return () => observer_.disconnect();
  }, []);

  const room = Math.floor((height + GAP) / ((showLabel ? 48 : 32) + GAP));
  const regular = items.filter(({ isExtra }) => !isExtra);
  const shown = regular.slice(0, Math.max(room - 1, 1));
  const others = items.filter((item) => !shown.includes(item));
  const hasNew = others.some(({ badge, hasDot }) => badge || hasDot);
  const isMoreActive = isOpen || others.some(({ isActive }) => isActive);

  return (
    <nav ref={measure} aria-label="Main" className="flex min-h-0 flex-1 flex-col overflow-hidden" style={{ gap: GAP }}>
      {shown.map((item) => (
        <AppSidebarItem key={item.label} item={{ ...item, showLabel }} />
      ))}
      {others.length > 0 && (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                aria-label="More"
                className="group flex flex-col items-center justify-center gap-0.5 rounded-md text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong"
              >
                <AppSidebarItem.Icon
                  icon={<AnimatedIcon icon={AnimatedMore} isActive={isOpen} />}
                  highlight={isMoreActive}
                  hasDot={hasNew}
                />
                {showLabel && <AppSidebarItem.Label label="More" highlight={isMoreActive} />}
              </button>
            }
          />
          <PopoverContent side="right" align="start">
            <div className="grid w-64 grid-cols-3 gap-1">
              {others.map((item) => (
                <Tile key={item.label} item={item} onOpen={() => setIsOpen(false)} />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </nav>
  );
});
