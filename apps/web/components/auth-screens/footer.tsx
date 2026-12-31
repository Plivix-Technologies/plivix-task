/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import Link from "next/link";
import { LEGAL_URLS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";

const LEGAL_LINKS = ["privacy", "terms", "cookies"] as const;

/** "About" leads to the licence and the source, which Plane's licence asks us to offer to everyone. */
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
        <Link href="/about" className="inline-flex min-h-11 items-center hover:underline md:min-h-6">
          About
        </Link>
      </nav>
    </div>
  );
}
