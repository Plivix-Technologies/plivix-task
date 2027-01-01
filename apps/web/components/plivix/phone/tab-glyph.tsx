/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** The body of an icon, and a line that stays visible when the body is filled */
const GLYPHS = {
  home: {
    body: "M4 10.9c0-1 .46-1.94 1.25-2.56l5-3.93a2.84 2.84 0 0 1 3.5 0l5 3.93A3.25 3.25 0 0 1 20 10.9v5.85A3.25 3.25 0 0 1 16.75 20h-9.5A3.25 3.25 0 0 1 4 16.75z",
    line: "M9.5 15.75h5",
  },
  inbox: {
    body: "M4 7.5A3.5 3.5 0 0 1 7.5 4h9A3.5 3.5 0 0 1 20 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5z",
    line: "M4 13.5h3.6c.5 0 .95.3 1.15.75l.1.25c.2.45.65.75 1.15.75h4c.5 0 .95-.3 1.15-.75l.1-.25c.2-.45.65-.75 1.15-.75H20",
  },
  tasks: {
    body: "M11.5 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5M13 20H6.9c-1.2 0-2.1-1.1-1.8-2.25.65-2.5 3.2-3.75 6.4-3.75.9 0 1.75.1 2.5.3",
    line: "m14.6 17.6 1.9 1.9 3.5-3.9",
  },
} as const;

/** The icons of the bar on a phone: lines, and filled for the page that is open */
export function TabGlyph({ name, isActive }: { name: keyof typeof GLYPHS; isActive: boolean }) {
  const { body, line } = GLYPHS[name];
  // The check of My Tasks stands beside the body, the other lines lie on it
  const isCut = isActive && name !== "tasks";
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={body} fill={isActive ? "currentColor" : "none"} />
      <path d={line} stroke={isCut ? "var(--bg-surface-1)" : undefined} />
    </svg>
  );
}
