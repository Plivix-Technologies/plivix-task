/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MouseEvent, ReactNode, Ref } from "react";
import Link from "next/link";
import { ChevronRightOutline, LockOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { useAppTheme } from "@/hooks/store/use-app-theme";

type Props = {
  ref?: Ref<HTMLDivElement>;
  href: string;
  icon: ReactNode;
  label: string;
  /** How deep in the tree: space 0, folder or list 1, list in a folder 2 */
  level?: number;
  isActive?: boolean;
  isDropTarget?: boolean;
  count?: number;
  /** A short text in the place of the count, such as "40%" */
  note?: string;
  /** A number that asks for attention */
  badge?: number;
  isUnread?: boolean;
  isFaded?: boolean;
  /** Shows a lock on a phone */
  isPrivate?: boolean;
  /** Buttons that show on hover, in place of the count */
  actions?: ReactNode;
  isOpen?: boolean;
  onToggle?: () => void;
  /** For rows that only open and close, such as folders */
  onClick?: () => void;
};

/** One line of the sidebar. The icon turns into an arrow on hover when the row can be opened. */
export function SidebarRow(props: Props) {
  const {
    ref,
    href,
    icon,
    label,
    level = 0,
    isActive,
    isDropTarget,
    count,
    note,
    badge,
    isUnread,
    isFaded,
    isPrivate,
    actions,
    isOpen,
    onToggle,
    onClick,
  } = props;
  const { toggleSidebar } = useAppTheme();

  const handleClick = (event: MouseEvent) => {
    if (onClick) {
      event.preventDefault();
      onClick();
    } else if (window.innerWidth < 768) toggleSidebar(true);
  };

  return (
    <div
      ref={ref}
      className={cn(
        "group/row relative flex h-11 items-center rounded-md pr-1 text-secondary hover:bg-layer-transparent-hover max-md:text-primary md:h-7",
        isActive && "bg-accent-subtle text-accent-primary hover:bg-accent-subtle",
        isUnread && !isActive && "text-primary",
        isFaded && !isActive && "text-tertiary",
        isDropTarget && "ring-1 ring-accent-strong ring-inset"
      )}
      style={{ paddingLeft: 6 + level * 16 }}
    >
      <span className="relative grid size-5 shrink-0 place-items-center max-md:[&_svg]:size-5">
        <span className={cn("grid place-items-center", onToggle && "md:group-hover/row:opacity-0")}>{icon}</span>
        {onToggle && (
          <button
            type="button"
            aria-label={`${isOpen ? "Close" : "Open"} ${label}`}
            aria-expanded={isOpen}
            onClick={onToggle}
            className="absolute inset-0 hidden place-items-center rounded-sm text-tertiary opacity-0 group-hover/row:opacity-100 hover:bg-layer-transparent-active focus-visible:opacity-100 md:grid"
          >
            <ChevronRightOutline className={cn("size-3.5 transition-transform", isOpen && "rotate-90")} />
          </button>
        )}
      </span>
      <Link
        href={href}
        onClick={handleClick}
        draggable={false}
        aria-current={isActive ? "page" : undefined}
        className="max-md:font-normal flex h-full min-w-0 flex-1 items-center rounded-sm pl-3 text-body-sm-medium outline-none focus-visible:ring-2 focus-visible:ring-accent-strong max-md:text-[16px] md:pl-2"
      >
        <span className={cn("truncate", isUnread && "font-bold")}>{label}</span>
        {isPrivate && <LockOutline className="ml-1.5 size-3.5 shrink-0 text-tertiary md:hidden" aria-label="Private" />}
      </Link>
      {!!badge && (
        <span className="mr-1 min-w-4 shrink-0 rounded-full bg-danger-primary px-1 text-center text-[10px] leading-4 font-semibold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {(!!count || !!note) && (
        <span
          className={cn(
            "max-md:font-normal! shrink-0 px-1.5 text-caption-sm-medium text-tertiary max-md:text-[15px]!",
            actions && "md:group-hover/row:hidden"
          )}
        >
          {note ?? count}
        </span>
      )}
      {actions && (
        <span className="flex shrink-0 items-center md:hidden md:group-focus-within/row:flex md:group-hover/row:flex md:has-[[aria-expanded=true]]:flex">
          {actions}
        </span>
      )}
      {/* A finger cannot hover over the icon, so a phone has its arrow here */}
      {onToggle && (
        <button
          type="button"
          aria-label={`${isOpen ? "Close" : "Open"} ${label}`}
          aria-expanded={isOpen}
          onClick={onToggle}
          className="grid size-9 shrink-0 place-items-center text-tertiary md:hidden"
        >
          <ChevronRightOutline className={cn("size-5 transition-transform", isOpen && "rotate-90")} />
        </button>
      )}
    </div>
  );
}
