/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { OrgChartPage } from "@/components/plivix/teams/org-chart-page";
import type { Route } from "./+types/page";

export default function Page({ params }: Route.ComponentProps) {
  return <OrgChartPage workspaceSlug={params.workspaceSlug} />;
}
