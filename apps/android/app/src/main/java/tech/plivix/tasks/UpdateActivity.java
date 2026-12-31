/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */
package tech.plivix.tasks;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.Button;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import org.json.JSONException;

/**
 * Puts the newest version from the website over this one. The web app opens it with the link plivix-tasks://update.
 * It only ever installs from the app's own website, and Android refuses an APK that has another key than this app.
 */
public class UpdateActivity extends Activity {
  /** Android tells it how an installation goes. Closed to other apps, which could otherwise open screens through it. */
  public static class StatusReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent status) {
      UpdateActivity screen = current.get();
      if (screen != null && !screen.isDestroyed()) screen.onInstallStatus(status);
    }
  }

  private static WeakReference<UpdateActivity> current = new WeakReference<>(null);

  private TextView text;
  private ProgressBar bar;
  private Button button;
  private boolean isBusy;
  private boolean isAskingToAllow;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    setContentView(R.layout.update);
    text = findViewById(R.id.text);
    bar = findViewById(R.id.bar);
    button = findViewById(R.id.button);
    findViewById(R.id.close).setOnClickListener(view -> finish());

    current = new WeakReference<>(this);
    start();
  }

  @Override
  protected void onResume() {
    super.onResume();
    // Back from the settings
    if (isAskingToAllow && isAllowed()) start();
  }

  private boolean isAllowed() {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls();
  }

  private void start() {
    if (isBusy) return;
    isAskingToAllow = !isAllowed();
    if (isAskingToAllow) {
      show(R.string.update_allow, R.string.update_allow_button, view -> openSettings());
      return;
    }
    isBusy = true;
    show(R.string.update_looking, 0, null);
    bar.setIndeterminate(true);
    bar.setVisibility(View.VISIBLE);
    new Thread(this::update).start();
  }

  private void openSettings() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
      startActivity(
          new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
  }

  /** Not on the main thread */
  private void update() {
    try {
      Release release = Release.newest(this);
      if (release.versionCode <= AppVersion.code(this)) {
        runOnUiThread(() -> stop(R.string.update_none, R.string.update_open, view -> openApp()));
        return;
      }
      runOnUiThread(() -> text.setText(getString(R.string.update_loading, release.versionName)));
      install(release);
    } catch (IOException | JSONException | RuntimeException error) {
      runOnUiThread(() -> stop(R.string.update_failed, R.string.update_again, view -> start()));
    }
  }

  private void install(Release release) throws IOException {
    PackageInstaller installer = getPackageManager().getPackageInstaller();
    // What an earlier try left behind
    for (PackageInstaller.SessionInfo old : installer.getMySessions()) installer.abandonSession(old.getSessionId());

    PackageInstaller.SessionParams params =
        new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
    params.setAppPackageName(getPackageName());
    params.setSize(release.size);
    // From Android 12 on, an app may update itself without one more question
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
      params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);

    int id = installer.createSession(params);
    try (PackageInstaller.Session session = installer.openSession(id)) {
      try (OutputStream out = session.openWrite("app", 0, release.size)) {
        release.download(out, percent -> runOnUiThread(() -> showProgress(percent)));
        session.fsync(out);
      }
      runOnUiThread(
          () -> {
            text.setText(R.string.update_installing);
            bar.setIndeterminate(true);
          });
      session.commit(statusSender(id));
    } catch (IOException | RuntimeException error) {
      installer.abandonSession(id);
      throw error;
    }
  }

  private IntentSender statusSender(int id) {
    Intent intent = new Intent(this, StatusReceiver.class);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    // Android writes the result into it
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
    return PendingIntent.getBroadcast(this, id, intent, flags).getIntentSender();
  }

  /** There is no message for success: Android closes the app then, and UpdatedReceiver goes on. */
  @SuppressWarnings("deprecation") // The other way needs Android 13
  private void onInstallStatus(Intent status) {
    switch (status.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
      case PackageInstaller.STATUS_PENDING_USER_ACTION:
        Intent question = status.getParcelableExtra(Intent.EXTRA_INTENT);
        if (question != null) startActivity(question);
        break;
      case PackageInstaller.STATUS_SUCCESS:
        break;
      case PackageInstaller.STATUS_FAILURE_ABORTED:
        stop(R.string.update_stopped, R.string.update_again, view -> start());
        break;
      case PackageInstaller.STATUS_FAILURE_STORAGE:
        stop(R.string.update_no_space, R.string.update_again, view -> start());
        break;
      default:
        stop(R.string.update_refused, R.string.update_website, view -> openWebsite());
    }
  }

  private void openApp() {
    startActivity(new Intent(this, MainActivity.class));
    finish();
  }

  /** For a phone that does not let the app install its update */
  private void openWebsite() {
    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.update_url))));
    finish();
  }

  private void showProgress(int percent) {
    bar.setIndeterminate(false);
    bar.setProgress(percent);
  }

  private void stop(int message, int label, View.OnClickListener onClick) {
    isBusy = false;
    show(message, label, onClick);
  }

  private void show(int message, int label, View.OnClickListener onClick) {
    text.setText(message);
    bar.setVisibility(View.GONE);
    button.setVisibility(label == 0 ? View.GONE : View.VISIBLE);
    if (label != 0) button.setText(label);
    button.setOnClickListener(onClick);
  }
}
