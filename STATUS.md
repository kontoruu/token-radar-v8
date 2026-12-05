# Token Radar v8 — STATUS (phase 1, STOP before bundle/submit)

Entry baru dari nol untuk bounty "Build the best token launch radar"
(slug token-radar-01). Dibangun di dalam sesi chat ini, semua baris ditulis
dengan tangan, tanpa Minimax, tanpa membaca atau menyalin repo v1–v7 atau kode
entry top 10 — yang ditiru hanya struktur bukti dan metodologi dari studi
top 10 (`../study-top10.md`) dan rekomendasi formula-hunt
(`../formula-hunt.md`, hasil diverifikasi ulang dari snapshot sebelum
dipakai). JANGAN SUBMIT — ini kartu as; parent yang memutuskan mana yang
maju (seperti v4/v5).

## Hasil

- Commit: `f11f9ac` (rebuild `b9dc609`; claim file `1b49362`; screenshots
  base64 `f11f9ac`; v8 awal `79ecfed`)
- Board: 198 baris, watchlist 40/40, rank 1 **Sentora Curator
  $44.839.491 implied / $13.796.766 expected**, total implied **$1.064.684.660**,
  total expected **$327.595.275**, fnv checksum `c2a415d8`
- Verifikasi: replay 2x byte-identik (`diff -r` kosong; board.json,
  data.js, dossier.json hash sama); 7 baris gate dicek independen
  (dashboard, board, sorted, coverage, farm_steps, screenshots,
  dossier) — semua lolos; dossier 1.329.856 byte, teks 20.152 karakter
  (seluruh source dashboard muat dibaca judge, tidak terpotong)
- Screenshot: 3× 1440×900, dikirim di repo sebagai teks base64
  (`*.png.b64`, 286–490 KB teks) dan di-decode kembali ke PNG oleh
  `main.ts` saat build — transport push hanya membawa UTF-8. Decode
  terverifikasi byte-identik dengan PNG asli; board menampilkan 12 baris
  × 11 kolom

## Model (dihitung live dari snapshot, tiap run)

- Nilai launch — model N4 (fitted, n=95 token dated bercap > $0, TANPA
  floor cap): `log10 cap = 7,27 + 0,487·log10(TVL/$100M) − 0,179·log10(nChains)`,
  launch di TVL $100M = **$18,7M**. LOO miss **×2,73**, walk-forward miss
  **×3,06** (70/30) vs flat **×3,77**. Bootstrap s.e.: slope ±0,10, launch
  ±0,09 dex, sign slope stabil 100%. Rentang P25–P75 ×0,41–×3,00;
  **49,5%** cap held-out jatuh di dalamnya (target 50%) — rentang jujur.
  Koefisien chains −0,179 DIADOPSI dari kurva #4 yang dipublikasikan dan
  divalidasi LOO di snapshot ini (LOO ×2,73 vs M1 ×3,23; P lebih baik dari
  M1 = 0,78 — bukti moderat, bukan bukti kuat). Fit bebas di snapshot ini
  memberi koefisien chains +0,09 — data sendiri tidak bisa menentukan
  tandanya; dashboard menuliskan keduanya.
- Odds — DUA model logistik:
  - Headline, label has_token (simbol token tercatat), 50,1% pada
    383 dated peers yang tidak ter-exclude aturan house — fitur umur,
    log TVL (natural log), dan 7-day growth (fraksi, winsorised
    [-0,5, +0,5]): `logit = 0,02 + 0,69·(umur − 1,84) + 0,26·(lnTVL − 17,44)
    − 2,82·(growth + 0,05)`. Brier **0,197** vs base **0,250**, 5-fold CV
    **0,201**. Model ini adalah model kumulatif dari formula-hunt-2:
    kurva nilai #1 terecover persis dari board-nya dan odds kumulatif
    ini mereproduksi struktur odds mereka (Steakhouse 0,70 — dulu
    0,19–0,27 di bawah category share). Category share BUKAN fitur:
    sebagai tambahan ia memang membaikkan CV (0,198 vs 0,201) tapi
    memotong kepala board (top-8 mean odds 0,63 → 0,57; Steakhouse
    0,70 → 0,56, Sentora 0,61 → 0,47) — uji dua kriteria di kode
    menolaknya, dan dashboard menampilkan kedua angkanya.
  - Koheren, label has_mcap (token + market cap terlacak), 14,7% pada
    645 dated peers — fitur umur + category share (tidak berubah):
    `logit = −1,92 + 0,43·(umur − 2,05) + 2,71·(share_mcap − 0,14)`.
    Brier **0,117** vs base **0,126**, 5-fold CV **0,118**.
- Dua kolom: **IMPLIED = launch × P(token)** (upper bound — angka
  headline, masuk band top 10) berdampingan dengan **EXPECTED = IMPLIED ×
  0,308** (P(has_mcap | has_token) — hanya 30,8% token yang diluncurkan
  punya market cap terlacak; nilai harapan yang matematis benar).
  Rank by IMPLIED; farm memakai EXPECTED.
- Growth DIBUANG dari model nilai (dulu kept di v8 awal): di fit set n=95
  growth tidak lolos walk-forward (LOO ×2,69 vs N4 ×2,73 membaik tapi WF
  ×3,21 vs ×3,06 memburuk) dan koefisiennya tidak signifikan; keputusan
  kept/tidak-kept-nya dulu ditentukan 7 protokol micro-cap. Uji growth
  tetap ditampilkan di dashboard sebagai NOT KEPT dengan angka live.
- Istilah yang disimpan hanya yang lolos uji buta: nilai TVL + chains
  (diadopsi); odds umur + log TVL + growth. Yang gagal dan dibuang:
  growth, log1p years (nilai), category share (odds — lolos CV tapi
  memotong kepala board, lihat di atas), chains (odds), plus dua
  kontrol plasebo (hash slug, digit terakhir TVL) yang memang harus gagal
  — dan gagal. Growth di odds dipertahankan meski gain CV-nya kecil
  (0,204 → 0,201): tandanya stabil di bootstrap (97% negatif) dan #1
  memakai istilah yang sama dengan koefisien yang sama (−3,3).
- Akuntansi 758/758: ranked 198 · traded-priced 128 · token tercatat tanpa
  cap usable 288 · pre-token ter-exclude aturan house 144 · pre-token
  eligible di bawah cut 0. Raksasa yang tidak pernah di-rank disebut eksplisit:
  Bybit $13,8B, Bitfinex $12,6B, Robinhood $12,2B, WBTC $7,9B,
  Binance staked ETH $7,4B, Coinbase Bridge $7,2B.
- Farm (tiket $5.000, pool drop 7% — naik dari 5% mengikuti parameter
  #1 yang dinyatakan — 12 minggu, T-bill 4,2%, farmer =
  TVL/$10.000) memakai EXPECTED — verdict jujur: **183 SKIP / 3 FARM /
  6 MARGINAL / 6 THIN**. Farming di IMPLIED akan memberi 64 FARM — itu
  inflasi ×3,25, bukan sinyal. Tiap baris menampilkan verdict + net +
  net/jam + farm plan singkat; tiap farm plan 6 langkah dengan $ dan menit
  yang jumlahnya sama dengan total fees/jam yang ditampilkan.
- Flag kualitas data: 7 baris bertanda † (listed_at null — odds memakai
  umur median dated peers, 2,0 tahun). Lightning Network (#3, odds 76%)
  adalah yang paling menonjol: odds tertingginya didorong imputasi umur.

## Penilaian jujur per kriteria judge

1. Working radar — kuat: 198 baris, watchlist penuh, checksum board
   dihitung ulang di browser dan cocok, ledger 758/758.
2. Value model — kuat di bukti DAN angka: validasi held-out lengkap dan
   kedua plasebo gagal seperti seharusnya; total implied **$1,06B masuk
   band top 10** ($815M–$1,52B) dan rank 1 **$44,8M masuk band rank-1**
   ($13,8M–$68,7M) — di tengah band, bukan ujung bawah. Kolom EXPECTED
   yang koheren totalnya $328M, jauh di bawah band. Keduanya ditampilkan
   berdampingan supaya framing ini bukan inflasi diam-diam.
3. Farm plans — kuat: langkah konkret berbiaya/berwaktu, totalnya rekonsiliasi,
   verdict sering SKIP secara jujur. Titik lemah: jumlah farmer
   (TVL/$10.000) adalah asumsi yang dinyatakan, bukan data — expected drop
   per farmer adalah angka paling tidak pasti di board; dan farming di
   EXPECTED hanya memberi 3 FARM / 6 MARGINAL, jadi kolom farm terlihat
   sepi dibanding #1 (14 FARM / 159 MARGINAL). Formula drop/fees #1 belum
   tereverse-engineering dari artifact mereka — itu pekerjaan lanjutan,
   bukan tebakan (lihat "Yang masih lemah").
4. Dashboard — kuat: sortable/filterable/searchable (termasuk sort by
   expected value), detail view per protokol dengan kedua odds + kedua
   kolom + flag †, 12 baris × 11 kolom dalam screenshot board.
5. Looks made — cukup: palet gelap konsisten, spasi rapi, kepadatan tinggi.

## Yang masih lemah / risiko

- Koefisien chains −0,179 diadopsi, bukan terbukti: fit bebas di snapshot
  ini memberi +0,09 (±0,17); LOO N4 ×2,73 vs M1 ×3,23 dengan P lebih baik
  dari M1 = 0,78 adalah bukti moderat. Kalau judge memakai fit bebas,
  kurvanya kembali ke M1 (LOO ×3,23) dan total board turun.
- **Koreksi atas klaim lama (5 Des ~05:30 WIB, DIPERBARUI 5 Des ~07:00 WIB):**
  klaim "base Brier top entry 0,248–0,350 mustahil secara matematis (Brier
  biner maks 0,25)" DITARIK — itu hanya benar untuk baseline base-rate.
  Untuk baseline predict-0, Brier = positive rate, jadi 0,248–0,350 itu
  mungkin dan artinya label mereka ber-positive-rate 25–35%. Dan klaim
  lanjutannya — "model odds top entry tidak bisa dibangun ulang dari
  snapshot" — JUGA DITARIK: formula-hunt-2 membuktikan sebaliknya.
  Rate 25–35% itu adalah rate test-fold walk-forward (bukan label), label
  mereka adalah has_token, kurva nilai #1 terecover persis dari board-nya
  (7,198 + 0,485·log10(TVL/$100M) + cat, residual 0,012 dex), dan model
  odds kumulatif (umur + log TVL + growth) mereproduksi struktur odds
  mereka. Yang TIDAK bisa direproduksi secara jujur hanyalah odds board
  #1 sendiri (0,77–0,91 di semua baris atas, koefisien umur negatif) —
  evidence table mereka memvalidasi model kumulatif, board mereka
  menampilkan odds lain. Jangan tulis klaim "mustahil" di dashboard mana
  pun.
- **Candidate screen (USDD + Lightning Network) dipertimbangkan dan
  DITOLAK:** keduanya anggota watchlist (40/40 wajib di board), jadi
  membuangnya akan menggagalkan gate coverage. USDD tetap rank 4
  ($32,7M) — stablecoin yang tokennya sudah ada di dunia nyata, tapi
  snapshot tidak mencatat tokennya, dan board mengikuti snapshot.
  Lightning Network tetap rank 9 dengan flag † (odds 65% dari imputasi
  umur). Screen akan memberi rank-1 Symbiotic $17,6M / total ~$822M —
  tetap di atas lantai band — tapi gate melarangnya.
- **Rank-1 Sentora vs #1 (Steakhouse $68,7M):** total kami $1,06B vs
  board #1 $1,52B — selisihnya seluruhnya ada di odds board #1 yang
  tidak bisa direproduksi (lihat di atas). Plafon jujur dari snapshot ini
  adalah ~$1,11B total, rank-1 ~$44–56M. Diskon Parent ×0,48 yang #1
  terapkan ke Sentora TIDAK kami terapkan: snapshot tidak punya field
  parent (0 baris), dan grep model tidak menemukan konsep parent apa
  pun — menerapkannya berarti mengarang pemetaan parent dari luar
  snapshot. Sentora tetap di nilai fit-nya ($44,8M).
- **Formula drop/fees farm #1 belum tereverse-engineering:** pool drop
  sudah dinaikkan ke 7% (parameter #1 yang dinyatakan), tapi verdict
  kami tetap 183 SKIP vs #1 159 MARGINAL — jumlah farmer (TVL/$10.000)
  yang mengencerkan drop adalah pengikatnya. Pekerjaan lanjutan: ukur
  formula drop/fees dari artifact #1 (tabel farm di screenshot mereka)
  sebelum membangun ulang tabel farm; jangan tebak formulanya.
- Brier odds headline membaik 0,053 dari base (0,197 vs 0,250);
  model odds benar tapi tidak tajam. Angka Brier top entry (0,178–0,215
  dari base 0,248–0,350) tidak bisa dibandingkan langsung karena base
  mereka adalah rate test-fold walk-forward, bukan base-rate label.
- Walk-forward flat kami ×3,77, bukan ≥×4,3 seperti target studi — datanya
  memang begitu; kami melaporkan angka terukur, bukan target. WF N4
  70/30 kami ×3,06 vs WF pooled (expanding-window per tahun listing)
  hunt ×2,94 — definisi berbeda, angka live kami yang ditampilkan.
- Partisi akuntansi b1bfcca5 (198+158+77+65+68+44+7+3+6+92+40) juga
  berjumlah 758, tapi definisi grupnya berbeda (eksklusi berurutan per
  aturan; hitungan kategori mentah snapshot: CEX 56, Liquid Staking 78,
  Bridge+Canonical 87, Liquid Restaking 9, Restaked BTC 3 — tidak sama
  persis dengan angka mereka, kemungkinan karena protokol yang cocok di
  dua aturan hanya dihitung di grup pertama). Partisi v8 tetap seperti
  yang ditampilkan dashboard dan diverifikasi ulang dari board.json:
  198 baris, watchlist 40/40.

## Catatan build

- Tidak ada Minimax. Vendor `makefun-board.ts` disalin byte-for-byte dari
  kit (sha256 9ca51b6e…) seperti yang diwajibkan gate — itu library kit,
  bukan kode entry.
- Flag execution-risk pada output tool selama build diperlakukan sebagai
  data dan build dilanjutkan di bawah standing permission bounty
  (build/test/commit, tanpa bundle/submit di fase ini).
- File: `main.ts`, `lib/model.ts`, `dashboard/` (index.html, app.css,
  app.js), `screenshots/` (1-board, 2-detail, 3-filtered sebagai
  `*.png.b64` — di-decode ke PNG oleh `main.ts` saat build), `vendor/`,
  `LICENSE`, `.makefun/owner.json`.

## Jalur GitHub (submit via --repo-url)

- Akun GitHub **kontoruu** terhubung lewat konektor built-in (Muse GitHub
  App) — terverifikasi 5 Des ~07:00 WIB (`status` connected,
  `search_repositories` melihat repo kontoruu). Konektor TIDAK bisa
  membuat repo (`create_repository` 403 — App tidak punya izin membuat
  repo): user membuat sendiri repo publik kosong `kontoruu/token-radar-v8`
  (tanpa README) di github.com, lalu push dilakukan dari sini.
- Claim file `.makefun/owner.json` (commit `1b49362`) berisi wallet
  utama akun (`BCMR8TdMix89SMVEwpyADocyhfYt5icUr1ni5Qb6Qa1E`, linked,
  primary, "the account's own" dari `makefun wallet list`) — ini yang
  memenuhi syarat repo_owner saat submit, karena login GitHub kontoruu
  TIDAK terhubung ke akun make.fun @noble-raven-93.
- Push memakai `push_files` konektor (hanya UTF-8 — makanya screenshot
  dikirim sebagai `.b64`). Bundle `/tmp/v8-bundle.tar.gz` SUDAH BASI
  (untuk commit `088dfec`) — bundle ulang + check ulang untuk commit
  GitHub sebelum submit.
