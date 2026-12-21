import { registerPlugin, Capacitor } from '@capacitor/core';
const Live = registerPlugin('LiveStream');

export function setupLive() {
  const el = (tag, css, props = {}) => Object.assign(document.createElement(tag), props, { style: css });
  const btnCss = 'font-size:16px;padding:10px 14px;border:0;border-radius:12px;color:#fff;background:#e0245e;width:auto';
  const open = el('button', btnCss + ';position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:20', { textContent: '🔴 Siaran' });
  const panel = el('div', 'position:fixed;inset:0;z-index:30;background:#000c;display:none;flex-direction:column;justify-content:center;gap:10px;padding:24px');
  const field = 'padding:12px;border-radius:10px;border:0;font-size:16px';
  const get = (k) => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
  const server = el('input', field, { placeholder: 'Server URL (rtmp://…)', value: get('rtmpServer') });
  const key = el('input', field, { placeholder: 'Stream key', type: 'password', value: get('rtmpKey') });
  const info = el('div', 'color:#fff;text-align:center');
  const go = el('button', btnCss, { textContent: 'Mulai siaran' }), stop = el('button', btnCss, { textContent: 'Hentikan' }), close = el('button', btnCss, { textContent: 'Tutup' });
  panel.append(server, key, go, stop, close, info); document.body.append(open, panel);
  const show = (v) => (panel.style.display = v ? 'flex' : 'none');
  const say = (t) => { info.textContent = t; open.textContent = `🔴 ${t.slice(0, 28)}`; };
  open.onclick = () => show(true); close.onclick = () => show(false);
  if (!Capacitor.isNativePlatform()) { go.onclick = () => say('Siaran hanya jalan di APK'); return; }
  Live.addListener('status', (e) => say(e.text));
  go.onclick = async () => {
    const s = server.value.trim().replace(/\/+$/, ''), k = key.value.trim();
    if (!/^rtmps?:\/\//.test(s) || !k) return say('Isi server URL dan stream key');
    try { localStorage.setItem('rtmpServer', s); localStorage.setItem('rtmpKey', k); } catch (_) {}
    show(false); // panel ditutup agar tidak ikut tersiar
    try { await Live.start({ url: `${s}/${k}` }); } catch (e) { say(e.message); show(true); }
  };
  stop.onclick = () => Live.stop();
}
