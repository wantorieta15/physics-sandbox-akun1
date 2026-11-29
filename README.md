# Bengkel Gravitasi — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/walta-exchange/physics-sandbox-akun1/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/walta-exchange/physics-sandbox-akun1/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Bengkel Gravitasi** adalah sandbox fisika 2D yang dimainkan di browser desktop,
tanpa jaringan dan tanpa library: mesin tabrakannya ditulis tangan (lingkaran +
kotak berputar, SAT, impuls + gesekan + pantulan).

## Cara main

```sh
node serve.ts
# buka http://localhost:8080
```

Atau sajikan folder `game/` dengan server statis apa pun, lalu buka `index.html`.

- **Letakkan benda:** Bola, Kotak, Papan, Karet (super mental), Es (licin),
  Baja (berat), Balon (terbang + mengangkat), Bom (meledak saat benturan keras).
- **Pegang & lempar:** seret benda apa pun dengan mouse, lepas untuk melempar.
  Roda mouse mengubah ukuran benda yang diletakkan.
- **Alat:** Angin, Balik Gravitasi (semua benda jatuh ke langit-langit!),
  Hujan Bola, Gempa, Hapus, Jeda, Gerak Lambat.
- **Bangunan siap:** Menara, Jembatan + kereta, Domino, Kastil, Kereta di tanjakan,
  Balon pengangkat peti.
- **Keyboard:** `1–8` pilih benda, `F` balik gravitasi, `W` angin, `R` hujan,
  `Q` gempa, `Spasi` jeda, `S` lambat, `M` suara, `C` bersih, `G` pegang, `E` hapus.
- **Suara:** efek benturan, ledakan, dan angin disintesis dengan WebAudio —
  tanpa file suara.

## Yang diukur

HUD menampilkan jumlah benda, meter **Runtuh** (benda yang jatuh / roboh dari
posisi awalnya), energi kinetik total, fps, dan arah gravitasi.

## Struktur

- `main.ts` — entri program/v2 (revisi): memeriksa repo, menyalin `game/` + `screenshots/` ke `/output`,
  menulis `dossier.json` + `manifest.json` (inventaris sha256) via `vendor/makefun-game.ts`,
  lalu membangun ulang dossier dari keluaran untuk memeriksa ulang byte-nya.
- `game/index.html` + `game/style.css` — halaman & tampilan.
- `game/src/physics.js` — mesin fisika (lingkaran, OBB, SAT, impuls).
- `game/src/scenes.js` — preset bangunan + adegan tangkapan layar.
- `game/src/render.js` — gambar arena, benda, partikel, bayangan.
- `game/src/audio.js` — suara sintetis WebAudio.
- `game/src/main.js` — loop, input, toolbar, HUD.
- `screenshots/` — 4 tangkapan layar asli dari game yang sedang berjalan.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hc4nshf3&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
