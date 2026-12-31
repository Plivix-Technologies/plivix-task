/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { AddOutline } from "@makeplane/propel/icons";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { useIsPhone } from "../use-is-phone";

/** The button of a top bar that adds something. On a phone it is a plus, so the title has room. */
export function AddButton({ label, name, onClick }: { label: string; name: string; onClick: () => void }) {
  const isPhone = useIsPhone();
  const icon = <Icon icon={AddOutline} />;
  if (isPhone) return <IconButton variant="ghost" size="md" icon={icon} aria-label={name} onClick={onClick} />;
  return <Button variant="primary" size="md" stretch="auto" icon={icon} label={label} onClick={onClick} />;
}
