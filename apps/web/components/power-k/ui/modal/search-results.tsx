/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Command } from "cmdk";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// plane imports
import type { IWorkspaceSearchResults } from "@plane/types";
import { FOUND } from "@/components/plivix/search/kinds";
// hooks
import { useAppRouter } from "@/hooks/use-app-router";
// helpers
import { PowerKModalCommandItem } from "./command-item";
import { POWER_K_SEARCH_RESULTS_GROUPS_MAP } from "./search-results-map";

/** What people look for most is first */
const ORDER = ["issue", "page", "module", "project", "cycle", "issue_view", "workspace"] as const;

type Props = {
  closePalette: () => void;
  results: IWorkspaceSearchResults;
};

export const PowerKModalSearchResults = observer(function PowerKModalSearchResults(props: Props) {
  const { closePalette, results } = props;
  // router
  const router = useAppRouter();
  const { projectId: routerProjectId } = useParams();
  // derived values
  const projectId = routerProjectId?.toString();

  return (
    <>
      {ORDER.map((key) => {
        const section = results.results[key];
        const currentSection = POWER_K_SEARCH_RESULTS_GROUPS_MAP[key];

        if (!currentSection) return null;
        if (!section?.length) return null;

        return (
          <Command.Group key={key} heading={currentSection.title}>
            {section.map((item) => {
              return (
                <PowerKModalCommandItem
                  key={item.id}
                  label={currentSection.itemName(item)}
                  tooltipContent={item.name}
                  icon={currentSection.icon}
                  iconNode={currentSection.iconNode?.(item)}
                  onSelect={() => {
                    closePalette();
                    router.push(currentSection.path(item, projectId));
                  }}
                  value={`${FOUND}${item.id}`}
                />
              );
            })}
          </Command.Group>
        );
      })}
    </>
  );
});
