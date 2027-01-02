/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

type Props = { at: string; fill: string; className?: string };

/** One side of something that is folded from paper. The thin line closes the gap that is seen between two sides. */
export const Facet = ({ at, fill, className }: Props) => (
  <polygon points={at} fill={fill} stroke={fill} strokeWidth=".6" strokeLinejoin="round" className={className} />
);
