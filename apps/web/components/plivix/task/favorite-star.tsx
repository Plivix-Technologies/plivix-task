/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { StarOutline } from "@makeplane/propel/icons";
import type { TIssue } from "@plane/types";
import { cn } from "@plane/utils";
import { useFavorite } from "@/hooks/store/use-favorite";
import { showFailure } from "../form-dialog";

/** Keeps a task under Favorites in the sidebar */
export const FavoriteStar = observer(function FavoriteStar({
  workspaceSlug,
  task,
}: {
  workspaceSlug: string;
  task: TIssue;
}) {
  const { entityMap, addFavorite, removeFavoriteEntity } = useFavorite();
  const isFavorite = !!entityMap[task.id];

  const toggle = async () => {
    try {
      if (isFavorite) await removeFavoriteEntity(workspaceSlug, task.id);
      else
        await addFavorite(workspaceSlug, {
          entity_type: "issue",
          entity_identifier: task.id,
          project_id: task.project_id,
          entity_data: { id: task.id, name: task.name },
        });
    } catch (error) {
      showFailure(error);
    }
  };

  return (
    <IconButton
      variant="ghost"
      size="md"
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={isFavorite}
      icon={<StarOutline className={cn("size-4", isFavorite && "fill-current text-warning-primary")} />}
      onClick={() => void toggle()}
    />
  );
});
