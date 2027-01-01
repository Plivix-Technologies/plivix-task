/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { cn } from "@plane/utils";

type CardProps = { title: string; actions?: ReactNode; className?: string; children: ReactNode };

export function HomeCard({ title, actions, className, children }: CardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex h-80 min-w-0 flex-col overflow-hidden rounded-xl border border-subtle bg-surface-1 shadow-raised-100",
        className
      )}
    >
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 px-4">
        <h2 className="truncate text-body-sm-semibold text-primary">{title}</h2>
        {actions}
      </header>
      <div className="vertical-scrollbar scrollbar-sm min-h-0 flex-1 overflow-y-auto px-2 pb-2">{children}</div>
    </section>
  );
}

export function HomeCardEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="grid h-full place-items-center px-6 text-center text-body-xs-regular text-tertiary">{children}</p>
  );
}

type RowProps = { icon: ReactNode; name: string; detail?: ReactNode; onClick: () => void; children?: ReactNode };

export function HomeRow({ icon, name, detail, onClick, children }: RowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-body-xs-regular text-primary outline-none hover:bg-layer-transparent-hover focus-visible:ring-2 focus-visible:ring-accent-strong max-md:h-11 max-md:gap-3 max-md:text-[16px]"
    >
      <span className="grid size-5 shrink-0 place-items-center max-md:[&_svg]:size-5">{icon}</span>
      <span className="min-w-0 shrink truncate">{name}</span>
      {detail && <span className="min-w-0 shrink-[2] truncate text-caption-md-regular text-tertiary">{detail}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-2">{children}</span>
    </button>
  );
}
