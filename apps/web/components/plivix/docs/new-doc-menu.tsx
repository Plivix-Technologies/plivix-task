/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ComponentProps } from "react";
import { observer } from "mobx-react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { EPageAccess } from "@plane/types";
import type { TPage } from "@plane/types";
import { useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { ProjectPageService } from "@/services/page/project-page.service";
import { SpaceAvatar } from "../space-avatar";
import { useDocs } from "./use-docs";

const pageService = new ProjectPageService();

type Props = {
  workspaceSlug: string;
  button: (isCreating: boolean) => ComponentProps<typeof MenuTrigger>["render"];
};

/** A button that asks for the space of a new doc, and opens the doc */
export const NewDocMenu = observer(function NewDocMenu({ workspaceSlug, button }: Props) {
  const router = useAppRouter();
  const { spaces } = useDocs(workspaceSlug);
  const { allowPermissions } = useUserPermissions();
  const [isCreating, setIsCreating] = useState(false);
  const editable = spaces.filter((space) =>
    allowPermissions(
      [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
      EUserPermissionsLevel.PROJECT,
      workspaceSlug,
      space.id
    )
  );
  if (!editable.length) return null;

  const create = async (spaceId: string) => {
    setIsCreating(true);
    try {
      const data: Partial<TPage> = { access: EPageAccess.PUBLIC };
      const page = await pageService.create(workspaceSlug, spaceId, data);
      router.push(`/${workspaceSlug}/projects/${spaceId}/pages/${page.id}`);
    } catch {
      setToast({ type: "error", title: "Doc not created", message: "Check your connection and try again." });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Menu>
      <MenuTrigger render={button(isCreating)} />
      <MenuContent side="bottom" align="end">
        {editable.map((space) => (
          <MenuItem
            key={space.id}
            icon={<SpaceAvatar id={space.id} name={space.name} logo={space.logo_props} size={16} />}
            label={space.name}
            onClick={() => void create(space.id)}
          />
        ))}
      </MenuContent>
    </Menu>
  );
});
