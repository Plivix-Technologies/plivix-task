/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { FILLED_HUGEICONS, HUGEICONS } from "./names";

/** One file per icon: `@makeplane/propel/dist/icons/actions/add-outline.js` */
const PROPEL_ICON = /\/@makeplane\/propel\/dist\/icons\/[\w-]+\/[\w-]+\.js$/;
const ICON = fileURLToPath(new URL("./icon.tsx", import.meta.url));

/**
 * Shows Hugeicons wherever Plane's screens, or propel's own components, use an icon of propel. The drawings are
 * swapped when the app is built, so Plane's files stay as they are and its updates still merge.
 */
export const plivixIcons = (): Plugin => ({
  name: "plivix-icons",
  enforce: "pre",
  resolveId(source) {
    // propel can't see our packages, so the icon is found from here
    return source.startsWith("@hugeicons/core-free-icons/") ? this.resolve(source, ICON, { skipSelf: true }) : null;
  },
  transform(code, id) {
    if (!PROPEL_ICON.test(id)) return null;
    const name = /export \{ (\w+) \}/.exec(code)?.[1] ?? "";
    const isFilled = name in FILLED_HUGEICONS;
    const icon = FILLED_HUGEICONS[name] ?? HUGEICONS[name];
    if (!icon) return null;
    return {
      code: [
        `import { jsx } from "react/jsx-runtime";`,
        `import icon from "@hugeicons/core-free-icons/${icon}";`,
        `import { HugeIcon } from ${JSON.stringify(ICON)};`,
        `export function ${name}(props) {`,
        `  return /* @__PURE__ */ jsx(HugeIcon, { ...props, icon${isFilled ? ", isFilled: true" : ""} });`,
        `}`,
      ].join("\n"),
      map: null,
    };
  },
});
