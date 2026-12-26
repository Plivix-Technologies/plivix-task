/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { API_BASE_URL } from "@plane/constants";
import { generateFileUploadPayload, getFileMetaDataForUpload } from "@plane/services";
import { APIService } from "@/services/api.service";
import { FileUploadService } from "@/services/file-upload.service";

/** A channel with a name, or a conversation between a few people (`is_direct`) */
export type TChannel = {
  id: string;
  name: string;
  topic: string;
  is_private: boolean;
  is_direct: boolean;
  created_by: string | null;
  last_message_at: string | null;
  member_ids: string[];
  is_member: boolean;
  is_muted: boolean;
  last_read_at: string | null;
  unread: number;
  unread_mentions: number;
};
export type TChannelData = Partial<Pick<TChannel, "name" | "topic" | "is_private" | "member_ids">>;

export type TChatFile = { id: string; name: string; type: string; size: number };
/** A file with the message that it was sent in */
export type TSentFile = TChatFile & {
  created_by: string | null;
  created_at: string;
  message_id: string;
  parent_id: string | null;
};

export type TMessage = {
  id: string;
  channel_id: string;
  parent_id: string | null;
  html: string;
  created_by: string | null;
  created_at: string;
  edited_at: string | null;
  is_deleted: boolean;
  reply_count: number;
  last_reply_at: string | null;
  reactions: { emoji: string; user_ids: string[] }[];
  /** The first few people who replied */
  replier_ids: string[];
  /** A reply that also shows in the channel, with the start of what it answers */
  is_shared: boolean;
  thread_text: string;
  is_saved: boolean;
  pinned_at: string | null;
  pinned_by: string | null;
  files: TChatFile[];
};
/** The first message of a thread that the person takes part in */
export type TThread = TMessage & { is_unread: boolean };
export type TNewMessage = { html: string; file_ids?: string[]; parent_id?: string; is_shared?: boolean };
/** The newest message first. `before` is where the older ones start. */
export type TMessagePage = { messages: TMessage[]; before: string | null; parent: TMessage | null };

class ChatService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  private async send<T>(request: Promise<{ data: T }>): Promise<T> {
    try {
      return (await request).data;
    } catch (error) {
      throw (error as { response?: { data?: unknown } })?.response?.data ?? error;
    }
  }

  private url = (slug: string, channelId?: string) =>
    `/api/workspaces/${slug}/chat/channels/${channelId ? `${channelId}/` : ""}`;

  channels = (slug: string) => this.send<TChannel[]>(this.get(this.url(slug)));

  createChannel = (slug: string, data: TChannelData) => this.send<TChannel>(this.post(this.url(slug), data));

  updateChannel = (slug: string, id: string, data: TChannelData) =>
    this.send<TChannel>(this.patch(this.url(slug, id), data));

  deleteChannel = (slug: string, id: string) => this.send<void>(this.delete(this.url(slug, id)));

  openDirect = (slug: string, memberIds: string[]) =>
    this.send<TChannel>(this.post(`/api/workspaces/${slug}/chat/direct/`, { member_ids: memberIds }));

  join = (slug: string, id: string) => this.send<TChannel>(this.post(`${this.url(slug, id)}members/`));

  addPeople = (slug: string, id: string, memberIds: string[]) =>
    this.send<TChannel>(this.post(`${this.url(slug, id)}members/`, { member_ids: memberIds }));

  mute = (slug: string, id: string, isMuted: boolean) =>
    this.send<TChannel>(this.patch(`${this.url(slug, id)}members/`, { is_muted: isMuted }));

  leave = (slug: string, id: string) => this.send<void>(this.delete(`${this.url(slug, id)}members/`));

  markRead = (slug: string, id: string, readAt: string) =>
    this.send<void>(this.post(`${this.url(slug, id)}read/`, { read_at: readAt }));

  /** The channel is unread again from this message on */
  markUnread = (slug: string, message: TMessage) =>
    this.send<void>(this.post(`${this.url(slug, message.channel_id)}read/`, { unread_from: message.id }));

  messages = (slug: string, id: string, params: { thread?: string; before?: string; pinned?: 1 }) =>
    this.send<TMessagePage>(this.get(`${this.url(slug, id)}messages/`, { params }));

  createMessage = (slug: string, id: string, data: TNewMessage) =>
    this.send<TMessage>(this.post(`${this.url(slug, id)}messages/`, data));

  updateMessage = (slug: string, message: TMessage, html: string) =>
    this.send<TMessage>(this.patch(`${this.url(slug, message.channel_id)}messages/${message.id}/`, { html }));

  deleteMessage = (slug: string, message: TMessage) =>
    this.send<void>(this.delete(`${this.url(slug, message.channel_id)}messages/${message.id}/`));

  private act = <T>(slug: string, message: Pick<TMessage, "id" | "channel_id">, action: string, data = {}) =>
    this.send<T>(this.post(`${this.url(slug, message.channel_id)}messages/${message.id}/${action}/`, data));

  react = (slug: string, message: TMessage, emoji: string) => this.act<TMessage>(slug, message, "reactions", { emoji });

  /** Pins the message, or takes the pin away */
  pin = (slug: string, message: TMessage) => this.act<TMessage>(slug, message, "pin");

  /** Keeps the message for later, or takes it off the list */
  save = (slug: string, message: TMessage) => this.act<TMessage>(slug, message, "save");

  readThread = (slug: string, thread: Pick<TMessage, "id" | "channel_id">) => this.act<void>(slug, thread, "read");

  private find = <T>(slug: string, what: string, params = {}) =>
    this.send<T>(this.get(`/api/workspaces/${slug}/chat/${what}/`, { params }));

  threads = (slug: string) => this.find<TThread[]>(slug, "threads");

  saved = (slug: string) => this.find<TMessage[]>(slug, "saved");

  search = (slug: string, q: string, channel?: string) => this.find<TMessage[]>(slug, "search", { q, channel });

  files = (slug: string, id: string) => this.send<TSentFile[]>(this.get(`${this.url(slug, id)}files/`));

  fileUrl = (slug: string, channelId: string, fileId: string) =>
    `${API_BASE_URL}${this.url(slug, channelId)}files/${fileId}/`;

  /** `type` is for a recording: from its first bytes, sound can't be told from a video */
  upload = async (slug: string, id: string, file: File, onProgress: (part: number) => void, type?: string) => {
    const about = { ...(await getFileMetaDataForUpload(file)), ...(type && { type }) };
    const { upload_data, ...row } = await this.send<
      TChatFile & { upload_data: Parameters<typeof generateFileUploadPayload>[0]["upload_data"] }
    >(this.post(`${this.url(slug, id)}files/`, about));
    const payload = generateFileUploadPayload({ asset_id: row.id, asset_url: "", upload_data }, file);
    await new FileUploadService().uploadFile(upload_data.url, payload, ({ progress }) => onProgress(progress ?? 0));
    return row as TChatFile;
  };
}

export const chatService = new ChatService();
