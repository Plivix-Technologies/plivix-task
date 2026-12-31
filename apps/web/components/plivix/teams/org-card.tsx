/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { observer } from "mobx-react";
import Link from "next/link";
import {
  AddOutline,
  ChevronDownOutline,
  DeleteOutline,
  EditOutline,
  MoreHorizontalOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { cn, getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import type { TOrgPerson } from "@/services/plivix.service";

export type TOrgActions = {
  onAddReport: (managerId: string) => void;
  onEdit: (person: TOrgPerson) => void;
  onRemove: (person: TOrgPerson) => void;
  onMove: (id: string, managerId: string) => void;
  /** If the one can become the manager of the other */
  canMove: (id: string, managerId: string) => boolean;
};

type Props = {
  workspaceSlug: string;
  person: TOrgPerson;
  name: string;
  color: string;
  reports: number;
  isOpen: boolean;
  isFound: boolean;
  onToggle: () => void;
  /** Empty for who can only look */
  actions?: TOrgActions;
};

const DRAG_TYPE = "ORG_PERSON";

/** One person in the org chart. An admin drags it onto another card to change the manager. */
export const OrgCard = observer(function OrgCard(props: Props) {
  const { workspaceSlug, person, name, color, reports, isOpen, isFound, onToggle, actions } = props;
  const { getUserDetails } = useMember();
  const user = person.user_id ? getUserDetails(person.user_id) : undefined;
  const ref = useRef<HTMLDivElement | null>(null);
  const [isDragged, setIsDragged] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const latest = useRef(actions);
  latest.current = actions;
  const canEdit = !!actions;

  useEffect(() => {
    if (!ref.current || !canEdit) return;
    return combine(
      draggable({
        element: ref.current,
        getInitialData: () => ({ type: DRAG_TYPE, id: person.id }),
        onDragStart: () => setIsDragged(true),
        onDrop: () => setIsDragged(false),
      }),
      dropTargetForElements({
        element: ref.current,
        canDrop: ({ source }) =>
          source.data.type === DRAG_TYPE && !!latest.current?.canMove(String(source.data.id), person.id),
        onDragEnter: () => setIsOver(true),
        onDragLeave: () => setIsOver(false),
        onDrop: ({ source }) => {
          setIsOver(false);
          latest.current?.onMove(String(source.data.id), person.id);
        },
      })
    );
  }, [canEdit, person.id]);

  return (
    <div
      ref={ref}
      data-org-card={person.id}
      className={cn(
        "group/card relative w-44 rounded-xl border border-subtle bg-surface-1 shadow-raised-100",
        actions && "cursor-grab hover:border-strong",
        isDragged && "opacity-40",
        (isOver || isFound) && "ring-2 ring-accent-strong"
      )}
    >
      <span
        aria-hidden="true"
        className="absolute -inset-x-px -top-px h-1.5 rounded-t-xl"
        style={{ backgroundColor: color }}
      />
      <div className="flex flex-col items-center px-3 pt-5 pb-4 text-center">
        <Avatar size="3xl" alt="" fallback={name[0]?.toUpperCase()} src={getFileURL(user?.avatar_url ?? "")} />
        {user ? (
          <Link
            href={`/${workspaceSlug}/profile/${user.id}/assigned`}
            draggable={false}
            className="mt-2 max-w-full truncate rounded-sm text-body-sm-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent-strong"
          >
            {name}
          </Link>
        ) : (
          <p className="mt-2 max-w-full truncate text-body-sm-semibold text-primary">{name}</p>
        )}
        <p className="line-clamp-2 min-h-9 text-caption-md-regular text-tertiary">{person.title}</p>
      </div>
      {actions && (
        <span className="absolute top-2.5 right-1.5">
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={MoreHorizontalOutline} />}
                  aria-label={`Options for ${name}`}
                />
              }
            />
            <MenuContent side="bottom" align="end">
              <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={() => actions.onEdit(person)} />
              <MenuItem
                icon={<Icon icon={UserPlusOutline} />}
                label="Add report"
                onClick={() => actions.onAddReport(person.id)}
              />
              <MenuItem icon={<Icon icon={DeleteOutline} />} label="Remove" onClick={() => actions.onRemove(person)} />
            </MenuContent>
          </Menu>
        </span>
      )}
      <span className="absolute inset-x-0 -bottom-3 z-1 flex justify-center">
        {reports > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${isOpen ? "Hide" : "Show"} who reports to ${name}`}
            onClick={onToggle}
            className="flex h-6 items-center gap-0.5 rounded-full border border-strong bg-surface-1 pr-1.5 pl-2 text-caption-md-medium text-secondary hover:bg-layer-1"
          >
            {reports}
            <ChevronDownOutline className={cn("size-3.5 transition-transform", isOpen && "rotate-180")} />
          </button>
        )}
        {actions && (
          <button
            type="button"
            aria-label={`Add someone who reports to ${name}`}
            onClick={() => actions.onAddReport(person.id)}
            className={cn(
              "grid size-6 place-items-center rounded-full bg-accent-primary text-on-color hover:bg-accent-primary-hover focus-visible:opacity-100 md:opacity-0 md:group-hover/card:opacity-100",
              reports > 0 && "absolute left-1/2 ml-6"
            )}
          >
            <AddOutline className="size-3.5" />
          </button>
        )}
      </span>
    </div>
  );
});
