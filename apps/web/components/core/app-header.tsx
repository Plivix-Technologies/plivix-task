/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import { observer } from "mobx-react";
// plane imports
import { Row } from "@plane/blocks/layout";
// components
import { cn } from "@plane/utils";
import { RefreshButton } from "@/components/plivix/live/refresh-button";
import { useIsPhone } from "@/components/plivix/use-is-phone";
import { ExtendedAppHeader } from "@/components/common/extended-app-header";

export interface AppHeaderProps {
  header: ReactNode;
  mobileHeader?: ReactNode;
  className?: string;
  rowClassName?: string;
  /** The header places the back button and the top bar of the phone layout itself */
  hasBackButton?: boolean;
}

export const AppHeader = observer(function AppHeader(props: AppHeaderProps) {
  const { header, mobileHeader, className, rowClassName, hasBackButton } = props;

  const isPhone = useIsPhone();

  return (
    <div className={cn("z-[18]", className)}>
      <Row
        className={cn(
          "flex h-12 w-full items-center gap-2 border-b border-subtle bg-surface-1",
          isPhone && !hasBackButton && "plivix-chrome",
          rowClassName
        )}
      >
        <ExtendedAppHeader header={header} hasBackButton={hasBackButton} />
        {isPhone && !hasBackButton && <RefreshButton className="-mr-2" />}
      </Row>
      {/* eslint-disable-next-line oxc/const-comparisons */}
      {mobileHeader && mobileHeader}
    </div>
  );
});
