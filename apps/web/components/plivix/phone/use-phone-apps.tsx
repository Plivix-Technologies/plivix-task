/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { useParams, usePathname } from "next/navigation";
import { StickyNoteOutline } from "@makeplane/propel/icons";
import { useRailItems } from "../rail-items";
import { sectionOf } from "../sections";

export type TPhoneApp = {
  label: string;
  icon: ReactNode;
  href: string;
  color: string;
  badge?: number;
  isExternal?: boolean;
  isOpen?: boolean;
};

const ORDER = [
  "Docs",
  "Office",
  "Reports",
  "Teams",
  "Goals",
  "Time",
  "Spaces",
  "Notepad",
  "Planner",
  "Chat",
  "Whiteboards",
];

/** Everything that opens from the last place of the bar on a phone. Use it in a component wrapped in `observer`. */
export const usePhoneApps = (): TPhoneApp[] => {
  const { workspaceSlug } = useParams();
  const pathname = usePathname();
  const base = `/${workspaceSlug}`;
  const items = useRailItems().filter(({ label, shouldRender }) => shouldRender && label !== "Home");
  // On a phone only the page counts, not the item of the rail that was chosen last
  const section = sectionOf(pathname.replace(/\/$/, ""), workspaceSlug?.toString() ?? "");
  const isNotepad = pathname.startsWith(`${base}/stickies`);
  const apps: TPhoneApp[] = [
    ...items.map(({ label, icon, href, color, badge, isExternal }) => ({
      label,
      icon,
      color,
      badge,
      isExternal,
      isOpen: label.toLowerCase() === section,
      // The list of spaces is a page of its own on a phone
      href: label === "Spaces" ? `${base}/spaces/` : (href ?? `${base}/`),
    })),
    {
      label: "Notepad",
      icon: <StickyNoteOutline className="size-5" />,
      href: `${base}/stickies/`,
      color: "#e0a100",
      isOpen: isNotepad,
    },
  ];
  return orderBy(apps, ({ label }) => ORDER.indexOf(label));
};
