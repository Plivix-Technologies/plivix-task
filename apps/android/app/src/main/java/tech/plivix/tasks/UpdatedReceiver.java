/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */
package tech.plivix.tasks;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Android closes an app when it updates it, and does not let it open again by itself. This offers the way back. */
public class UpdatedReceiver extends BroadcastReceiver {
  private static final String CHANNEL = "updates";

  @Override
  public void onReceive(Context context, Intent intent) {
    if (!Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) return;
    NotificationManager manager = context.getSystemService(NotificationManager.class);
    Notification.Builder builder;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
          new NotificationChannel(
              CHANNEL, context.getString(R.string.updates_channel), NotificationManager.IMPORTANCE_HIGH));
      builder = new Notification.Builder(context, CHANNEL);
    } else builder = beforeAndroid8(context);
    Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    // Without the permission to show notifications, nothing happens here
    manager.notify(
        1,
        builder
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(context.getColor(R.color.tile))
            .setContentTitle(context.getString(R.string.updated_title))
            .setContentText(context.getString(R.string.updated_text))
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build());
  }

  @SuppressWarnings("deprecation")
  private static Notification.Builder beforeAndroid8(Context context) {
    return new Notification.Builder(context);
  }
}
