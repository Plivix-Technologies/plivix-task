/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { Switch } from "@makeplane/propel/components/switch";
import { plivixService } from "@/services/plivix.service";
import type { TPushPreferences } from "@/services/plivix.service";
import { showFailure } from "./form-dialog";
import { PushSwitch } from "./push-switch";

const KINDS: { key: keyof TPushPreferences; label: string; about: string }[] = [
  { key: "assigned", label: "Assigned to me", about: "Someone gives you a task" },
  { key: "mentions", label: "Mentions", about: "Someone writes @ and your name" },
  { key: "comments", label: "Comments", about: "On tasks that you made, have or follow" },
  { key: "due_today", label: "Due today", about: "Once, at 9 in the morning" },
  { key: "chat", label: "Messages to me", about: "Direct messages, mentions and replies in the chat" },
  { key: "channels", label: "Channels", about: "Every message in your channels. You can also mute a single channel." },
  { key: "calls", label: "Calls and meetings", about: "Someone calls you, knocks or invites you" },
  { key: "changes", label: "Other changes", about: "A new status, date or priority" },
  { key: "show_text", label: "Show what was written", about: "Chat messages show their text, also on a locked screen" },
];

/** Whether this device shows notifications, and what about. The kinds count for all devices of the person. */
export function PushSettings() {
  const { data, mutate } = useSWR("PLIVIX_PUSH_PREFERENCES", plivixService.pushPreferences);

  const change = async (key: keyof TPushPreferences, isOn: boolean) => {
    if (!data) return;
    try {
      await mutate(plivixService.savePushPreferences({ [key]: isOn }), {
        optimisticData: { ...data, [key]: isOn },
        rollbackOnError: true,
        revalidate: false,
      });
    } catch (error) {
      showFailure(error);
    }
  };

  return (
    <div className="flex flex-col">
      <PushSwitch className="flex items-center gap-4 border-b border-subtle pb-4" />
      <ul className="flex flex-col pt-2">
        {KINDS.map(({ key, label, about }) => (
          <li key={key} className="flex min-h-11 items-center gap-4 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="text-body-sm-medium text-primary">{label}</p>
              <p className="text-caption-md-regular text-tertiary">{about}</p>
            </div>
            <Switch
              size="sm"
              checked={data?.[key] ?? false}
              disabled={!data}
              onCheckedChange={(isOn) => void change(key, isOn)}
              aria-label={label}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PushSettingsDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>Notifications</DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <div className="vertical-scrollbar -mx-1 scrollbar-sm max-h-[65dvh] overflow-y-auto px-1 pb-4">
              <PushSettings />
            </div>
          </DialogBody>
        </DialogMain>
      </DialogContent>
    </Dialog>
  );
}
