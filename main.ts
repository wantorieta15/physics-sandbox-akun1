// Bengkel Gravitasi — entri program v2 (revisi besar, Node 22, stdlib saja).
//
// Tugas file ini: mengubah repo ini menjadi direktori entri yang siap dinilai
// (MAKEFUN_OUTPUT_DIR, bawaan /output):
//   1. periksa dulu isi repo (game/ + screenshots/) sebelum menyalin apa pun,
//      supaya kegagalan ketahuan di sini, bukan di tangan penilai;
//   2. salin game/ dan screenshots/ ke direktori keluaran;
//   3. tulis dossier.json lewat vendor/makefun-game.ts (salinan kit, tak diubah);
//   4. tulis manifest.json — inventaris deterministik berisi sha256 tiap file
//      game/ dan tiap screenshot, beserta sha256 dossier.json itu sendiri;
//   5. periksa ulang: bangun lagi dossier dari direktori keluaran dan pastikan
//      byte-nya sama persis dengan dossier.json yang ditulis.
//
// Jalankan lokal:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Periksa ulang keluaran yang sudah ada tanpa menyalin lagi:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --check
//
// Aturan keras file ini:
//   - hanya Node stdlib, tanpa dependensi, tanpa jaringan;
//   - tidak pernah mengubah vendor/makefun-game.ts;
//   - cap di bawah ini SAMA dengan gate bounty (gate.json): kalau entri
//     melewati cap, program ini gagal di sini — persis seperti penilai.

import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------- konfigurasi

const COMPETITION = 'best-physics-sandbox-game-20261129-0300';
const TITLE = 'Bengkel Gravitasi — physics sandbox game';

// Cap resmi bounty (lihat vendor/makefun-game.ts: gate.json memakai kunci ini).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

const INDEX_HTML_MAX_BYTES = 1024 * 1024;
const SCREENSHOT_MIN = 3;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

// ---------------------------------------------------------------- util kecil

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const checkOnly = process.argv.includes('--check');

function log(msg: string): void {
  console.log(`[bengkel] ${msg}`);
}

function fail(msg: string): never {
  console.error(`[bengkel] GAGAL: ${msg}`);
  process.exit(1);
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  return magic.every((b, i) => bytes[i] === b);
}

function imageKind(bytes: Uint8Array): 'png' | 'jpeg' | null {
  if (startsWith(bytes, PNG_MAGIC)) return 'png';
  if (startsWith(bytes, JPEG_MAGIC)) return 'jpeg';
  return null;
}

/** Daftar semua file di bawah `dir`, path relatif POSIX, urut kode-unit. */
function listFiles(dir: string, base = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, base), { withFileTypes: true })) {
    const rel = base === '' ? entry.name : `${base}/${entry.name}`;
    const full = join(dir, rel);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) fail(`${relative(here, full)}: tautan simbolik tidak diizinkan`);
    if (st.isDirectory()) found.push(...listFiles(dir, rel));
    else if (st.isFile()) found.push(rel);
    else fail(`${relative(here, full)}: bukan file biasa`);
  }
  return found.sort();
}

// ---------------------------------------------------------------- pemeriksaan

function checkRepo(): { gameFiles: string[]; shots: { name: string; bytes: number; kind: string; sha256: string }[] } {
  const gameDir = join(here, 'game');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    fail('game/: tidak ada — game adalah direktori file statis dengan index.html di akarnya');
  }
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml)) fail('game/index.html: tidak ada');
  const indexBytes = statSync(indexHtml).size;
  if (indexBytes > INDEX_HTML_MAX_BYTES) {
    fail(`game/index.html: ${indexBytes} byte, melewati batas ${INDEX_HTML_MAX_BYTES}`);
  }

  const gameFiles = listFiles(gameDir);
  if (gameFiles.length === 0) fail('game/: kosong');
  const gameTotal = gameFiles.reduce((n, f) => n + statSync(join(gameDir, f)).size, 0);
  if (gameFiles.length > CAPS.game_max_files) fail(`game/: ${gameFiles.length} entri, melewati ${CAPS.game_max_files}`);
  if (gameTotal > CAPS.game_max_bytes) fail(`game/: ${gameTotal} byte, melewati ${CAPS.game_max_bytes}`);
  for (const f of gameFiles) {
    if (Buffer.byteLength(f, 'utf8') > CAPS.game_path_max_bytes) fail(`game/${f}: path melewati ${CAPS.game_path_max_bytes} byte`);
  }

  const vendor = join(here, 'vendor', 'makefun-game.ts');
  if (!existsSync(vendor)) fail('vendor/makefun-game.ts: tidak ada — salinan kit wajib ada');

  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    fail('screenshots/: tidak ada — butuh 3 atau 4 render asli game');
  }
  const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shotNames.length < SCREENSHOT_MIN || shotNames.length > CAPS.screenshots.max) {
    fail(`screenshots/: ${shotNames.length} gambar, butuh ${SCREENSHOT_MIN}–${CAPS.screenshots.max}`);
  }
  const shots = shotNames.map((name) => {
    const bytes = readFileSync(join(shotsDir, name));
    const kind = imageKind(bytes);
    if (kind === null) fail(`screenshots/${name}: bukan PNG atau JPEG (cek magic bytes)`);
    if (bytes.length > CAPS.screenshots.max_bytes) {
      fail(`screenshots/${name}: ${bytes.length} byte, melewati ${CAPS.screenshots.max_bytes}`);
    }
    return { name, bytes: bytes.length, kind, sha256: sha256(bytes) };
  });

  log(`repo OK: game/ ${gameFiles.length} file (${gameTotal} byte), index.html ${indexBytes} byte, screenshots ${shots.length} gambar`);
  return { gameFiles, shots };
}

// ---------------------------------------------------------------- penyalinan

function copyTree(src: string, dst: string, label: string): void {
  if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
  log(`${label} disalin ke ${dst}`);
}

// ---------------------------------------------------------------- dossier + manifest

function writeDossier(): { dossierBytes: number; dossierSha: string } {
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    fail(`buildDossier menolak entri: ${err.message}`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  log(`dossier.json ditulis (${dossier.length} byte, sha256 ${sha256(dossier).slice(0, 16)}…)`);
  return { dossierBytes: dossier.length, dossierSha: sha256(dossier) };
}

function writeManifest(gameFiles: string[], shots: { name: string; bytes: number; kind: string; sha256: string }[], dossierSha: string, dossierBytes: number): void {
  const manifest = {
    competition: COMPETITION,
    title: TITLE,
    entry: 'v2-revisi',
    builtAt: new Date().toISOString(),
    node: process.version,
    caps: CAPS,
    game: gameFiles.map((f) => {
      const bytes = readFileSync(join(outDir, 'game', f));
      return { path: `game/${f}`, bytes: bytes.length, sha256: sha256(bytes) };
    }),
    screenshots: shots.map((s) => ({ path: `screenshots/${s.name}`, ...s })),
    dossier: { path: 'dossier.json', bytes: dossierBytes, sha256: dossierSha },
  };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(join(outDir, 'manifest.json'), text);
  log(`manifest.json ditulis (${gameFiles.length} file game + ${shots.length} screenshot)`);
}

/** Bangun ulang dossier dari direktori keluaran dan samakan byte-nya. */
function selfCheck(): void {
  let rebuilt: Uint8Array;
  try {
    rebuilt = buildDossier(outDir, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    fail(`periksa ulang gagal: buildDossier menolak keluaran: ${err.message}`);
  }
  const written = readFileSync(join(outDir, 'dossier.json'));
  if (!written.equals(rebuilt)) {
    fail('periksa ulang gagal: dossier.json tidak sama dengan dossier yang dibangun ulang dari keluaran');
  }
  log('periksa ulang OK: dossier.json sama persis dengan hasil bangun ulang');
}

// ---------------------------------------------------------------- alur utama

const checked = checkRepo();

if (checkOnly) {
  // --check: hanya memastikan keluaran yang sudah ada tetap sah.
  if (!existsSync(join(outDir, 'dossier.json'))) fail(`${outDir}/dossier.json: tidak ada — jalankan tanpa --check dulu`);
  selfCheck();
  log(`selesai (check-only): ${outDir}`);
  process.exit(0);
}

mkdirSync(outDir, { recursive: true });
copyTree(join(here, 'game'), join(outDir, 'game'), 'game/');
copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'), 'screenshots/');
const { dossierBytes, dossierSha } = writeDossier();
writeManifest(checked.gameFiles, checked.shots, dossierSha, dossierBytes);
selfCheck();
log(`selesai: entri "${TITLE}" siap di ${outDir}`);
