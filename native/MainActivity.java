package com.cubetown.live;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) { registerPlugin(LiveStreamPlugin.class); super.onCreate(b); }
}
