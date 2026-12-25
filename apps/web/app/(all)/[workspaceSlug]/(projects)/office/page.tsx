/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { OfficePage } from "@/components/plivix/office/office-page";
import type { Route } from "./+types/page";

export default function Page({ params }: Route.ComponentProps) {
  return <OfficePage workspaceSlug={params.workspaceSlug} />;
}
