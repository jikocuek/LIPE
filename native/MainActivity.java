package com.cubetown.live;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  private boolean full = true;

  @Override public void onCreate(Bundle b) { catatCrash(); registerPlugin(LiveStreamPlugin.class); super.onCreate(b); apply(); tampilkanCrash();
    if (android.os.Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 9);
  }
  @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) apply(); }

  // simpan jejak crash Java, tampilkan saat aplikasi dibuka lagi
  private void catatCrash() {
    final Thread.UncaughtExceptionHandler asal = Thread.getDefaultUncaughtExceptionHandler();
    Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
      getSharedPreferences("crash", 0).edit().putString("log", android.util.Log.getStackTraceString(e)).commit();
      if (asal != null) asal.uncaughtException(t, e);
    });
  }
  private void tampilkanCrash() {
    String log = getSharedPreferences("crash", 0).getString("log", null);
    if (log == null) return;
    getSharedPreferences("crash", 0).edit().clear().apply();
    new android.app.AlertDialog.Builder(this).setTitle("Laporan crash (screenshot ini)")
      .setMessage(log.substring(0, Math.min(log.length(), 1500))).setPositiveButton("Tutup", null).show();
  }

  void setFull(boolean on) { full = on; apply(); }
  private void apply() {
    WindowCompat.setDecorFitsSystemWindows(getWindow(), !full);
    WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    if (full) c.hide(WindowInsetsCompat.Type.systemBars()); else c.show(WindowInsetsCompat.Type.systemBars());
  }
}
