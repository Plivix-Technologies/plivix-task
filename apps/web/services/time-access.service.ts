/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { API_BASE_URL } from "@plane/constants";
import { APIService } from "@/services/api.service";

export type TTimeAccess = {
  user_id: string;
  /** "people": the chosen people and those of the team */
  access: "self" | "people" | "everyone";
  people_ids: string[];
  team_id: string | null;
  live_view: boolean;
  remote_control: boolean;
};

class TimeAccessService extends APIService {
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

  /** Who is not in it sees only their own time */
  list = (slug: string) => this.send<TTimeAccess[]>(this.get(`/api/workspaces/${slug}/time-access/`));

  save = (slug: string, { user_id, ...data }: TTimeAccess) =>
    this.send<TTimeAccess>(this.put(`/api/workspaces/${slug}/time-access/${user_id}/`, data));
}

export const timeAccessService = new TimeAccessService();
