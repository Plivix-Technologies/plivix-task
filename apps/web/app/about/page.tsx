/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import Link from "next/link";
import { BRAND_NAME, LEGAL_URLS, SOURCE_CODE_URL } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { PlaneLockup } from "@plane/blocks/icons";
import { PageHead } from "@/components/core/page-title";
import { useInstanceVersionLabel } from "@/hooks/use-instance-version";

const LINK = "text-secondary underline hover:text-primary";

/**
 * The one place with the licence and the source. Plane's licence (AGPL-3.0, section 13) asks us to offer everyone who
 * uses this changed version its source, so the page has to stay, and "About" has to lead to it, signed in or not.
 */
function AboutPage() {
  const { t } = useTranslation();
  const versionLabel = useInstanceVersionLabel();

  return (
    <div className="plivix-auth plivix-below-strip relative z-10 flex h-dvh w-screen flex-col overflow-y-auto px-5 pt-6 pb-8 sm:px-8">
      <PageHead title={`About - ${BRAND_NAME}`} />
      <Link href="/" aria-label={BRAND_NAME} className="w-fit">
        <PlaneLockup height={36} />
      </Link>
      <main className="mx-auto my-auto flex w-full max-w-md flex-col gap-4 py-10 text-body-sm-regular text-secondary">
        <div>
          <h1 className="text-h4-semibold text-primary">About {BRAND_NAME}</h1>
          {versionLabel && <p className="mt-1 text-body-xs-regular text-tertiary">{versionLabel}</p>}
        </div>
        <p>Projects, tasks, docs and chat for your team, made by Plivix Technologies.</p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          {(["privacy", "terms", "cookies"] as const).map((key) => (
            <a key={key} href={LEGAL_URLS[key]} target="_blank" rel="noopener noreferrer" className={LINK}>
              {t(`legal_links.${key}`)}
            </a>
          ))}
        </nav>
        <p className="border-t border-subtle pt-4 text-body-xs-regular text-tertiary">
          {BRAND_NAME} is a changed version of Plane, © Plane Software, Inc. and contributors. It is open-source
          software under the{" "}
          <a
            href={`${SOURCE_CODE_URL}/blob/main/LICENSE.txt`}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK}
          >
            AGPL-3.0 licence
          </a>{" "}
          and comes without any warranty. You can get its{" "}
          <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
            source code
          </a>{" "}
          for free.
        </p>
      </main>
    </div>
  );
}

export default observer(AboutPage);
