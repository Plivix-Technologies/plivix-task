/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { observer } from "mobx-react";
import Link from "next/link";
import { DeleteOutline, EditOutline, MoreHorizontalOutline, UserPlusOutline } from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { cn, getFileURL } from "@plane/utils";
import { WorkspaceLogo } from "@/components/workspace/logo";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useMember } from "@/hooks/store/use-member";
import type { TOrgPerson } from "@/services/plivix.service";

export type TOrgActions = {
  onAddReport: (managerId: string) => void;
  onEdit: (person: TOrgPerson) => void;
  onRemove: (person: TOrgPerson) => void;
  /** Without a manager the person is right below the company */
  onMove: (id: string, managerId: string | null) => void;
  /** If the one can become the manager of the other */
  canMove: (id: string, managerId: string | null) => boolean;
};

const DRAG_TYPE = "ORG_PERSON";
const CARD =
  "group/card relative flex h-15 w-64 items-center gap-3 rounded-lg border border-subtle bg-surface-1 px-3 text-left";

/** Someone who is dropped on this card reports to it from then on */
const useCard = (id: string | null, actions?: TOrgActions) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isDragged, setIsDragged] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const latest = useRef(actions);
  latest.current = actions;
  const canEdit = !!actions;

  useEffect(() => {
    if (!ref.current || !canEdit) return;
    const target = dropTargetForElements({
      element: ref.current,
      canDrop: ({ source }) => source.data.type === DRAG_TYPE && !!latest.current?.canMove(String(source.data.id), id),
      onDragEnter: () => setIsOver(true),
      onDragLeave: () => setIsOver(false),
      onDrop: ({ source }) => {
        setIsOver(false);
        latest.current?.onMove(String(source.data.id), id);
      },
    });
    if (!id) return target;
    return combine(
      target,
      draggable({
        element: ref.current,
        getInitialData: () => ({ type: DRAG_TYPE, id }),
        onDragStart: () => setIsDragged(true),
        onDrop: () => setIsDragged(false),
      })
    );
  }, [canEdit, id]);
  return { ref, isDragged, isOver };
};

const initialsOf = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? (words.at(-1)?.[0] ?? "") : ""}`.toUpperCase();
};

function Face({ name, picture }: { name: string; picture?: string }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-layer-1 text-body-xs-medium text-secondary">
      {picture ? <img src={picture} alt="" draggable={false} className="size-full object-cover" /> : initialsOf(name)}
    </span>
  );
}

function Lines({ name, title }: { name: ReactNode; title?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-body-xs-semibold text-primary">{name}</span>
      {title && (
        <span title={title} className="block truncate text-caption-md-regular text-tertiary">
          {title}
        </span>
      )}
    </span>
  );
}

/** The top of the chart. Someone who is dropped here has no manager. */
export const CompanyCard = observer(function CompanyCard({ actions }: { actions?: TOrgActions }) {
  const { currentWorkspace } = useWorkspace();
  const { ref, isOver } = useCard(null, actions);
  return (
    <div ref={ref} data-org-card="company" className={cn(CARD, isOver && "border-accent-strong bg-accent-subtle")}>
      <WorkspaceLogo logo={currentWorkspace?.logo_url} name={currentWorkspace?.name} classNames="size-10" />
      <Lines name={currentWorkspace?.name} />
    </div>
  );
});

type Props = {
  workspaceSlug: string;
  person: TOrgPerson;
  name: string;
  isFound: boolean;
  /** Empty for who can only look */
  actions?: TOrgActions;
};

/** One person in the org chart. An admin drags it onto another card to change the manager. */
export const OrgCard = observer(function OrgCard({ workspaceSlug, person, name, isFound, actions }: Props) {
  const { getUserDetails } = useMember();
  const user = person.user_id ? getUserDetails(person.user_id) : undefined;
  const { ref, isDragged, isOver } = useCard(person.id, actions);

  return (
    <div
      ref={ref}
      data-org-card={person.id}
      className={cn(
        CARD,
        actions && "cursor-grab hover:border-strong",
        isDragged && "opacity-40",
        isFound && "border-accent-strong",
        isOver && "border-accent-strong bg-accent-subtle"
      )}
    >
      <Face name={name} picture={getFileURL(user?.avatar_url ?? "")} />
      <Lines
        title={person.title}
        name={
          user ? (
            <Link
              href={`/${workspaceSlug}/profile/${user.id}/assigned`}
              draggable={false}
              title={name}
              className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent-strong"
            >
              {name}
            </Link>
          ) : (
            name
          )
        }
      />
      {actions && (
        <span className="absolute top-1 right-1 rounded-md bg-surface-1 focus-within:opacity-100 md:opacity-0 md:group-hover/card:opacity-100 md:has-[[aria-expanded=true]]:opacity-100">
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  size="xs"
                  icon={<Icon icon={MoreHorizontalOutline} />}
                  aria-label={`Options for ${name}`}
                />
              }
            />
            <MenuContent side="bottom" align="end">
              <MenuItem
                icon={<Icon icon={UserPlusOutline} />}
                label="Add report"
                onClick={() => actions.onAddReport(person.id)}
              />
              <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={() => actions.onEdit(person)} />
              <MenuItem icon={<Icon icon={DeleteOutline} />} label="Remove" onClick={() => actions.onRemove(person)} />
            </MenuContent>
          </Menu>
        </span>
      )}
    </div>
  );
});
