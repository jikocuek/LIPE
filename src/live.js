import { registerPlugin, Capacitor } from '@capacitor/core';
const Live = registerPlugin('LiveStream');
const $ = (id) => document.getElementById(id);
let listening = false;

export function setupLive() {
  try { $('muteMic').checked = localStorage.getItem('muteMic') !== '0'; } catch (_) {}
  $('muteMic').onchange = () => { try { localStorage.setItem('muteMic', $('muteMic').checked ? '1' : '0'); } catch (_) {} };
  for (const id of ['rtmpServer', 'rtmpKey']) { try { $(id).value = localStorage.getItem(id) || ''; } catch (_) {} }
}
// dipanggil saat "Mulai LIVE": siaran jalan otomatis bila server & key diisi
export async function startBroadcast(say) {
  const s = $('rtmpServer').value.trim().replace(/\/+$/, ''), k = $('rtmpKey').value.trim();
  if (!s && !k) {
    if ($('muteMic').checked) say('mute hanya berlaku untuk siaran dari aplikasi ini. Matikan mik di TikTok');
    return;
  }
  if (!/^rtmps?:\/\//.test(s) || !k) return say('server/key siaran belum benar');
  try { localStorage.setItem('rtmpServer', s); localStorage.setItem('rtmpKey', k); } catch (_) {}
  if (!Capacitor.isNativePlatform()) return say('siaran hanya di APK');
  if (!listening) { listening = true; Live.addListener('status', (e) => say(e.text)); }
  try { await Live.start({ url: `${s}/${k}`, muteMic: $('muteMic').checked }); } catch (e) { say(e.message); }
}

// kembalikan pesan bila gagal, supaya ringkasan tidak mengaku siaran sudah berhenti
export async function stopBroadcast() {
  if (!Capacitor.isNativePlatform()) return '';
  try { await Live.stop(); return ''; } catch (e) { return `Gagal menghentikan: ${e.message}`; }
}
