/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { SpacesTree } from "../sidebar/spaces-tree";
import { PhonePage } from "./phone-page";

/** All spaces with their folders and lists, as a page */
export const PhoneSpaces = () => (
  <PhonePage title="Spaces">
    <div className="px-2 pt-3">
      <SpacesTree hasTitle={false} />
    </div>
  </PhonePage>
);
