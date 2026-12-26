/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useLocalStorage from "@/hooks/use-local-storage";

/** Whether the task window leaves out the fields with nothing in them */
export const useHidesEmpty = () => {
  const { storedValue, setValue } = useLocalStorage("plivix_hides_empty_fields", false);
  return { hidesEmpty: !!storedValue, setHidesEmpty: setValue };
};
