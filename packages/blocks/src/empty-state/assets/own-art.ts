/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import type { CompactAssetType, DetailedAssetType } from "./asset-types";

type TFind = (key: CompactAssetType | DetailedAssetType, isCompact: boolean) => ReactNode;

let find: TFind | undefined;

/** An app puts its own pictures in the place of the ones from here. Call it before anything is drawn. */
export const setEmptyArt = (own: TFind) => void (find = own);

/** The picture of the app, or nothing when it has none for this key */
export const getOwnArt: TFind = (key, isCompact) => find?.(key, isCompact);
