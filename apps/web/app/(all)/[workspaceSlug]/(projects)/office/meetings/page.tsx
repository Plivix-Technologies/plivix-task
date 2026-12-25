/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { MeetingsPage } from "@/components/plivix/office/meetings-page";
import type { Route } from "./+types/page";

export default function Page({ params }: Route.ComponentProps) {
  return <MeetingsPage workspaceSlug={params.workspaceSlug} />;
}
