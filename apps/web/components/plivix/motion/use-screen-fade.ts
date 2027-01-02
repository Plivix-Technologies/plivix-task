/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef } from "react";
import { useParams, usePathname } from "next/navigation";
import { useIsPhone } from "../use-is-phone";
import { isStill } from "./task-motion";

const partsOf = (path: string) => path.split("/").filter(Boolean);

/**
 * Fades the page in when a person goes to another part of the app, such as from Home to Docs. On a phone a page further
 * in, such as a chat in the list of chats, also comes from the right, and the way back from the left.
 */
export const useScreenFade = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const isPhone = useIsPhone();
  const { workspaceSlug } = useParams();
  const path = usePathname().replace(`/${workspaceSlug}`, "");
  const last = useRef(path);

  useEffect(() => {
    const [from, to] = [partsOf(last.current), partsOf(path)];
    last.current = path;
    const isOtherPart = from[0] !== to[0];
    const deeper = Math.sign(to.length - from.length);
    if (isPhone && deeper !== 0 && !isStill()) {
      ref.current?.animate(
        [
          { opacity: 0, transform: `translateX(${deeper * 28}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 260, easing: "cubic-bezier(0.16, 0.84, 0.3, 1)" }
      );
      return;
    }
    if (isOtherPart) ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [path, isPhone]);
  return ref;
};
