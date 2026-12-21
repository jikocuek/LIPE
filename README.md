# 🧊 Cubetown Live

Game gaya Roblox (karakter voxel) untuk TikTok LIVE. Penonton mengetik alasan masuk kota
(misal *"di kota ini aku mau jadi astronot biar bawain oleh-oleh meteor"*). Karakter mereka antre
di gerbang, **Petugas Gerbang** memberi jabatan lucu, lalu alasan itu jadi **aturan kota** atau
**bencana** (meteor, gempa, banjir, petir) secara real-time.

## Cara kerja
```
TikTok LIVE ──► server/ (relay Node) ──WebSocket──► APK Cubetown di HP ──► (screen share ke LIVE)
```
- **chat** → antre di gerbang (1 orang per 25 detik per akun, maks 25 antrean)
- **gift** → hujan meteor besar
- **like** → konfeti tiap 30 like
- **Mode Demo** → penonton palsu, bisa dimainkan tanpa TikTok

## 1. Build APK lewat GitHub Actions
1. Buat repo GitHub baru, upload semua isi folder ini, push ke `main`.
2. Buka tab **Actions → Build APK** (otomatis jalan saat push; atau klik *Run workflow*).
3. Setelah hijau, unduh **cubetown-live-apk** dari *Artifacts* → ekstrak → `cubetown-live.apk`.
4. Push tag `v1.0.0` untuk melampirkan APK ke halaman *Releases*.
5. Pasang APK di HP (izinkan "install dari sumber tidak dikenal").

## 2. Jalankan relay TikTok
```bash
cd server
npm install
TIKTOK_USER=username_tiktok_kamu node server.js
```
Akun harus sedang **LIVE**. Di app, isi `ws://IP-KOMPUTER:8080` (HP dan PC satu Wi-Fi) lalu tekan
**Sambung ke TikTok LIVE**. Untuk akses dari luar jaringan, deploy `server/` ke Render/Railway/VPS
dan pakai alamat `wss://…`.

> Relay memakai `tiktok-live-connector`, library tidak resmi. Bisa berhenti bekerja bila TikTok
> mengubah sistemnya. Perbarui dengan `npm update` di folder `server/`.

## 3. Siaran
Buka app Cubetown di HP, lalu bagikan layar ke TikTok LIVE (atau pakai LIVE Studio di PC dan
jalankan game di emulator/PC: `npm run dev`).

## Pengembangan
```bash
npm install
npm run dev     # buka di browser (mode Demo)
npm test        # tes logika jabatan & aturan
```
Uji manual di konsol browser: `onEvent({type:'chat',user:'Tes',text:'mau jadi raja'})`.

## Menambah aturan/bencana
Edit daftar `ROLES` di `src/logic.js` (kata kunci → jabatan, ikon, efek, kalimat Petugas).
Efek baru ditambahkan di `applyFx` pada `src/main.js`.

## Catatan
- APK yang dihasilkan adalah **debug** (bisa langsung dipasang). Untuk Play Store perlu keystore dan `assembleRelease`.
- Daftar kata terlarang sederhana ada di `src/logic.js` (`BAD`); sesuaikan dengan moderasi LIVE-mu.
