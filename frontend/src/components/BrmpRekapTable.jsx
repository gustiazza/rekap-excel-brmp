import { SkeletonRows } from './Skeleton';
import { GapCell, ManualCell } from './RekapTables';
import { fmtNum, fmtPct } from '../utils/format';
import { card, td, th } from '../utils/ui';
import { LEVEL_COLORS, THEME, headStyle } from '../utils/tableTheme';
import { targetLabel } from '../utils/refDate';
import { cleanTyped, isChanged, keyOf } from '../utils/bulkInput';

/*
 * Rekap khusus BRMP Perkebunan: baris Program, RO, Komponen dan Sub-komponen.
 * Pagu Total dan % Target SP2D diinput manual per baris (klik angkanya); kolom lain dari file Akrual / SP2D.
 * manual (opsional): { canEdit(satkerId), edit(spec), history(spec) }
 * bulk (opsional): { on, drafts, set(jenis, kode, teks) }; bila on, sel Pagu Total dan % Target menjadi kolom isian
 */

const dash = <span className="text-slate-400">-</span>;
const money = (v) => (v === null || v === undefined ? dash : fmtNum(v, 2));
const pct = (v) => (v === null || v === undefined ? dash : fmtPct(v));

const hc = `${th} !whitespace-normal !px-3 text-center leading-tight`;
const num = `${td} !px-3 whitespace-nowrap text-center tabular-nums`;

// No, Kode, Uraian, Pagu Total, Pagu Efektif, Realisasi Akrual, % Akrual, Realisasi SP2D, % SP2D, Sisa Anggaran, % Target, Gap
const WIDTHS = [44, 100, 320, 148, 148, 148, 88, 148, 88, 164, 150, 92];
const GREEN_HEAD = headStyle(THEME.green.head);
// Tiga kolom pertama (No, Kode, Uraian) tetap di tempat saat tabel digeser ke samping
const STICKY_EDGE = { boxShadow: '2px 0 0 rgba(148,163,184,0.35)' };
const MIN_WIDTH = WIDTHS.reduce((a, b) => a + b, 0);

// Tampilan tiap tingkat: warna latar, ketebalan huruf, dan menjorok uraian
const LEVEL = {
  PROGRAM: { row: 'font-bold text-slate-900', indent: 0 },
  RO: { row: 'font-semibold text-slate-900', indent: 1 },
  KOMPONEN: { row: 'font-medium text-slate-800', indent: 2 },
  SUBKOMPONEN: { row: 'text-slate-700', indent: 3 },
};

function Message({ children }) {
  return (
    <tr>
      <td colSpan={WIDTHS.length} className={`${td} py-8 text-center text-slate-500`}>
        {children}
      </td>
    </tr>
  );
}

export default function BrmpRekapTable({ data, loading = false, manual, bulk, search = '', refDate }) {
  const satker = data?.satker;
  const top = data?.top;
  const rows = data?.rows ?? [];
  const editable = Boolean(satker && manual?.canEdit(satker.id));
  
  const q = search.trim().toLowerCase();
  const keep = new Set();
  if (q) {
    rows.forEach((r) => {
      if (!`${r.kode} ${r.uraian || ''}`.toLowerCase().includes(q)) return;
      const parts = r.key.split('|');
      for (let n = 1; n <= parts.length; n += 1) keep.add(parts.slice(0, n).join('|'));
    });
  }
  const visible = rows.map((r, i) => ({ r, i })).filter(({ r }) => !q || keep.has(r.key));

  const cell = (row, jenis, kode, value, show, label, current) => {
    if (bulk?.on && editable) {
      const draft = bulk.drafts[keyOf(jenis, kode)];
      const changed = isChanged(draft, value);
      return (
        <input
          type="text"
          inputMode="decimal"
          aria-label={`${label} ${row}`}
          placeholder="Isi"
          value={draft ?? (value === null || value === undefined ? '' : String(Number(value)))}
          onChange={(e) => bulk.set(jenis, kode, cleanTyped(e.target.value))}
          className={`w-full rounded border px-2 py-1 text-center text-sm font-normal tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-amber-300 ${
            changed ? 'border-amber-400 bg-amber-50' : 'border-slate-300 bg-white'
          }`}
        />
      );
    }
    return (
    <ManualCell
      value={value}
      show={show}
      editable={editable}
      onEdit={manual && (() => manual.edit({ satkerId: satker.id, jenis, kode, label: `${label} ${row}`, current }))}
      onHistory={manual && (() => manual.history({ satkerId: satker.id, jenis, kode, label: `${label[0].toUpperCase()}${label.slice(1)} ${row}` }))}
    />
    );
  };

  return (
    <div className={`${card} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed divide-y divide-slate-100" style={{ minWidth: MIN_WIDTH }}>
          <colgroup>
            {WIDTHS.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>

          <thead>
            <tr>
              <th className={`${hc} sticky left-0 z-20`} style={GREEN_HEAD}>No</th>
              <th className={`${th} sticky left-[44px] z-20 text-left`} style={GREEN_HEAD}>Kode</th>
              <th className={`${th} sticky left-[144px] z-20 text-left`} style={{ ...GREEN_HEAD, ...STICKY_EDGE }}>Program / RO / Komponen / Sub Komponen</th>
              <th className={hc} style={GREEN_HEAD}>Pagu Total (Rp)</th>
              <th className={hc} style={GREEN_HEAD}>Pagu Efektif (Rp)</th>
              <th className={hc} style={GREEN_HEAD}>Realisasi Akrual (Rp)</th>
              <th className={hc} style={GREEN_HEAD}>% Akrual</th>
              <th className={hc} style={GREEN_HEAD}>Realisasi SP2D (Rp)</th>
              <th className={hc} style={GREEN_HEAD}>% SP2D</th>
              <th className={hc} style={GREEN_HEAD}>Sisa Anggaran dari Realisasi Akrual (Rp)</th>
              <th className={hc} style={GREEN_HEAD}>{targetLabel(refDate)}</th>
              <th className={hc} style={GREEN_HEAD}>Gap</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {loading && <SkeletonRows rows={6} cols={WIDTHS.length} />}

            {!loading && !satker && <Message>Satker "BRMP Perkebunan" belum ada di daftar satker.</Message>}

            {!loading && satker && rows.length === 0 && (
              <Message>Belum ada file Akrual atau SP2D BRMP Perkebunan pada rentang tanggal ini.</Message>
            )}

            {!loading && satker && rows.length > 0 && visible.length === 0 && (
              <Message>Tidak ada baris yang cocok dengan "{search.trim()}".</Message>
            )}

            {/* BARIS JUDUL: TOTAL SATKER (angka sama dengan tabel Rekap per satker) */}
            {!loading && satker && top && rows.length > 0 && (
              <tr className="font-semibold text-slate-900" style={{ backgroundColor: THEME.green.total }}>
                <td className={`${td} sticky left-0 z-10 text-left`} colSpan={3} style={{ backgroundColor: THEME.green.total, ...STICKY_EDGE }}>
                  {satker.name}
                </td>
                <td className={num}>
                  {cell(satker.name, 'PAGU_SATKER', '', top.pagu_total, (v) => fmtNum(v, 2), 'pagu total', top.pagu_total)}
                </td>
                <td className={num}>{money(top.pagu_efektif)}</td>
                <td className={num}>{money(top.realisasi_akrual)}</td>
                <td className={num}>{pct(top.persentase_akrual)}</td>
                <td className={num}>{money(top.realisasi_sp2d)}</td>
                <td className={num}>{pct(top.persentase_sp2d)}</td>
                <td className={num}>{money(top.sisa_anggaran)}</td>
                <td className={num}>
                  {cell(satker.name, 'TARGET_SP2D', '', top.target_sp2d, (v) => fmtPct(v), '% target SP2D', top.target_sp2d)}
                </td>
                <td className={num}>
                  <GapCell value={top.gap} />
                </td>
              </tr>
            )}

            {!loading &&
              satker &&
              visible.map(({ r, i }) => {
                const lv = LEVEL[r.level] || LEVEL.SUBKOMPONEN;
                const bg = LEVEL_COLORS[r.level] || LEVEL_COLORS.SUBKOMPONEN;
                return (
                  <tr key={`${r.key}-${i}`} className={lv.row} style={{ backgroundColor: bg }}>
                    <td className={`${td} sticky left-0 z-10 text-center font-normal text-slate-500`} style={{ backgroundColor: bg }}>{i + 1}</td>
                    <td className={`${td} sticky left-[44px] z-10 text-left whitespace-nowrap`} style={{ backgroundColor: bg }}>{r.kode}</td>
                    <td className={`${td} sticky left-[144px] z-10 text-left`} style={{ paddingLeft: 16 + lv.indent * 16, backgroundColor: bg, ...STICKY_EDGE }}>
                      {r.uraian}
                    </td>
                    <td className={num}>
                      {cell(r.uraian, 'PAGU_REKAP', r.key, r.pagu_total, (v) => fmtNum(v, 2), 'pagu total', r.pagu_total)}
                    </td>
                    <td className={num}>{money(r.pagu_efektif)}</td>
                    <td className={num}>{money(r.realisasi_akrual)}</td>
                    <td className={num}>{pct(r.persentase_akrual)}</td>
                    <td className={num}>{money(r.realisasi_sp2d)}</td>
                    <td className={num}>{pct(r.persentase_sp2d)}</td>
                    <td className={num}>{money(r.sisa_anggaran)}</td>
                    <td className={num}>
                      {cell(r.uraian, 'TARGET_REKAP', r.key, r.target_sp2d, (v) => fmtPct(v), '% target SP2D', r.target_sp2d)}
                    </td>
                    <td className={num}>
                      <GapCell value={r.gap} />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}