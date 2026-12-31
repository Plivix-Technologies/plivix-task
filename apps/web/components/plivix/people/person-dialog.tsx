/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import { mutate } from "swr";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { setToast } from "@plane/blocks/toast";
import { USER_PROFILE_PROJECT_SEGREGATION } from "@plane/constants";
import { getFileURL, validateDisplayName, validateOptionalPersonName } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import type { TPersonData } from "@/services/plivix.service";
import { FormDialog } from "../form-dialog";
import { TEXT_FIELD } from "../people-field";
import type { TPictureCropperHandle } from "../picture/picture-cropper";
import { PictureField } from "../picture/picture-field";

type TField = "first_name" | "last_name" | "display_name" | "job_title";

const FIELDS: { key: TField; label: string; hint?: string; max: number; isHalf?: boolean }[] = [
  { key: "first_name", label: "First name", max: 50, isHalf: true },
  { key: "last_name", label: "Last name", max: 50, isHalf: true },
  { key: "display_name", label: "Display name", hint: "Shown in chat, tasks and everywhere else", max: 50 },
  { key: "job_title", label: "Job title", max: 80 },
];

const problemOf = (key: TField, value: string) => {
  if (key === "job_title") return undefined;
  if (key === "display_name" && !value.trim()) return "Write a name.";
  const result = key === "display_name" ? validateDisplayName(value) : validateOptionalPersonName(value);
  return typeof result === "string" ? result : undefined;
};

type Props = { workspaceSlug: string; userId: string; onClose: () => void };

/** An admin corrects what is shown of a person. The email and the password stay the person's own. */
export const PersonDialog = observer(function PersonDialog({ workspaceSlug, userId, onClose }: Props) {
  const { getUserDetails, workspace } = useMember();
  const { data: me, fetchCurrentUser } = useUser();
  const user = getUserDetails(userId);
  // What was there when the window opened: only what differs from it is saved
  const [saved] = useState<Record<TField, string>>(() => ({
    first_name: user?.first_name ?? "",
    last_name: user?.last_name ?? "",
    display_name: user?.display_name ?? "",
    job_title: workspace.memberMap?.[userId]?.company_role ?? "",
  }));
  const [values, setValues] = useState(saved);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isPictureRemoved, setIsPictureRemoved] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const cropper = useRef<TPictureCropperHandle>(null);
  if (!user) return null;

  const changed = FIELDS.filter(({ key }) => values[key].trim() !== saved[key]);
  const problems = Object.fromEntries(changed.map(({ key }) => [key, problemOf(key, values[key])]));
  const hasChanges = changed.length > 0 || !!file || isPictureRemoved;
  const picture = isPictureRemoved ? "" : user.avatar_url;

  const save = async () => {
    const data: TPersonData = Object.fromEntries(changed.map(({ key }) => [key, values[key].trim()]));
    if (file && cropper.current) {
      data.avatar_asset = await plivixService.uploadPersonPicture(workspaceSlug, userId, await cropper.current.crop());
    } else if (isPictureRemoved) data.avatar_asset = null;
    await plivixService.savePerson(workspaceSlug, userId, data);
    setToast({ type: "success", title: "Details saved", message: "Everyone sees them in a few seconds." });
    // It is saved: a refresh that fails must not look like a failure to save
    await Promise.allSettled([
      workspace.fetchWorkspaceMembers(workspaceSlug),
      mutate(USER_PROFILE_PROJECT_SEGREGATION(workspaceSlug, userId)),
      userId === me?.id ? fetchCurrentUser() : undefined,
    ]);
  };

  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title="Edit details"
      submitLabel="Save"
      canSubmit={hasChanges && !Object.values(problems).some(Boolean)}
      onSubmit={save}
    >
      {isChoosing ? (
        <div className="flex flex-col items-center gap-2">
          <PictureField file={file} onFile={setFile} value={null} shape="circle" disabled={false} cropper={cropper} />
          <Button
            type="button"
            variant="ghost"
            size="md"
            stretch="auto"
            label={picture ? "Keep the current picture" : "No picture"}
            onClick={() => {
              setFile(null);
              setIsChoosing(false);
            }}
          />
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <Avatar size="2xl" alt="" fallback={user.display_name[0]?.toUpperCase()} src={getFileURL(picture)} />
          <div className="flex min-w-0 flex-col gap-2">
            {user.email && <p className="truncate text-body-xs-regular text-secondary">{user.email}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                stretch="auto"
                label={picture ? "Change picture" : "Add picture"}
                onClick={() => {
                  setIsPictureRemoved(false);
                  setIsChoosing(true);
                }}
              />
              {picture && (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  stretch="auto"
                  label="Remove"
                  onClick={() => setIsPictureRemoved(true)}
                />
              )}
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        {FIELDS.map(({ key, label, hint, max, isHalf }) => (
          <label
            key={key}
            className={`flex flex-col gap-1.5 text-body-xs-medium text-secondary ${isHalf ? "" : "col-span-2"}`}
          >
            {label}
            <input
              value={values[key]}
              maxLength={max}
              autoComplete="off"
              aria-invalid={!!problems[key]}
              onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              className={TEXT_FIELD}
            />
            {problems[key] ? (
              <span role="alert" className="text-caption-md-regular text-danger-primary">
                {problems[key]}
              </span>
            ) : (
              hint && <span className="text-caption-md-regular text-tertiary">{hint}</span>
            )}
          </label>
        ))}
      </div>
    </FormDialog>
  );
});
