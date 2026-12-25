/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Navigate, useParams } from "react-router";

/** More was a page once. An installed app may still open on it. */
export default function MorePage() {
  const { workspaceSlug } = useParams();
  return <Navigate to={`/${workspaceSlug}/`} replace />;
}
