/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Navigate, useParams } from "react-router";
import { PhoneSpaces } from "@/components/plivix/phone/phone-spaces";
import { useIsPhone } from "@/components/plivix/use-is-phone";

/** The spaces are a page on a phone. Elsewhere the sidebar shows them. */
export default function SpacesPage() {
  const { workspaceSlug } = useParams();
  const isPhone = useIsPhone();
  return isPhone ? <PhoneSpaces /> : <Navigate to={`/${workspaceSlug}/workspace-views/all-issues/`} replace />;
}
