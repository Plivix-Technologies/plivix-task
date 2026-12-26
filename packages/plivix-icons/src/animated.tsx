/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useEffect, useRef } from "react";
import type { ComponentType, HTMLAttributes, Ref } from "react";

type Handle = { startAnimation: () => void; stopAnimation: () => void };

/** An icon of `@animateicons/react/huge` */
export type AnimatedGlyph = ComponentType<
  Omit<
    HTMLAttributes<HTMLDivElement>,
    "color" | "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd" | "onAnimationIteration"
  > & { size?: number; duration?: number; ref?: Ref<Handle> }
>;

const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = {
  icon: AnimatedGlyph;
  size?: number;
  className?: string;
  /** Moves once each time this becomes true, such as when a tab is chosen */
  isActive?: boolean;
};

/**
 * An icon that moves once when a person acts on it: when it becomes active, or when the pointer enters the link or
 * button around it. It never loops, and stays still for people who prefer reduced motion.
 */
export function AnimatedIcon({ icon: Glyph, size = 20, className, isActive = false }: Props) {
  const handle = useRef<Handle>(null);
  const wasActive = useRef(isActive);

  useEffect(() => {
    if (isActive && !wasActive.current && !prefersStill()) handle.current?.startAnimation();
    wasActive.current = isActive;
  }, [isActive]);

  const listen = useCallback((element: HTMLSpanElement | null) => {
    const control = element?.closest("a, button, label, [role='button']");
    if (!control) return;
    const start = (event: Event) => {
      const isMouse = (event as PointerEvent).pointerType === "mouse";
      if (isMouse && !prefersStill()) handle.current?.startAnimation();
    };
    const stop = () => handle.current?.stopAnimation();
    control.addEventListener("pointerenter", start);
    control.addEventListener("pointerleave", stop);
    return () => {
      control.removeEventListener("pointerenter", start);
      control.removeEventListener("pointerleave", stop);
    };
  }, []);

  return (
    <span ref={listen} aria-hidden="true" className={`plivix-animated-icon inline-flex shrink-0 ${className ?? ""}`}>
      <Glyph ref={handle} size={size} />
    </span>
  );
}

export {
  Add01Icon as AnimatedAdd,
  Analytics01Icon as AnimatedAnalytics,
  Building01Icon as AnimatedBuilding,
  Calendar01Icon as AnimatedCalendar,
  Chat01Icon as AnimatedChat,
  CheckmarkCircle01Icon as AnimatedCheckmark,
  CopyIcon as AnimatedCopy,
  DownloadIcon as AnimatedDownload,
  File01Icon as AnimatedFile,
  Flag01Icon as AnimatedFlag,
  Home01Icon as AnimatedHome,
  Layout01Icon as AnimatedBoard,
  LayoutGridIcon as AnimatedSpaces,
  MoreHorizontalIcon as AnimatedMore,
  NotificationIcon as AnimatedBell,
  Refresh01Icon as AnimatedRefresh,
  Settings01Icon as AnimatedSettings,
  Timer01Icon as AnimatedTimer,
  UserGroupIcon as AnimatedPeople,
} from "@animateicons/react/huge";
