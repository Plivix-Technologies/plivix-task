/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useLocalStorage from "@/hooks/use-local-storage";

/** The parts of Home that a person can hide on their phone */
export const HOME_SECTIONS = [
  { id: "cards", label: "Shortcuts" },
  { id: "recents", label: "Recents" },
  { id: "favorites", label: "Favorites" },
  { id: "spaces", label: "Spaces" },
  { id: "chats", label: "Channels and messages" },
] as const;

export type THomeSection = (typeof HOME_SECTIONS)[number]["id"];

export const useHomeSections = () => {
  const { storedValue, setValue } = useLocalStorage<THomeSection[]>("plivix_phone_home_hidden", []);
  const hidden = storedValue ?? [];
  return {
    isShown: (id: THomeSection) => !hidden.includes(id),
    setIsShown: (id: THomeSection, isShown: boolean) =>
      setValue(isShown ? hidden.filter((other) => other !== id) : [...hidden, id]),
  };
};
