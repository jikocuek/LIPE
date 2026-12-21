import { registerPlugin, Capacitor } from '@capacitor/core';
const Native = registerPlugin('LiveStream');

export function setupFullscreen() {
  let on = true;
  const b = document.createElement('button');
  b.textContent = '⛶'; b.title = 'Layar penuh';
  b.style.cssText = 'position:fixed;right:66px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:20;font-size:22px;padding:8px 14px;border:0;border-radius:12px;color:#fff;background:#0008';
  b.onclick = async () => {
    try {
      if (Capacitor.isNativePlatform()) { on = !on; await Native.fullscreen({ on }); }
      else if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (e) { console.warn(e); }
  };
  document.body.append(b);
}
