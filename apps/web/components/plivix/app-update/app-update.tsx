/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import useSWR from "swr";
import { Button } from "@makeplane/propel/components/button";
import useLocalStorage from "@/hooks/use-local-storage";
import { androidAppVersion, updateLink } from "./android-app";

type TNewest = { versionCode: number; versionName: string };

const DAY = 24 * 60 * 60 * 1000;

const loadNewest = async (url: string): Promise<TNewest> => {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`No answer about the newest version: ${response.status}`);
  return response.json();
};

/** Offers the newest version to people in the Android app who have an older one. "Later" is for a day. */
export function AppUpdate() {
  const [version] = useState(androidAppVersion);
  const { storedValue: later, setValue: setLater } = useLocalStorage("plivix_app_update_later", 0);
  const { data: newest } = useSWR(version ? "/app/version.json" : null, loadNewest, { refreshInterval: DAY / 24 });

  if (!version || !newest || newest.versionCode <= version || Date.now() - (later ?? 0) < DAY) return null;

  return (
    <section
      aria-label="New version of the app"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+68px)] z-50 mx-auto max-w-md rounded-xl border border-subtle bg-surface-1 p-4 shadow-raised-200 md:bottom-4"
    >
      <h2 className="text-body-sm-semibold text-primary">There is a new version of the app</h2>
      <p className="mt-1 text-body-xs-regular text-secondary">Version {newest.versionName} is ready.</p>
      <div className="mt-3 flex justify-end gap-2">
        <Button size="md" variant="ghost" stretch="auto" label="Later" onClick={() => setLater(Date.now())} />
        {/* Chrome only opens the app's own screen after a tap on a link */}
        <Button
          size="md"
          variant="primary"
          stretch="auto"
          label="Update"
          nativeButton={false}
          render={<a href={updateLink(version)}>Update</a>}
        />
      </div>
    </section>
  );
}
