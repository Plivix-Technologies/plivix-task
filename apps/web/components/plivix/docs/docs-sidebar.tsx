/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams, useSearchParams } from "next/navigation";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { AddOutline, LockOutline, PagesOutline, UserOutline } from "@makeplane/propel/icons";
import { Logo } from "@plane/blocks/emoji-icon-picker";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { SpaceAvatar } from "../space-avatar";
import { NewDocMenu } from "./new-doc-menu";
import { useDocs } from "./use-docs";

export const DocsSidebar = observer(function DocsSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const pageId = useParams().pageId?.toString();
  const search = useSearchParams();
  const show = search.get("show");
  const spaceId = search.get("space");
  const { docs, spaces, isMine, isPrivate } = useDocs(workspaceSlug);
  // The space of the open doc is open, until the person closes it
  const [openSpaces, setOpenSpaces] = useState<Record<string, boolean>>({});
  const url = `/${workspaceSlug}/docs`;
  const isList = !pageId && !spaceId;

  return (
    <SectionSidebar
      title="Docs"
      create={
        <NewDocMenu
          workspaceSlug={workspaceSlug}
          button={(isCreating) => (
            <IconButton
              variant="primary"
              size="sm"
              icon={<Icon icon={AddOutline} />}
              aria-label="New doc"
              loading={isCreating}
            />
          )}
        />
      }
    >
      <div className="flex flex-col gap-0.5">
        <SidebarRow
          href={url}
          icon={<PagesOutline className="size-4" />}
          label="All docs"
          count={docs?.length}
          isActive={isList && !show}
        />
        <SidebarRow
          href={`${url}?show=mine`}
          icon={<UserOutline className="size-4" />}
          label="Created by me"
          count={docs?.filter(({ page }) => isMine(page)).length}
          isActive={isList && show === "mine"}
        />
        <SidebarRow
          href={`${url}?show=private`}
          icon={<LockOutline className="size-4" />}
          label="Private"
          count={docs?.filter(({ page }) => isPrivate(page)).length}
          isActive={isList && show === "private"}
        />
      </div>
      <SidebarGroup id="doc_spaces" title="Spaces">
        {spaces.map((space) => {
          const inSpace = docs?.filter((doc) => doc.space.id === space.id) ?? [];
          const isOpen = openSpaces[space.id] ?? inSpace.some(({ page }) => page.id === pageId);
          return (
            <div key={space.id} className="flex flex-col gap-0.5">
              <SidebarRow
                href={`${url}?space=${space.id}`}
                icon={<SpaceAvatar id={space.id} name={space.name} logo={space.logo_props} size={20} />}
                label={space.name}
                count={inSpace.length}
                isActive={!pageId && spaceId === space.id}
                isOpen={isOpen}
                onToggle={
                  inSpace.length ? () => setOpenSpaces((rows) => ({ ...rows, [space.id]: !isOpen })) : undefined
                }
              />
              {isOpen &&
                inSpace.map(({ page }) => (
                  <SidebarRow
                    key={page.id}
                    level={1}
                    href={`/${workspaceSlug}/projects/${space.id}/pages/${page.id}`}
                    icon={
                      page.logo_props?.in_use ? (
                        <Logo logo={page.logo_props} size={16} />
                      ) : (
                        <PagesOutline className="size-4" />
                      )
                    }
                    label={page.name || "Untitled"}
                    isActive={pageId === page.id}
                  />
                ))}
            </div>
          );
        })}
        {!spaces.length && <SidebarNote>No spaces with docs</SidebarNote>}
      </SidebarGroup>
    </SectionSidebar>
  );
});
