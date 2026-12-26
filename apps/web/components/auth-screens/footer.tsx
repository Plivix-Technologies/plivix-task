/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { LEGAL_URLS, SOURCE_CODE_URL } from "@plane/constants";
import { useTranslation } from "@plane/i18n";

const LEGAL_LINKS = ["privacy", "terms", "cookies"] as const;

/** Plane's licence (AGPL-3.0, section 13) asks us to offer the source of this changed version. */
export function AuthFooter() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-1">
      <nav className="flex flex-wrap justify-center gap-x-5 text-body-xs-regular text-secondary">
        {LEGAL_LINKS.map((key) => (
          <a
            key={key}
            href={LEGAL_URLS[key]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center hover:underline md:min-h-6"
          >
            {t(`legal_links.${key}`)}
          </a>
        ))}
      </nav>
      <p className="text-center text-body-xs-regular text-tertiary">
        Based on Plane, open-source software under the AGPL-3.0 licence.{" "}
        <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer" className="text-secondary underline">
          Source code
        </a>
      </p>
    </div>
  );
}
