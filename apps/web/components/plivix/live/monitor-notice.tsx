/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { Button } from "@makeplane/propel/components/button";
import { AnimatedIcon, AnimatedTimer } from "@plivix/icons/animated";
import { plivixService } from "@/services/plivix.service";
import type { TNotice } from "@/services/plivix.service";

/** What Plivix Monitor asks of the person, such as to start their timer. It stays until they open or close it. */
export function MonitorNotice({ notice }: { notice: TNotice }) {
  const [isClosed, setIsClosed] = useState(false);
  if (isClosed) return null;

  const close = () => {
    setIsClosed(true);
    // Without internet it comes back with the next start, which is better than being lost
    plivixService.closeNotice(notice.id).catch(() => {});
  };
  const open = () => {
    window.open(notice.url, "_blank", "noopener,noreferrer");
    close();
  };

  return (
    <section
      role="alert"
      className="fixed top-[calc(env(safe-area-inset-top)+104px)] right-3 left-3 z-[60] flex gap-3 rounded-xl border border-subtle bg-surface-1 p-3 shadow-overlay-200 md:left-auto md:w-80"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-primary">
        <AnimatedIcon icon={AnimatedTimer} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-body-xs-semibold break-words text-primary">{notice.title}</h2>
        <p className="text-caption-md-regular break-words text-secondary">{notice.body}</p>
        <div className="mt-2.5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" stretch="auto" label="Close" onClick={close} />
          <Button variant="primary" size="sm" stretch="auto" label="Open" onClick={open} />
        </div>
      </div>
    </section>
  );
}
