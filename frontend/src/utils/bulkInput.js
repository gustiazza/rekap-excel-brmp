// Isi massal Rekap BRMP Perkebunan: nilai yang diketik ditahan di halaman (draft) sampai tombol "Simpan Semua" ditekan.

// Teks isian -> angka; NaN bila kosong atau bukan angka. Koma dianggap pemisah desimal.
export const parseNum = (s) => {
  const t = String(s ?? '').trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
};

// Hanya angka dan satu pemisah desimal
export const cleanTyped = (s) => {
  const t = String(s).replace(/[^0-9.,]/g, '');
  const i = t.search(/[.,]/);
  return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/[.,]/g, '');
};

export const keyOf = (jenis, kode = '') => `${jenis}|${kode}`;
export const splitKey = (key) => {
  const i = key.indexOf('|');
  return { jenis: key.slice(0, i), kode: key.slice(i + 1) };
};

// Draft dianggap perubahan bila berisi angka yang berbeda dari nilai sekarang. Isian kosong = tidak diubah.
export const isChanged = (draft, current) => {
  if (draft === undefined) return false;
  const n = parseNum(draft);
  if (!Number.isFinite(n)) return false;
  return current === null || current === undefined || Number(current) !== n;
};

// Nilai sekarang untuk satu kunci, dari data rekap BRMP
export const currentOf = (brmp, jenis, kode) => {
  if (jenis === 'PAGU_SATKER') return brmp?.top?.pagu_total;
  if (jenis === 'TARGET_SP2D') return brmp?.top?.target_sp2d;
  const r = (brmp?.rows || []).find((x) => x.key === kode);
  return jenis === 'PAGU_REKAP' ? r?.pagu_total : r?.target_sp2d;
};

// Daftar perubahan yang akan dikirim ke server
export const buildItems = (drafts, brmp) =>
  Object.entries(drafts)
    .map(([key, draft]) => ({ ...splitKey(key), draft }))
    .filter((d) => isChanged(d.draft, currentOf(brmp, d.jenis, d.kode)))
    .map((d) => ({ jenis: d.jenis, kode: d.kode, nilai: parseNum(d.draft) }));