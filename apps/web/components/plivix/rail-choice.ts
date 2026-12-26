/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { sectionOf } from "./sections";
import type { TSection } from "./sections";

/** Lists and channels are also in the sidebar of Home, so the item that was chosen last decides which one shows. */
type TChoice = "home" | "spaces" | "chat";

const KEY = "plivix_rail";
const listeners = new Set<() => void>();
const read = () => sessionStorage.getItem(KEY) as TChoice | null;

export const chooseInRail = (choice: TChoice) => {
  sessionStorage.setItem(KEY, choice);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The item of the rail that the page belongs to, whose sidebar shows */
export const useSection = (workspaceSlug: string): TSection | "home" => {
  const section = sectionOf(usePathname(), workspaceSlug);
  const choice = useSyncExternalStore(subscribe, read, () => null);
  if (section === "chat" && choice === "home") return "home";
  if (section === "spaces" && choice !== "spaces") return "home";
  return section;
};
