/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ChatPage } from "@/components/plivix/chat/chat-page";
import { ChannelsPage, RepliesPage, SavedPage } from "@/components/plivix/chat/finds-pages";
import type { Route } from "./+types/page";

const PAGES = new Map([
  ["replies", RepliesPage],
  ["saved", SavedPage],
  ["channels", ChannelsPage],
]);

export default function Page({ params }: Route.ComponentProps) {
  const Found = PAGES.get(params.channelId);
  if (Found) return <Found workspaceSlug={params.workspaceSlug} />;
  return <ChatPage workspaceSlug={params.workspaceSlug} channelId={params.channelId} />;
}
