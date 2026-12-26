/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { orderBy } from "lodash-es";
import useSWR from "swr";
import { EPageAccess } from "@plane/types";
import type { TPage } from "@plane/types";
import { useProject } from "@/hooks/store/use-project";
import { useUser } from "@/hooks/store/user";
import { ProjectPageService } from "@/services/page/project-page.service";

const pageService = new ProjectPageService();

/** The docs (Plane's pages) of all spaces the person is in, newest first. Use it in a component wrapped in `observer`. */
export const useDocs = (workspaceSlug: string) => {
  const { data: me } = useUser();
  const { joinedProjectIds, getPartialProjectById } = useProject();
  const spaces = joinedProjectIds.flatMap((id) => getPartialProjectById(id) ?? []).filter((space) => space.page_view);
  const { data: docs, error } = useSWR(
    spaces.length ? `PLIVIX_DOCS_${workspaceSlug}_${spaces.map(({ id }) => id).join()}` : null,
    async () => {
      const perSpace = await Promise.all(
        spaces.map(async (space) => {
          const pages = await pageService.fetchAll(workspaceSlug, space.id);
          return pages.filter((page) => !page.archived_at).map((page) => ({ page, space }));
        })
      );
      return orderBy(perSpace.flat(), ({ page }) => Number(new Date(page.updated_at ?? 0)), "desc");
    }
  );
  return {
    docs,
    spaces,
    error: error as unknown,
    isMine: (page: TPage) => page.owned_by === me?.id,
    isPrivate: (page: TPage) => page.access === EPageAccess.PRIVATE,
  };
};
