/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { PhoneMyTasks } from "@/components/plivix/phone/phone-my-tasks";
import { useIsPhone } from "@/components/plivix/use-is-phone";
import { MyWorkPage } from "@/components/plivix/home/my-work-page";
import type { Route } from "./+types/page";

export default function Page({ params }: Route.ComponentProps) {
  const isPhone = useIsPhone();
  if (isPhone) return <PhoneMyTasks workspaceSlug={params.workspaceSlug} />;
  return <MyWorkPage workspaceSlug={params.workspaceSlug} />;
}
