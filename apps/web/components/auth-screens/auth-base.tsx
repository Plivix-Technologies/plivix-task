/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { AuthRoot } from "@/components/account/auth-forms/auth-root";
import type { EAuthModes } from "@/helpers/authentication.helper";
import { LogoPlanes } from "@/components/plivix/motion/logo-planes";
import { AuthFooter } from "./footer";
import { AuthHeader } from "./header";

type AuthBaseProps = {
  authType: EAuthModes;
};

export function AuthBase({ authType }: AuthBaseProps) {
  return (
    <div className="plivix-auth plivix-below-strip relative z-10 flex h-dvh w-screen flex-col items-center overflow-hidden overflow-y-auto px-5 pt-6 pb-8 sm:px-8">
      <div className="plivix-auth-mark">
        <LogoPlanes colors={["var(--plane-1)", "var(--plane-2)", "var(--plane-3)"]} />
      </div>
      <AuthHeader type={authType} />
      <AuthRoot authMode={authType} />
      <AuthFooter />
    </div>
  );
}
