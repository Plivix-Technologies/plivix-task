/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ChatHome } from "@/components/plivix/chat/chat-home";
import type { Route } from "./+types/page";

export default function Page({ params }: Route.ComponentProps) {
  return <ChatHome workspaceSlug={params.workspaceSlug} />;
}
