/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useNavigate, useParams } from "react-router";
import { ChevronLeftOutline } from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { usePhoneMainPage } from "./phone-state";

/** Goes to the page before this one on a phone, or to Home when the app was opened here. Tabs have none. */
export function PhoneBackButton() {
  const { workspaceSlug } = useParams();
  const mainPage = usePhoneMainPage();
  const navigate = useNavigate();
  if (mainPage) return null;

  const goBack = () => {
    const position = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    // The settings of an account belong to no workspace
    void (position > 0 ? navigate(-1) : navigate(workspaceSlug ? `/${workspaceSlug}/` : "/"));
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
