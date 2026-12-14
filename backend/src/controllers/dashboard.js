const asyncHandler = require('../utils/asyncHandler');
const prisma = require('../prisma/client');
const HttpError = require('../utils/httpError');
const { dateRange } = require('../utils/query');
const { brmpRekap } = require('../services/brmpRekap');
const { satkerTotals, programTotals, belanjaTotals, belanjaPerSatker } = require('../services/rekapSummary');

// Dashboard = ringkasan hasil rekap: upload terbaru tiap satker per kategori (Akrual dan SP2D),
// dalam rentang tanggal upload yang dipilih. Semua pengguna melihat data seluruh satker.
exports.get = asyncHandler(async (req, res) => {
  const range = dateRange(req.query.date_from, req.query.date_to);
  // Opsional: batasi ke satu satker (dipakai halaman Pelaporan). lite=1 melewati rekap program/belanja.
  const sid = Number(req.query.satker_id);
  const satkerId = Number.isInteger(sid) && sid > 0 ? sid : undefined;
  const lite = req.query.lite === '1';
  // ctx: data dasar (satker, upload terbaru, input manual) dimuat sekali dan dipakai bersama oleh semua fungsi di bawah
  const opts = { satkerId, range, dateTo: req.query.date_to, ctx: {} };

  const [satker, per_program, per_belanja, belanja_akrual, belanja_sp2d, latest] = await Promise.all([
    satkerTotals(opts),
    lite ? null : programTotals(opts),
    lite ? null : belanjaTotals(opts),
    belanjaPerSatker({ ...opts, kategori: 'AKRUAL' }),
    belanjaPerSatker({ ...opts, kategori: 'SP2D' }),
    // Tanggal unggah terbaru dari seluruh satker (WIB), dipakai untuk aturan Download PDF 1
    prisma.$queryRaw`
      SELECT to_char(MAX(uploaded_at) AT TIME ZONE 'UTC' + interval '7 hours', 'YYYY-MM-DD') AS d
      FROM uploads WHERE upload_status IN ('SUCCESS', 'PARTIAL') AND satker_id IS NOT NULL`,
  ]);

  res.json({
    role: req.user.role,
    ref: satker.ref,
    latest_upload_date: latest?.[0]?.d || null,
    totals: satker.total,
    per_satker: satker.rows,
    per_program,
    per_belanja,
    belanja_akrual,
    belanja_sp2d,
  });
});

// Rekap per program dan per belanja untuk SATU satker (dipakai agar pagu total dapat diubah langsung di tabel).
exports.group = asyncHandler(async (req, res) => {
  const satkerId = Number(req.query.satker_id);
  if (!Number.isInteger(satkerId) || satkerId <= 0) throw new HttpError(400, 'Satker tidak valid.');
  const range = dateRange(req.query.date_from, req.query.date_to);
  const opts = { satkerId, range, dateTo: req.query.date_to, ctx: {} };

  const [per_program, per_belanja] = await Promise.all([programTotals(opts), belanjaTotals(opts)]);
  res.json({ satker_id: satkerId, per_program, per_belanja });
});

// Rekap khusus BRMP Perkebunan (Program, RO, Komponen, Sub-komponen), mengikuti filter tanggal.
exports.brmp = asyncHandler(async (req, res) => {
  const range = dateRange(req.query.date_from, req.query.date_to);
  const data = await brmpRekap({ range, dateTo: req.query.date_to });
  // Hanya Admin dan pengguna satker BRMP Perkebunan
  if (req.user.role !== 'ADMIN' && (!data.satker || req.user.satker_id !== data.satker.id)) {
    throw new HttpError(403, 'Rekap ini hanya untuk satker BRMP Perkebunan.');
  }
  res.json(data);
});