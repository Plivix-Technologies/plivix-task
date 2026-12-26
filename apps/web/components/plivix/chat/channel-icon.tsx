/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { Avatar } from "@makeplane/propel/components/avatar";
import { ChatOutline, HashOutline, LockOutline } from "@makeplane/propel/icons";
import { getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import type { TChannel } from "@/services/chat.service";

const ICON = "size-4 shrink-0 text-tertiary";
export const ChannelIcon = ({ channel, className = ICON }: { channel: TChannel; className?: string }) =>
  channel.is_direct ? (
    <ChatOutline className={className} />
  ) : channel.is_private ? (
    <LockOutline className={className} />
  ) : (
    <HashOutline className={className} />
  );

export const OnlineDot = () => (
  <span
    role="img"
    aria-label="Online"
    className="border-surface-1 absolute -right-0.5 -bottom-0.5 size-2 rounded-full border bg-success-primary"
  />
);

/** The picture of the other person in a conversation, with a green dot while they are here. Else a sign. */
export const ChannelPicture = observer(function ChannelPicture(props: { channel: TChannel; onlineIds: string[] }) {
  const { channel, onlineIds } = props;
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  const others = channel.member_ids.filter((id) => id !== me?.id);
  if (!channel.is_direct || others.length > 1) return <ChannelIcon channel={channel} className="size-4" />;
  const id = others[0] ?? me?.id ?? "";
  const person = getUserDetails(id);
  return (
    <span className="relative flex">
      <Avatar
        size="xs"
        alt=""
        fallback={person?.display_name[0]?.toUpperCase()}
        src={getFileURL(person?.avatar_url ?? "")}
      />
      {onlineIds.includes(id) && <OnlineDot />}
    </span>
  );
});
