/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import useSWR from "swr";
// plane imports
import { WORKSPACE_DEFAULT_SEARCH_RESULT } from "@plane/constants";
import type { IWorkspaceSearchResults } from "@plane/types";
import { cn } from "@plane/utils";
// components
import { useChannelName, useChannels } from "@/components/plivix/chat/use-chat";
import { ChatResults } from "@/components/plivix/search/chat-results";
import { FEW, SearchKinds } from "@/components/plivix/search/kinds";
import type { TSearchKind } from "@/components/plivix/search/kinds";
// hooks
import { usePowerK } from "@/hooks/store/use-power-k";
import useDebounce from "@/hooks/use-debounce";
import { chatService } from "@/services/chat.service";
import { WorkspaceService } from "@/services/workspace.service";
// local imports
import type { TPowerKContext, TPowerKPageType } from "../../core/types";
import { PowerKModalNoSearchResultsCommand } from "./no-results-command";
import { PowerKModalSearchResults } from "./search-results";
// services init
const workspaceService = new WorkspaceService();

type Props = {
  activePage: TPowerKPageType | null;
  context: TPowerKContext;
  isWorkspaceLevel: boolean;
  searchTerm: string;
  updateSearchTerm: (value: string) => void;
  handleSearchMenuClose?: () => void;
  /** The commands. They come after what is found, else one of them would be the first choice. */
  children: ReactNode;
};

export const PowerKModalSearchMenu = observer(function PowerKModalSearchMenu(props: Props) {
  const { activePage, context, isWorkspaceLevel, searchTerm, updateSearchTerm, handleSearchMenuClose } = props;
  const { children } = props;
  const [kind, setKind] = useState<TSearchKind>("all");
  const typed = searchTerm.trim();
  const search = useDebounce(typed, 300);
  // navigation
  const params = useParams();
  const workspaceSlug = params.workspaceSlug?.toString() ?? "";
  const projectId = params.projectId?.toString();
  // store hooks
  const { togglePowerKModal } = usePowerK();
  const { channels: allChannels = [] } = useChannels(workspaceSlug);
  const nameOf = useChannelName();

  const isActive = !activePage && !!workspaceSlug && !!search;
  // All of it shows at once, so that the first line is the first choice
  const { data, isLoading } = useSWR(
    isActive ? ["PLIVIX_SEARCH", workspaceSlug, search, projectId, isWorkspaceLevel] : null,
    async () => {
      const [found, messages] = await Promise.allSettled([
        workspaceService.searchWorkspace(workspaceSlug, {
          ...(projectId ? { project_id: projectId } : {}),
          search,
          workspace_search: !projectId || isWorkspaceLevel,
        }),
        chatService.search(workspaceSlug, search),
      ]);
      return {
        results: found.status === "fulfilled" ? found.value.results : undefined,
        messages: messages.status === "fulfilled" ? messages.value : undefined,
      };
    },
    { keepPreviousData: true, revalidateOnFocus: false }
  );

  if (activePage) return <>{children}</>;

  const pick = <T,>(of: TSearchKind, rows: T[] = []) => (kind === of ? rows : kind === "all" ? rows.slice(0, FEW) : []);
  const results = Object.fromEntries(
    Object.entries(data?.results ?? WORKSPACE_DEFAULT_SEARCH_RESULT.results).map(([key, rows]) => [
      key,
      pick(key as TSearchKind, rows as unknown[]),
    ])
  ) as IWorkspaceSearchResults["results"];
  const messages = pick("message", data?.messages);
  const channels = pick(
    "channel",
    allChannels.filter((channel) => nameOf(channel).toLowerCase().includes(typed.toLowerCase()))
  );
  const isSearching = typed !== search || isLoading;
  const count = Object.values(results).reduce((sum, rows) => sum + rows.length, messages.length + channels.length);

  const handleClosePalette = () => {
    handleSearchMenuClose?.();
    togglePowerKModal(false);
  };

  return (
    <>
      <SearchKinds value={kind} onChange={setKind} />
      {typed && (
        <div aria-busy={isSearching} className={cn(isSearching && "opacity-60")}>
          {!isSearching && !count && (
            <PowerKModalNoSearchResultsCommand
              context={context}
              searchTerm={searchTerm}
              updateSearchTerm={updateSearchTerm}
            />
          )}
          <PowerKModalSearchResults closePalette={handleClosePalette} results={{ results }} />
          <ChatResults
            workspaceSlug={workspaceSlug}
            channels={channels}
            allChannels={allChannels}
            messages={messages}
            onChoose={handleClosePalette}
          />
        </div>
      )}
      {!typed && kind !== "all" && (
        <p className="px-2 py-6 text-center text-body-xs-regular text-tertiary">Type what you look for.</p>
      )}
      {kind === "all" && (!typed || !isSearching) && children}
    </>
  );
});
