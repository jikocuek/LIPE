package com.cubetown.live;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import com.pedro.common.ConnectChecker;
import com.pedro.library.rtmp.RtmpDisplay;

public class LiveService extends Service implements ConnectChecker {
  interface Listener { void on(String text); }
  static Listener listener;
  private RtmpDisplay display;

  private void status(String s) { if (listener != null) listener.on(s); }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    if (i == null || "stop".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
    if (Build.VERSION.SDK_INT >= 26)
      getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("live", "Siaran LIVE", NotificationManager.IMPORTANCE_LOW));
    Notification n = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "live") : new Notification.Builder(this))
      .setContentTitle("Cubetown sedang LIVE")
      .addAction(android.R.drawable.ic_media_pause, "Hentikan siaran", PendingIntent.getService(this, 0, new Intent(this, LiveService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)).setSmallIcon(android.R.drawable.presence_video_online).build();
    try {
      int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
      if (!i.getBooleanExtra("muteMic", true) && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
      if (Build.VERSION.SDK_INT >= 30) startForeground(7, n, type);
      else startForeground(7, n);
      if (display != null && display.isStreaming()) return START_NOT_STICKY;
      display = new RtmpDisplay(getApplicationContext(), true, this);
      display.setIntentResult(i.getIntExtra("code", 0), (Intent) i.getParcelableExtra("data"));
      int w = i.getIntExtra("width", 720) >= 1080 ? 1080 : 720;
      int dpi = getResources().getDisplayMetrics().densityDpi;
      boolean mute = i.getBooleanExtra("muteMic", true);
      if (mute && Build.VERSION.SDK_INT < 29) { status("mute mikrofon butuh Android 10+"); stopSelf(); return START_NOT_STICKY; }
      // mute: rekam suara internal aplikasi saja, suara sekitar tidak ikut
      boolean audio = mute ? display.prepareInternalAudio(128000, 44100, true) : display.prepareAudio(128000, 44100, true, false, false);
      boolean video = audio && display.prepareVideo(w, w * 16 / 9, 30, w >= 1080 ? 4500000 : 2500000, 0, dpi);
      if (audio && !video && w > 720) video = display.prepareVideo(720, 1280, 30, 2500000, 0, dpi);
      if (video) {
        display.startStream(i.getStringExtra("url"));
        status(mute ? "mikrofon MATI, hanya suara game" : "mikrofon HIDUP");
      } else { status("HP tidak mendukung encoder"); stopSelf(); }
    } catch (Throwable e) { status("error: " + e.getMessage()); stopSelf(); }
    return START_NOT_STICKY;
  }
  @Override public void onDestroy() {
    if (display != null && display.isStreaming()) display.stopStream();
    status("siaran berhenti");
    super.onDestroy();
  }
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onConnectionStarted(String url) { status("menyambung…"); }
  @Override public void onConnectionSuccess() { status("LIVE tersiar"); }
  @Override public void onConnectionFailed(String reason) { status("gagal: " + reason); stopSelf(); }
  @Override public void onNewBitrate(long bitrate) {}
  @Override public void onDisconnect() { status("terputus"); }
  @Override public void onAuthError() { status("stream key ditolak"); stopSelf(); }
  @Override public void onAuthSuccess() {}
}
