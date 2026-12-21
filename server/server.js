// Relay: TikTok LIVE (chat/gift/like) -> WebSocket -> game Cubetown di HP.
// Pakai: TIKTOK_USER=username_kamu node server.js   (tanpa @)
import { WebSocketServer } from 'ws';
import { WebcastPushConnection } from 'tiktok-live-connector';

const USER = (process.env.TIKTOK_USER || process.argv[2] || '').replace(/^@/, '');
const PORT = Number(process.env.PORT || 8080);
if (!USER) { console.error('Isi TIKTOK_USER, contoh: TIKTOK_USER=namaku node server.js'); process.exit(1); }

const wss = new WebSocketServer({ port: PORT });
const send = (o) => { const s = JSON.stringify(o); for (const c of wss.clients) if (c.readyState === 1) c.send(s); };
const who = (d) => d.nickname || d.uniqueId || 'Penonton';
console.log(`Relay jalan di ws://0.0.0.0:${PORT}  (TikTok: @${USER})`);

let retry = 0;
function connect() {
  const conn = new WebcastPushConnection(USER);
  conn.connect()
    .then((s) => { retry = 0; console.log('Tersambung ke LIVE, roomId', s.roomId); })
    .catch((e) => { console.error('Gagal sambung:', e.message || e); schedule(); });
  conn.on('chat', (d) => send({ type: 'chat', user: who(d), text: d.comment }));
  conn.on('gift', (d) => {
    if (d.giftType === 1 && !d.repeatEnd) return; // gift beruntun: kirim sekali saat selesai
    send({ type: 'gift', user: who(d), gift: d.giftName, count: d.repeatCount || 1 });
  });
  conn.on('like', (d) => send({ type: 'like', user: who(d), count: d.likeCount || 1 }));
  conn.on('roomUser', (d) => send({ type: 'viewers', count: d.viewerCount }));
  conn.on('disconnected', () => { console.log('Terputus.'); schedule(); });
  conn.on('streamEnd', () => console.log('LIVE berakhir.'));
  function schedule() { try { conn.disconnect(); } catch (_) {} setTimeout(connect, Math.min(5000 + retry++ * 3000, 30000)); }
}
connect();
