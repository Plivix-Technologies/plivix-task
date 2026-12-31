/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */
package tech.plivix.tasks;

import android.net.Uri;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens the web app, and tells it which version of this app it runs in, so that it can offer a newer one. */
public class MainActivity extends LauncherActivity {
  @Override
  protected Uri getLaunchingUrl() {
    return super.getLaunchingUrl()
        .buildUpon()
        .appendQueryParameter("android_app", String.valueOf(AppVersion.code(this)))
        .build();
  }
}
