/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { observer } from "mobx-react";
import {
  AddOutline,
  FullScreenOutline,
  HierarchyOutline,
  LockOutline,
  MembersOutline,
  MinusOutline,
  SearchOutline,
} from "@makeplane/propel/icons";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { plivixService } from "@/services/plivix.service";
import type { TOrgPerson } from "@/services/plivix.service";
import { showFailure } from "../form-dialog";
import { SectionPage } from "../section-page";
import { OrgChart } from "./org-chart";
import { OrgPersonDialog } from "./org-person-dialog";
import { managersOf, treeOf, withEveryoneBelow } from "./org-tree";
import { useOrgChart } from "./use-org-chart";
import { EmptyArt } from "../motion/empty-art";

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.5;
/** A phone starts with a part of a big chart, because the names have to be readable */
const MIN_FIRST_ZOOM = 0.6;

type TConfirm = { kind: "remove"; person: TOrgPerson } | { kind: "share" };

export const OrgChartPage = observer(function OrgChartPage({ workspaceSlug }: { workspaceSlug: string }) {
  const { chart, error, refresh, move, nameOf, canEdit } = useOrgChart(workspaceSlug);
  const [closed, setClosed] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [zoom, setZoom] = useState(1);
  const [editing, setEditing] = useState<{ person?: TOrgPerson; managerId: string | null } | undefined>();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [confirm, setConfirm] = useState<TConfirm | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const area = useRef<HTMLDivElement | null>(null);
  const drawing = useRef<HTMLDivElement | null>(null);
  const pan = useRef<{ x: number; y: number } | null>(null);

  const people = chart?.people ?? [];
  const words = search.trim().toLowerCase();
  const found = words
    ? people.filter((person) => `${nameOf(person)} ${person.title}`.toLowerCase().includes(words)).map(({ id }) => id)
    : [];
  const managers = [...new Set(people.flatMap((person) => person.manager_id ?? []))];
  const [firstFound] = found;
  // A search also finds who is in a part that is closed
  const open = new Set(found.flatMap((id) => managersOf(people, id)));

  const changeZoom = (to: number) => setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(to * 10) / 10)));

  const fit = (smallest = MIN_ZOOM) => {
    if (!area.current || !drawing.current) return;
    const width = drawing.current.offsetWidth;
    if (width) setZoom(Math.min(1, Math.max(smallest, area.current.clientWidth / width)));
    // With the person at the top in the middle
    requestAnimationFrame(() =>
      area.current?.querySelector('[data-org-card="company"]')?.scrollIntoView({ block: "end", inline: "center" })
    );
  };

  const hasPeople = people.length > 0;
  useEffect(() => {
    if (hasPeople) fit(MIN_FIRST_ZOOM);
  }, [hasPeople]);

  useEffect(() => {
    if (!firstFound) return;
    area.current
      ?.querySelector(`[data-org-card="${firstFound}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }, [firstFound]);

  const edit = (to: { person?: TOrgPerson; managerId: string | null }) => {
    setEditing(to);
    setIsDialogOpen(true);
  };

  const share = async (isShared: boolean) => {
    await plivixService.shareOrgChart(workspaceSlug, isShared);
    void refresh();
  };

  const submitConfirm = async () => {
    if (!confirm) return;
    setIsSaving(true);
    try {
      if (confirm.kind === "share") await share(true);
      else await plivixService.deleteOrgPerson(workspaceSlug, confirm.person.id);
      setConfirm(undefined);
      void refresh();
    } catch (failure) {
      showFailure(failure);
    } finally {
      setIsSaving(false);
    }
  };

  // The page moves along when its background is dragged
  const startPan = (event: PointerEvent<HTMLDivElement>) => {
    const { target, currentTarget } = event;
    // The menu of a card is elsewhere in the page, but its events come here too
    const isBackground =
      target instanceof Element && currentTarget.contains(target) && !target.closest("[data-org-card], button");
    if (event.pointerType !== "mouse" || event.button !== 0 || !isBackground) return;
    pan.current = { x: event.clientX, y: event.clientY };
    currentTarget.setPointerCapture(event.pointerId);
  };
  const movePan = (event: PointerEvent<HTMLDivElement>) => {
    if (!pan.current) return;
    event.currentTarget.scrollBy(pan.current.x - event.clientX, pan.current.y - event.clientY);
    pan.current = { x: event.clientX, y: event.clientY };
  };

  return (
    <SectionPage
      icon={<HierarchyOutline className="size-4 text-tertiary" />}
      title="Org chart"
      actions={
        <>
          {hasPeople && (
            <label className="flex h-8 w-32 items-center gap-2 rounded-md border border-subtle bg-surface-1 px-2 focus-within:border-accent-strong md:w-56">
              <SearchOutline className="size-4 shrink-0 text-tertiary" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search people"
                placeholder="Jump to person"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full min-w-0 bg-transparent text-body-xs-regular text-primary outline-none placeholder:text-placeholder"
              />
            </label>
          )}
          {canEdit && chart && hasPeople && (
            <span className="hidden md:block">
              <Menu>
                <MenuTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="md"
                      stretch="auto"
                      icon={<Icon icon={chart.is_shared ? MembersOutline : LockOutline} />}
                      label={chart.is_shared ? "All members" : "Only admins"}
                    />
                  }
                />
                <MenuContent side="bottom" align="end">
                  {chart.is_shared ? (
                    <MenuItem
                      icon={<Icon icon={LockOutline} />}
                      label="Hide from members"
                      onClick={() => void share(false).catch(showFailure)}
                    />
                  ) : (
                    <MenuItem
                      icon={<Icon icon={MembersOutline} />}
                      label="Share with members"
                      onClick={() => setConfirm({ kind: "share" })}
                    />
                  )}
                </MenuContent>
              </Menu>
            </span>
          )}
          {canEdit && (
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              icon={<Icon icon={AddOutline} />}
              label="Person"
              onClick={() => edit({ managerId: null })}
            />
          )}
        </>
      }
    >
      <OrgPersonDialog
        workspaceSlug={workspaceSlug}
        person={editing?.person}
        managerId={editing?.managerId ?? null}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
      />
      <ConfirmDialog
        isOpen={!!confirm}
        handleClose={() => setConfirm(undefined)}
        handleSubmit={submitConfirm}
        isSubmitting={isSaving}
        title={confirm?.kind === "share" ? "Share org chart" : "Remove from org chart"}
        content={
          confirm?.kind === "share"
            ? "All members of the workspace will see the org chart."
            : `${confirm ? nameOf(confirm.person) : ""} will be removed from the org chart, and who reports to them moves up. Accounts and tasks stay.`
        }
        primaryButtonText={
          confirm?.kind === "share"
            ? { default: "Share", loading: "Sharing" }
            : { default: "Remove", loading: "Removing" }
        }
      />
      <div className="relative flex size-full flex-col">
        {!!error && !chart && <p className="p-5 text-body-xs-regular text-danger-primary">It could not be loaded.</p>}
        {chart && !hasPeople && (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 p-5 text-center">
            <EmptyArt art="team" className="mb-2" />
            <p className="text-body-sm-medium text-primary">
              {canEdit ? "Show who reports to whom" : "There is no org chart yet"}
            </p>
            <p className="text-body-xs-regular text-tertiary">
              {canEdit
                ? "Start with the person at the top. Members see it when you share it."
                : "An admin of the workspace makes it."}
            </p>
          </div>
        )}
        {hasPeople && (
          <div
            ref={area}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={() => (pan.current = null)}
            onPointerCancel={() => (pan.current = null)}
            className="vertical-scrollbar horizontal-scrollbar scrollbar-md min-h-0 flex-1 cursor-grab overflow-auto bg-[radial-gradient(var(--border-subtle)_1px,transparent_1px)] bg-size-[20px_20px] active:cursor-grabbing"
          >
            <div ref={drawing} className="mx-auto w-max px-12 pt-10 pb-24" style={{ zoom }}>
              <OrgChart
                workspaceSlug={workspaceSlug}
                nodes={treeOf(people)}
                nameOf={nameOf}
                closed={closed.filter((id) => !open.has(id))}
                onToggle={(id) =>
                  setClosed((ids) => (ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id]))
                }
                found={found}
                actions={
                  canEdit
                    ? {
                        onAddReport: (managerId) => edit({ managerId }),
                        onEdit: (person) => edit({ person, managerId: null }),
                        onRemove: (person) => setConfirm({ kind: "remove", person }),
                        onMove: (id, managerId) => void move(id, managerId),
                        canMove: (id, managerId) =>
                          people.find((person) => person.id === id)?.manager_id !== managerId &&
                          !(managerId && withEveryoneBelow(people, id).includes(managerId)),
                      }
                    : undefined
                }
              />
            </div>
          </div>
        )}
        {managers.length > 0 && (
          <button
            type="button"
            onClick={() => setClosed(closed.length ? [] : managers)}
            className="absolute right-4 bottom-4 z-2 h-8 rounded-md border border-subtle bg-surface-1 px-3 text-body-xs-medium text-secondary hover:text-primary"
          >
            {closed.length ? "Expand all" : "Collapse all"}
          </button>
        )}
        {hasPeople && (
          <div className="absolute bottom-4 left-4 z-2 flex items-center rounded-md border border-subtle bg-surface-1 p-0.5">
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={MinusOutline} />}
              aria-label="Zoom out"
              onClick={() => changeZoom(zoom - 0.1)}
            />
            <span className="w-11 text-center text-caption-md-medium text-secondary">{Math.round(zoom * 100)}%</span>
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={AddOutline} />}
              aria-label="Zoom in"
              onClick={() => changeZoom(zoom + 0.1)}
            />
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={FullScreenOutline} />}
              aria-label="Fit to screen"
              onClick={() => fit()}
            />
          </div>
        )}
      </div>
    </SectionPage>
  );
});
