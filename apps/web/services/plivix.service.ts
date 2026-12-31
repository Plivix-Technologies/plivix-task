/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { API_BASE_URL } from "@plane/constants";
import { generateFileUploadPayload, getFileMetaDataForUpload } from "@plane/services";
import type { TFileSignedURLResponse, TLogoProps } from "@plane/types";
import { APIService } from "@/services/api.service";
import { FileUploadService } from "@/services/file-upload.service";

/** A folder groups lists (Plane's modules) inside a space (Plane's project). */
export type TFolder = { id: string; name: string; sort_order: number; project_id: string };

export type THierarchyList = {
  id: string;
  name: string;
  project_id: string;
  folder_id: string | null;
  sort_order: number;
  logo_props: TLogoProps;
  total_issues: number;
};

export type THierarchy = { folders: TFolder[]; lists: THierarchyList[] };

export type TTeam = { id: string; name: string; color: string; member_ids: string[] };

/** A card in the org chart. Who has no account yet has a name instead of a `user_id`. */
export type TOrgPerson = {
  id: string;
  user_id: string | null;
  name: string;
  title: string;
  manager_id: string | null;
};
/** Without `is_shared` only admins get the people */
export type TOrgChart = { is_shared: boolean; people: TOrgPerson[] };

/** What a browser gives us to reach it when it is closed */
/** What the devices of a person tell them about */
export type TPushPreferences = Record<
  "assigned" | "mentions" | "comments" | "due_today" | "chat" | "channels" | "calls" | "changes" | "show_text",
  boolean
>;

/** A short mark for each part of a workspace. Another mark means that something in that part changed. */
export type TLive = Record<"people" | "docs" | "goals" | "whiteboards" | "inbox" | "chat", string> & {
  /** By the id of the space */
  tasks: Record<string, string>;
  setup: Record<string, string>;
  unread: number;
  unread_mentions: number;
  /** When the last item came into the inbox */
  newest: string | null;
  /** What Plivix Monitor asks of the person, until they close it */
  notice: TNotice | null;
  /** The last reaction to a message of the person, for a few minutes */
  reaction: (Omit<TNotice, "id"> & { id: number; tag: string }) | null;
};

export type TNotice = { id: string; title: string; body: string; url: string };

/** One line about a task that something happened to, and the items of the inbox that say so */
export type TNews = { title: string; body: string; url: string; tag: string; ids: string[] };

/** What an admin can change about a person. Only the job title belongs to this workspace alone. */
export type TPersonData = Partial<
  Record<"first_name" | "last_name" | "display_name" | "job_title", string> & { avatar_asset: string | null }
>;

export type TPushDevice = { endpoint: string; p256dh: string; auth: string };

export type TChecklistItem = {
  id: string;
  name: string;
  is_done: boolean;
  assignee_id: string | null;
  sort_order: number;
};
export type TChecklist = { id: string; name: string; sort_order: number; items: TChecklistItem[] };

/** How a task comes back when it is done. `new_task` makes the next task instead of opening this one again. */
export type TRepeat = { unit: "day" | "weekday" | "week" | "month" | "year"; every: number; new_task: boolean };

export type TFieldType = "text" | "number" | "date" | "dropdown" | "checkbox" | "url";
export type TFieldOption = { id: string; name: string; color: string };
/** A field that a space adds to its tasks */
export type TField = { id: string; name: string; type: TFieldType; options: TFieldOption[]; sort_order: number };
export type TFieldValue = string | number | boolean | null;

export type TTaskExtras = {
  checklists: TChecklist[];
  repeat: TRepeat | null;
  values: Record<string, TFieldValue>;
};

/** The same for all tasks of a space: values by task and field, and done and total checklist items by task */
export type TSpaceExtras = {
  fields: TField[];
  values: Record<string, Record<string, TFieldValue>>;
  checklists: Record<string, [done: number, total: number]>;
  repeating: string[];
  /** If the server changes tasks by itself after someone changed them */
  is_automated: boolean;
};

export type TAutomationTrigger =
  | "created"
  | "status"
  | "priority"
  | "assignee_added"
  | "assignee_removed"
  | "tag_added"
  | "tag_removed"
  | "list_added"
  | "start_date"
  | "due_date"
  | "due_date_arrives"
  | "comment";
export type TAutomationCondition = {
  type: "status" | "priority" | "assignee" | "tag" | "list";
  values: string[];
  is_not: boolean;
};
export type TAutomationActionType =
  | "status"
  | "priority"
  | "add_assignees"
  | "remove_assignees"
  | "add_tags"
  | "remove_tags"
  | "add_to_list"
  | "start_date"
  | "due_date"
  | "comment";
/** The value is one id, some ids, a text, or for a date the days after today (null empties it). */
export type TAutomationAction = { type: TAutomationActionType; value: string | string[] | number | null };
/** When something happens to a task of a space, and the task fits, change it */
export type TAutomation = {
  id: string;
  name: string;
  is_active: boolean;
  trigger: TAutomationTrigger;
  trigger_from: string[];
  trigger_to: string[];
  conditions: TAutomationCondition[];
  actions: TAutomationAction[];
  run_count: number;
  last_run_at: string | null;
  created_by: string | null;
};
export type TAutomationData = Omit<TAutomation, "id" | "run_count" | "last_run_at" | "created_by">;

export type TTaskRef = { workspaceSlug: string; projectId: string; issueId: string };

const spaceUrl = (slug: string, projectId: string) => `/api/workspaces/${slug}/projects/${projectId}`;
const taskUrl = (task: TTaskRef) => `${spaceUrl(task.workspaceSlug, task.projectId)}/issues/${task.issueId}`;

class PlivixService extends APIService {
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

  hierarchy = (slug: string) => this.send<THierarchy>(this.get(`/api/workspaces/${slug}/hierarchy/`));

  createFolder = (slug: string, projectId: string, name: string) =>
    this.send<TFolder>(this.post(`/api/workspaces/${slug}/projects/${projectId}/folders/`, { name }));

  updateFolder = (slug: string, folder: TFolder, data: Partial<TFolder>) =>
    this.send<TFolder>(this.patch(`/api/workspaces/${slug}/projects/${folder.project_id}/folders/${folder.id}/`, data));

  deleteFolder = (slug: string, folder: TFolder) =>
    this.send<void>(this.delete(`/api/workspaces/${slug}/projects/${folder.project_id}/folders/${folder.id}/`));

  moveList = (slug: string, projectId: string, listId: string, folderId: string | null) =>
    this.send<void>(
      this.put(`/api/workspaces/${slug}/projects/${projectId}/modules/${listId}/folder/`, { folder_id: folderId })
    );

  teams = (slug: string) => this.send<TTeam[]>(this.get(`/api/workspaces/${slug}/teams/`));

  createTeam = (slug: string, data: Omit<TTeam, "id">) =>
    this.send<TTeam>(this.post(`/api/workspaces/${slug}/teams/`, data));

  updateTeam = (slug: string, id: string, data: Partial<TTeam>) =>
    this.send<TTeam>(this.patch(`/api/workspaces/${slug}/teams/${id}/`, data));

  deleteTeam = (slug: string, id: string) => this.send<void>(this.delete(`/api/workspaces/${slug}/teams/${id}/`));

  orgChart = (slug: string) => this.send<TOrgChart>(this.get(`/api/workspaces/${slug}/org-chart/`));

  shareOrgChart = (slug: string, isShared: boolean) =>
    this.send<Pick<TOrgChart, "is_shared">>(this.patch(`/api/workspaces/${slug}/org-chart/`, { is_shared: isShared }));

  createOrgPerson = (slug: string, data: Omit<TOrgPerson, "id">) =>
    this.send<TOrgPerson>(this.post(`/api/workspaces/${slug}/org-chart/people/`, data));

  updateOrgPerson = (slug: string, id: string, data: Partial<TOrgPerson>) =>
    this.send<TOrgPerson>(this.patch(`/api/workspaces/${slug}/org-chart/people/${id}/`, data));

  deleteOrgPerson = (slug: string, id: string) =>
    this.send<void>(this.delete(`/api/workspaces/${slug}/org-chart/people/${id}/`));

  spaceExtras = (slug: string, projectId: string) =>
    this.send<TSpaceExtras>(this.get(`${spaceUrl(slug, projectId)}/extras/`));

  taskExtras = (task: TTaskRef) => this.send<TTaskExtras>(this.get(`${taskUrl(task)}/extras/`));

  createChecklist = (task: TTaskRef, name: string) =>
    this.send<TChecklist>(this.post(`${taskUrl(task)}/checklists/`, { name }));

  updateChecklist = (task: TTaskRef, id: string, data: Partial<TChecklist>) =>
    this.send<TChecklist>(this.patch(`${taskUrl(task)}/checklists/${id}/`, data));

  deleteChecklist = (task: TTaskRef, id: string) => this.send<void>(this.delete(`${taskUrl(task)}/checklists/${id}/`));

  createChecklistItem = (task: TTaskRef, checklistId: string, name: string) =>
    this.send<TChecklistItem>(this.post(`${taskUrl(task)}/checklists/${checklistId}/items/`, { name }));

  updateChecklistItem = (task: TTaskRef, checklistId: string, id: string, data: Partial<TChecklistItem>) =>
    this.send<TChecklistItem>(this.patch(`${taskUrl(task)}/checklists/${checklistId}/items/${id}/`, data));

  deleteChecklistItem = (task: TTaskRef, checklistId: string, id: string) =>
    this.send<void>(this.delete(`${taskUrl(task)}/checklists/${checklistId}/items/${id}/`));

  setRepeat = (task: TTaskRef, repeat: TRepeat) => this.send<TRepeat>(this.put(`${taskUrl(task)}/repeat/`, repeat));

  removeRepeat = (task: TTaskRef) => this.send<void>(this.delete(`${taskUrl(task)}/repeat/`));

  setFieldValue = (task: TTaskRef, fieldId: string, value: TFieldValue) =>
    this.send<{ value: TFieldValue }>(this.put(`${taskUrl(task)}/fields/${fieldId}/`, { value }));

  createField = (slug: string, projectId: string, data: Pick<TField, "name" | "type" | "options">) =>
    this.send<TField>(this.post(`${spaceUrl(slug, projectId)}/fields/`, data));

  updateField = (slug: string, projectId: string, id: string, data: Partial<TField>) =>
    this.send<TField>(this.patch(`${spaceUrl(slug, projectId)}/fields/${id}/`, data));

  deleteField = (slug: string, projectId: string, id: string) =>
    this.send<void>(this.delete(`${spaceUrl(slug, projectId)}/fields/${id}/`));

  automations = (slug: string, projectId: string) =>
    this.send<TAutomation[]>(this.get(`${spaceUrl(slug, projectId)}/automations/`));

  followers = (task: TTaskRef) => this.send<string[]>(this.get(`${taskUrl(task)}/followers/`));

  follow = (task: TTaskRef, userId: string) => this.send<void>(this.put(`${taskUrl(task)}/followers/${userId}/`));

  unfollow = (task: TTaskRef, userId: string) => this.send<void>(this.delete(`${taskUrl(task)}/followers/${userId}/`));

  createAutomation = (slug: string, projectId: string, data: TAutomationData) =>
    this.send<TAutomation>(this.post(`${spaceUrl(slug, projectId)}/automations/`, data));

  updateAutomation = (slug: string, projectId: string, id: string, data: Partial<TAutomationData>) =>
    this.send<TAutomation>(this.patch(`${spaceUrl(slug, projectId)}/automations/${id}/`, data));

  deleteAutomation = (slug: string, projectId: string, id: string) =>
    this.send<void>(this.delete(`${spaceUrl(slug, projectId)}/automations/${id}/`));

  live = (slug: string) => this.send<TLive>(this.get(`/api/workspaces/${slug}/live/`));

  news = (slug: string, since: string) =>
    this.send<TNews[]>(this.get(`/api/workspaces/${slug}/live/news/`, { params: { since } }));

  savePerson = (slug: string, userId: string, data: TPersonData) =>
    this.send<void>(this.patch(`/api/workspaces/${slug}/people/${userId}/`, data));

  /** Uploads a picture for a person. It shows once the person is saved with the id this gives. */
  uploadPersonPicture = async (slug: string, userId: string, file: File) => {
    const target = await this.send<TFileSignedURLResponse>(
      this.post(`/api/workspaces/${slug}/people/${userId}/picture/`, await getFileMetaDataForUpload(file))
    );
    await new FileUploadService().uploadFile(target.upload_data.url, generateFileUploadPayload(target, file));
    return target.asset_id;
  };

  closeNotice = (id: string) => this.send<void>(this.delete(`/api/users/me/monitor-notice/${id}/`));

  pushKey = () => this.send<{ public_key: string }>(this.get("/api/users/me/push-devices/"));

  addPushDevice = (device: TPushDevice) => this.send<void>(this.post("/api/users/me/push-devices/", device));

  removePushDevice = (endpoint: string) => this.send<void>(this.delete("/api/users/me/push-devices/", { endpoint }));

  pushPreferences = () => this.send<TPushPreferences>(this.get("/api/users/me/push-preferences/"));

  savePushPreferences = (changes: Partial<TPushPreferences>) =>
    this.send<TPushPreferences>(this.patch("/api/users/me/push-preferences/", changes));
}

export const plivixService = new PlivixService();
