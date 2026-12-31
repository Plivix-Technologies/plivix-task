/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */
package tech.plivix.tasks;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import org.json.JSONException;
import org.json.JSONObject;

/** The newest version of the app on the website: apps/web/public/app/version.json, with the APK beside it. */
final class Release {
  interface Progress {
    void at(int percent);
  }

  final int versionCode;
  final String versionName;
  final long size;
  private final String sha256;
  private final URL apk;

  private Release(URL folder, JSONObject json) throws JSONException, IOException {
    versionCode = json.getInt("versionCode");
    versionName = json.getString("versionName");
    size = json.getLong("size");
    sha256 = json.getString("sha256");
    // The number keeps a phone from getting an older file that something on the way has kept
    apk = new URL(folder, "plivix-tasks.apk?v=" + versionCode);
  }

  static Release newest(Context context) throws IOException, JSONException {
    URL folder = new URL(context.getString(R.string.update_url));
    HttpURLConnection connection = open(new URL(folder, "version.json"));
    try (InputStream in = connection.getInputStream()) {
      ByteArrayOutputStream text = new ByteArrayOutputStream();
      copy(in, text, null, null, 0);
      return new Release(folder, new JSONObject(text.toString(StandardCharsets.UTF_8.name())));
    } finally {
      connection.disconnect();
    }
  }

  /** Fails when the file is not the one that version.json describes. Android itself checks who signed it. */
  void download(OutputStream out, Progress progress) throws IOException {
    MessageDigest digest;
    try {
      digest = MessageDigest.getInstance("SHA-256");
    } catch (NoSuchAlgorithmException error) {
      throw new IllegalStateException(error);
    }
    HttpURLConnection connection = open(apk);
    try (InputStream in = connection.getInputStream()) {
      copy(in, out, digest, progress, size);
    } finally {
      connection.disconnect();
    }
    StringBuilder hex = new StringBuilder();
    for (byte part : digest.digest()) hex.append(String.format("%02x", part));
    if (!hex.toString().equals(sha256)) throw new IOException("The file is not complete");
  }

  private static HttpURLConnection open(URL url) throws IOException {
    HttpURLConnection connection = (HttpURLConnection) url.openConnection();
    connection.setConnectTimeout(15_000);
    connection.setReadTimeout(30_000);
    connection.setUseCaches(false);
    if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
      connection.disconnect();
      throw new IOException("The website answered " + connection.getResponseCode());
    }
    return connection;
  }

  private static void copy(InputStream in, OutputStream out, MessageDigest digest, Progress progress, long size)
      throws IOException {
    byte[] buffer = new byte[64 * 1024];
    long done = 0;
    for (int count; (count = in.read(buffer)) != -1; ) {
      out.write(buffer, 0, count);
      if (digest != null) digest.update(buffer, 0, count);
      done += count;
      if (progress != null && size > 0) progress.at((int) Math.min(100, done * 100 / size));
    }
  }
}
