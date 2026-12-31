/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useParams, usePathname } from "next/navigation";
import { useNavigate } from "react-router";
import { ChevronLeftOutline } from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";

/** Goes to the page before this one on a phone, or to Home when the app was opened here. Tabs have none. */
export function PhoneBackButton() {
  const { workspaceSlug } = useParams();
  const pathname = usePathname().replace(/\/$/, "");
  const navigate = useNavigate();
  // The settings of an account belong to no workspace
  const base = workspaceSlug ? `/${workspaceSlug}` : "";
  if ([base, `${base}/my-work`, `${base}/notifications`].includes(pathname)) return null;

  const goBack = () => {
    const position = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    void (position > 0 ? navigate(-1) : navigate(`${base}/`));
  };
  return (
    <IconButton
      variant="ghost"
      size="md"
      icon={<Icon icon={ChevronLeftOutline} />}
      aria-label="Back"
      onClick={goBack}
    />
  );
}
