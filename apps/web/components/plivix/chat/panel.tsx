/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { CloseOutline } from "@makeplane/propel/icons";

type Props = { title: string; note?: string; onClose: () => void; children: ReactNode };

/** What stands next to the messages of a channel. On a small screen it covers them. */
export function Panel({ title, note, onClose, children }: Props) {
  return (
    <aside
      aria-label={title}
      className="absolute inset-0 z-[2] flex flex-col bg-surface-1 lg:static lg:w-80 lg:shrink-0 lg:border-l lg:border-subtle xl:w-[26rem]"
    >
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-subtle pr-2 pl-4">
        <h2 className="flex min-w-0 items-baseline gap-2 text-body-sm-semibold text-primary">
          {title}
          {note && <span className="truncate text-caption-md-regular text-tertiary">{note}</span>}
        </h2>
        <IconButton
          variant="ghost"
          size="sm"
          icon={<Icon icon={CloseOutline} />}
          aria-label={`Close ${title.toLowerCase()}`}
          onClick={onClose}
        />
      </div>
      {children}
    </aside>
  );
}
