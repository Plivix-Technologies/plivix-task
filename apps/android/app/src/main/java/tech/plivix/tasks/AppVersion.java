/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */
package tech.plivix.tasks;

import android.content.Context;
import android.content.pm.PackageManager;

/** The version of the app on this phone */
final class AppVersion {
  private AppVersion() {}

  @SuppressWarnings("deprecation") // The other way needs Android 9
  static int code(Context context) {
    try {
      return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionCode;
    } catch (PackageManager.NameNotFoundException error) {
      throw new IllegalStateException(error);
    }
  }
}
