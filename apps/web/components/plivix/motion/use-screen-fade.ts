/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef } from "react";
import { useParams, usePathname } from "next/navigation";

/** Fades the page in when a person goes to another part of the app, such as from Home to Docs. */
export const useScreenFade = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const { workspaceSlug } = useParams();
  const section = usePathname().replace(`/${workspaceSlug}`, "").split("/")[1] ?? "";
  const lastSection = useRef(section);

  useEffect(() => {
    if (lastSection.current === section) return;
    lastSection.current = section;
    ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [section]);
  return ref;
};
