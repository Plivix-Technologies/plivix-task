/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { format, isValid, parse, startOfDay } from "date-fns";
import { usePathname, useSearchParams } from "next/navigation";
import { useAppRouter } from "@/hooks/use-app-router";

const FORMAT = "yyyy-MM-dd";

/** The day that the planner shows. It is in the address, so the sidebar and the page have the same one. */
export const usePlannerDate = () => {
  const router = useAppRouter();
  const pathname = usePathname();
  const value = useSearchParams().get("date");
  const chosen = value ? parse(value, FORMAT, new Date()) : undefined;
  return {
    date: startOfDay(chosen && isValid(chosen) ? chosen : new Date()),
    setDate: (date: Date) => router.replace(`${pathname}?date=${format(date, FORMAT)}`),
  };
};
