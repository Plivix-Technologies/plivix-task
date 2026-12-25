/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import Link from "next/link";
import { cn } from "@plane/utils";

const TABS = [
  { id: "office", label: "Rooms", path: "/office/" },
  { id: "meetings", label: "Meetings", path: "/office/meetings/" },
] as const;

export function OfficeTabs({ workspaceSlug, active }: { workspaceSlug: string; active: "office" | "meetings" }) {
  return (
    <nav aria-label="Office" className="flex rounded-md bg-layer-1 p-0.5">
      {TABS.map(({ id, label, path }) => (
        <Link
          key={id}
          href={`/${workspaceSlug}${path}`}
          aria-current={id === active ? "page" : undefined}
          className={cn(
            "rounded-sm px-2.5 py-1 text-caption-md-medium text-tertiary",
            id === active && "bg-surface-1 text-primary shadow-raised-100"
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
