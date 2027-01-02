/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useLayoutEffect, useRef } from "react";

/** A message this young has just come in. An older one was there when the chat opened. */
const NEW_MS = 10_000;
const seen = new Set<string>();

/** A message that someone just sent rises into the chat. Opening the chat again does not repeat that. */
export const useArrival = <T extends HTMLElement>(id: string, createdAt: string) => {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (Math.abs(Date.now() - new Date(createdAt).getTime()) > NEW_MS || seen.has(id)) return;
    seen.add(id);
    ref.current?.classList.add("plivix-arrive");
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
};
