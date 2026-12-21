// Akhiri LIVE: konfirmasi -> penutup 5 detik (tampil di siaran) -> hentikan -> ringkasan
const $ = (id) => document.getElementById(id);
export const stats = { start: 0, peak: 0, likes: 0, gifts: 0, comments: 0, ok: 0, no: 0 };

export function setupEnd(shutdown) {
  let timer = null, done = false;
  const panel = (title, body, buttons) => {
    $('end').hidden = false; $('endTitle').textContent = title; $('endBody').textContent = body;
    $('endBtns').replaceChildren(...buttons.map(([label, fn, alt]) => {
      const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (alt) b.className = 'alt'; return b;
    }));
  };
  const close = () => { clearInterval(timer); $('end').hidden = true; };
  async function finish() {
    if (done) return; done = true; clearInterval(timer);
    const s = Math.round((Date.now() - stats.start) / 1000), two = (n) => String(n).padStart(2, '0');
    const fail = await shutdown();
    const n = (v) => v.toLocaleString('id-ID');
    panel(fail ? 'Siaran belum berhenti' : 'LIVE selesai',
      (fail ? `${fail}. Hentikan lewat notifikasi "Cubetown sedang LIVE".\n\n` : '') +
      `Durasi ${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}\nPenonton tertinggi ${n(stats.peak)}\nKomentar ${n(stats.comments)}\nLike ${n(stats.likes)}\nHadiah ${n(stats.gifts)}\nWarga lolos ${n(stats.ok)}, ditolak ${n(stats.no)}`,
      [['Kembali ke menu', () => location.reload()]]);
  }
  function outro() {
    let left = 5;
    const draw = () => panel('Terima kasih sudah menonton!', `Kota ditutup dalam ${left} detik`, [['Batal, lanjut LIVE', close, true]]);
    draw(); timer = setInterval(() => (--left ? draw() : finish()), 1000);
  }
  // ketuk area kosong 5x beruntun (jeda maks 0,8 detik) untuk mengakhiri
  let taps = 0, last = 0;
  $('c').addEventListener('pointerdown', () => {
    const now = Date.now(); taps = now - last < 800 ? taps + 1 : 1; last = now;
    if (taps >= 5 && stats.start && !done && $('end').hidden) { taps = 0; ask(); }
  });
  const ask = () => panel('Akhiri LIVE?', 'Siaran dan pembacaan chat akan dihentikan.', [['Akhiri LIVE', outro], ['Batal', close, true]]);
  return { show: () => { stats.start = Date.now(); }, finish };
}
