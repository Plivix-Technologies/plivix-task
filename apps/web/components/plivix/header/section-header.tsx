/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";

/** The top bar of a workspace page, such as Teams or Docs. */
export function SectionHeader({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      <h1 className="flex min-w-0 items-center gap-2 text-body-sm-semibold text-primary">
        <span key={title} className="plivix-hinge inline-flex shrink-0">
          {icon}
        </span>
        <span className="truncate">{title}</span>
      </h1>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </div>
  );
}
