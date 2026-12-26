/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { isNil } from "lodash-es";
import { observer } from "mobx-react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { AddOutline, DeleteOutline, EditOutline, MoreHorizontalOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { setToast } from "@plane/blocks/toast";
import { useUserPermissions } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import type { TField, TTaskRef } from "@/services/plivix.service";
import { useRefreshSpaceExtras, useSetFieldValue, useSpaceExtras, useTaskExtras } from "../use-extras";
import { useHidesEmpty } from "../task/hides-empty";
import { FieldDialog } from "./field-dialog";
import { FIELD_TYPES, FieldValue } from "./field-value";

/** The fields that a space adds to its tasks, in the task window */
export const TaskFields = observer(function TaskFields({ task, disabled }: { task: TTaskRef; disabled: boolean }) {
  const { workspaceSlug, projectId, issueId } = task;
  const { data: space } = useSpaceExtras(workspaceSlug, projectId);
  const { extras } = useTaskExtras(task);
  const { allowPermissions } = useUserPermissions();
  const setFieldValue = useSetFieldValue(workspaceSlug, projectId);
  const refresh = useRefreshSpaceExtras();
  const [dialog, setDialog] = useState<{ field?: TField } | null>(null);
  const [toDelete, setToDelete] = useState<TField | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { hidesEmpty } = useHidesEmpty();
  const getValue = (field: TField) => space?.values[issueId]?.[field.id] ?? extras?.values[field.id];
  const isEmpty = (field: TField) => {
    const value = getValue(field);
    return isNil(value) || value === "" || value === false || (Array.isArray(value) && !value.length);
  };
  const fields = (space?.fields ?? []).filter((field) => !hidesEmpty || !isEmpty(field));
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.PROJECT, workspaceSlug, projectId);
  if (!space || (disabled && !fields.length)) return null;

  const remove = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await plivixService.deleteField(workspaceSlug, projectId, toDelete.id);
      setToDelete(null);
      refresh(projectId);
    } catch {
      setToast({ type: "error", title: "Field not deleted", message: "Please try again in a moment." });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section aria-label="Custom fields" className="flex flex-col gap-2">
      <FieldDialog
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        field={dialog?.field}
        isOpen={!!dialog}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        isOpen={!!toDelete}
        handleClose={() => setToDelete(null)}
        handleSubmit={remove}
        isSubmitting={isDeleting}
        title="Delete field"
        content={`${toDelete?.name ?? "This field"} and what every task of this space has in it will be deleted.`}
      />
      {fields.length > 0 && (
        <>
          <h3 className="text-body-sm-semibold text-primary">Custom fields</h3>
          <div className="divide-y divide-subtle rounded-lg border border-subtle">
            {fields.map((field) => {
              const FieldIcon = FIELD_TYPES.find(({ type }) => type === field.type)?.Icon;
              return (
                <div key={field.id} className="group/field flex min-h-9 items-center">
                  <span className="flex w-40 shrink-0 items-center gap-2 px-3 text-body-xs-regular text-tertiary">
                    {FieldIcon && <FieldIcon className="size-4 shrink-0" />}
                    <span className="truncate">{field.name}</span>
                  </span>
                  <div className="flex min-w-0 flex-1 items-center border-l border-subtle px-1 py-1">
                    <FieldValue
                      field={field}
                      value={getValue(field)}
                      onChange={(value) => void setFieldValue(issueId, field.id, value)}
                      disabled={disabled}
                    />
                  </div>
                  {!disabled && (
                    <Menu>
                      <MenuTrigger
                        render={
                          <IconButton
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={MoreHorizontalOutline} />}
                            aria-label={`Actions for ${field.name}`}
                          />
                        }
                      />
                      <MenuContent side="bottom" align="end">
                        <MenuItem
                          icon={<Icon icon={EditOutline} />}
                          label="Edit field"
                          onClick={() => setDialog({ field })}
                        />
                        {isAdmin && (
                          <MenuItem
                            variant="danger"
                            icon={<Icon icon={DeleteOutline} />}
                            label="Delete field"
                            onClick={() => setToDelete(field)}
                          />
                        )}
                      </MenuContent>
                    </Menu>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      {!disabled && (
        <button
          type="button"
          onClick={() => setDialog({})}
          className="flex items-center gap-1.5 self-start rounded-md py-1 pr-2 text-body-xs-medium text-tertiary hover:text-primary"
        >
          <AddOutline className="size-4" />
          Add field
        </button>
      )}
    </section>
  );
});
