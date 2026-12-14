import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { fmtPct, fmtRpShort } from '../utils/format';
import { longDate } from '../utils/refDate';
import { btnGhost, btnPrimary, card, input } from '../utils/ui';
import { Skeleton } from '../components/Skeleton';
import DatePicker from '../components/DatePicker';
import { BelanjaMatrixTable, RekapSection, SatkerRekapTable } from '../components/RekapTables';
import BrmpRekapTable from '../components/BrmpRekapTable';
import SatkerChart from '../components/SatkerChart';
import GroupChart from '../components/GroupChart';

/* ------------------------------------------------------------------ */
/* IKON                                                                */
/* ------------------------------------------------------------------ */

function Icon({ type, className = 'h-5 w-5' }) {
  const props = {
    className,
    fill: 'none',
    viewBox: '0 0 24 24',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  if (type === 'wallet') {
    return (
      <svg {...props}>
        <path d="M20 12V8a2 2 0 0 0-2-2H5a2 2 0 0 1 0-4h13" />
        <path d="M3 5v14a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4" />
        <path d="M17 12h5v4h-5a2 2 0 0 1 0-4z" />
      </svg>
    );
  }

  if (type === 'check') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </svg>
    );
  }

  if (type === 'percent') {
    return (
      <svg {...props}>
        <path d="M19 5 5 19" />
        <circle cx="7" cy="7" r="2.5" />
        <circle cx="17" cy="17" r="2.5" />
      </svg>
    );
  }

  if (type === 'building') {
    return (
      <svg {...props}>
        <path d="M3 21h18" />
        <path d="M5 21V7l7-4 7 4v14" />
        <path d="M9 21v-6h6v6" />
      </svg>
    );
  }

  if (type === 'upload') {
    return (
      <svg {...props}>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M5 20h14" />
      </svg>
    );
  }

  if (type === 'arrow') {
    return (
      <svg {...props}>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    );
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* KARTU STATISTIK                                                     */
/* ------------------------------------------------------------------ */

function DashboardStat({ label, value, icon, description, accent = 'navy', loading = false }) {
  const iconClass =
    accent === 'gold'
      ? 'bg-amber-50 text-amber-600 ring-amber-100'
      : 'bg-slate-100 text-slate-700 ring-slate-200';

  return (
    <div
      className={`${card} relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>

          <p className="mt-2 truncate text-3xl font-bold tracking-tight text-slate-900">
            {loading ? <Skeleton as="span" className="h-9 w-24" /> : value}
          </p>

          {description && <p className="mt-1.5 text-xs text-slate-400">{description}</p>}
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${iconClass}`}>
          <Icon type={icon} className="h-5 w-5" />
        </div>
      </div>

      <div className={`absolute bottom-0 left-0 h-1 w-full ${accent === 'gold' ? 'bg-amber-400' : 'bg-slate-700'}`} />
    </div>
  );
}


/* ------------------------------------------------------------------ */
/* HALAMAN                                                             */
/* ------------------------------------------------------------------ */

const EMPTY_FILTER = { date_from: '', date_to: '' };

// Dashboard hanya menampilkan data. Pengisian Pagu Total dan % Target SP2D dilakukan di halaman Pelaporan.
export default function Dashboard() {
  const { user } = useAuth();

  const [filters, setFilters] = useState(EMPTY_FILTER);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [brmp, setBrmp] = useState(null); // rekap khusus BRMP Perkebunan
  const [brmpPdfBusy, setBrmpPdfBusy] = useState(false);
  const [brmpSearch, setBrmpSearch] = useState('');

  // Rekap BRMP Perkebunan hanya untuk Administrator dan pengguna satker BRMP Perkebunan
  const isAdmin = user.role === 'ADMIN';
  const showBrmp = isAdmin || (user.satker?.name || '').trim().toLowerCase() === 'brmp perkebunan';

  const loading = !data;

  // Filter tanggal memuat ulang seluruh rekap; tabel lama tetap tampil (redup) selama memuat
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let alive = true;
    setRefreshing(true);
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));

    api
      .get('/dashboard', { params })
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        setError('');
      })
      .catch((e) => alive && setError(errMsg(e)))
      .finally(() => alive && setRefreshing(false));

    return () => {
      alive = false;
    };
  }, [filters]);

  // Rekap khusus BRMP Perkebunan mengikuti filter tanggal
  useEffect(() => {
    if (!showBrmp) return undefined;
    let alive = true;
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    api
      .get('/dashboard/brmp', { params })
      .then((r) => alive && setBrmp(r.data))
      .catch((e) => alive && setError(errMsg(e)));
    return () => {
      alive = false;
    };
  }, [showBrmp, filters]);

  const setFilter = (key, value) =>
    setFilters((f) => {
      const next = { ...f, [key]: value };

      // Rentang tanggal tidak boleh terbalik
      if (next.date_from && next.date_to && next.date_from > next.date_to) {
        if (key === 'date_from') next.date_to = '';
        else next.date_from = '';
      }
      return next;
    });

  if (error && !data) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  }

  const totals = data?.totals;
  const filtered = Boolean(filters.date_from || filters.date_to);

  // PDF 1 hanya boleh diunduh bila "Sampai tanggal" sama dengan tanggal unggah terbaru (dari seluruh satker)
  const latestDate = data?.latest_upload_date || null;
  const pdfAllowed = Boolean(latestDate) && filters.date_to === latestDate;

  const downloadBrmpPdf = async () => {
    if (!brmp || brmpPdfBusy) return;
    setBrmpPdfBusy(true);
    try {
      const { downloadBrmpPdf: build } = await import('../utils/pdfRekap');
      await build(brmp);
    } catch (e) {
      setError('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setBrmpPdfBusy(false);
    }
  };

  // PDF mengikuti data yang sedang tampil (filter tanggal ikut berlaku)
  const downloadPdf = async () => {
    if (!data || pdfBusy || !pdfAllowed) return;
    setPdfBusy(true);
    try {
      const { downloadRekapPdf } = await import('../utils/pdfRekap');
      await downloadRekapPdf(data);
    } catch (e) {
      setError('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setPdfBusy(false);
    }
  };

  const statCards = [
    {
      label: 'Pagu Total',
      icon: 'building',
      description: 'Dari seluruh satker',
      value: fmtRpShort(totals?.pagu_total),
    },
    {
      label: 'Pagu Efektif',
      icon: 'wallet',
      accent: 'gold',
      description: 'Dari seluruh satker',
      value: fmtRpShort(totals?.pagu_efektif),
    },
    {
      label: 'Realisasi Akrual',
      icon: 'check',
      description: `${fmtPct(totals?.persentase_akrual)} dari pagu efektif`,
      value: fmtRpShort(totals?.realisasi_akrual),
    },
    {
      label: 'Realisasi SP2D',
      icon: 'percent',
      accent: 'gold',
      description: `${fmtPct(totals?.persentase_sp2d)} dari pagu efektif`,
      value: fmtRpShort(totals?.realisasi_sp2d),
    },
  ];

  return (
    <div className="space-y-7" aria-busy={loading || refreshing}>
      {/* HEADER */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Realisasi Anggaran Lingkup BRMP Perkebunan</h1>

          <p className="mt-1 text-sm text-slate-500">
            Selamat datang kembali, <span className="font-medium text-slate-700">{user.name}</span>
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={`${btnGhost} h-11 px-5`}
              onClick={downloadPdf}
              disabled={loading || pdfBusy || !pdfAllowed}
              title={pdfAllowed ? 'Unduh rekap dalam bentuk PDF' : 'Pilih Sampai tanggal sesuai tanggal unggah terbaru'}
            >
              {pdfBusy ? 'Membuat PDF…' : 'Unduh PDF'}
            </button>

            <Link to="/upload" className={`${btnPrimary} h-11 px-5 shadow-sm`}>
              <Icon type="upload" className="h-4 w-4" />
              Unggah File
            </Link>
          </div>

          {!loading && (
            <p className={`max-w-sm text-xs sm:text-right ${pdfAllowed ? 'text-emerald-700' : 'text-slate-500'}`}>
              {!latestDate ? (
                'Belum ada file yang diunggah.'
              ) : pdfAllowed ? (
                `Tanggal sesuai unggahan terbaru (${longDate(latestDate)}). PDF siap diunduh.`
              ) : (
                <>
                  PDF hanya dapat diunduh jika filter <span className="font-medium">Sampai tanggal</span> sama dengan tanggal unggah
                  terbaru ({longDate(latestDate)}).{' '}
                  <button type="button" className="font-semibold text-slate-800 underline" onClick={() => setFilter('date_to', latestDate)}>
                    Pilih tanggal ini
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </section>

      {/* FILTER TANGGAL */}
      <section className={`${card} flex flex-wrap items-center gap-3 p-4`}>
        <p className="mr-auto text-sm text-slate-500">
          {filtered
            ? 'Menampilkan file terbaru tiap satker pada rentang tanggal unggahan ini.'
            : 'Menampilkan file terbaru tiap satker. Pilih tanggal untuk melihat kondisi pada waktu tertentu.'}
        </p>

        <DatePicker
          className="w-full sm:w-44"
          ariaLabel="Dari tanggal"
          placeholder="Dari tanggal"
          value={filters.date_from}
          max={filters.date_to || undefined}
          onChange={(v) => setFilter('date_from', v)}
        />

        <DatePicker
          className="w-full sm:w-44"
          ariaLabel="Sampai tanggal"
          placeholder="Sampai tanggal"
          align="right"
          value={filters.date_to}
          min={filters.date_from || undefined}
          onChange={(v) => setFilter('date_to', v)}
        />

        {filtered && (
          <button type="button" className={btnGhost} onClick={() => setFilters(EMPTY_FILTER)}>
            Atur ulang
          </button>
        )}
      </section>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* STATISTIK */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((c) => (
          <DashboardStat key={c.label} {...c} loading={loading} />
        ))}
      </section>

      <div className={`space-y-7 transition-opacity ${refreshing && !loading ? 'opacity-60' : ''}`}>
        {/* REKAP PER SATKER */}
        <RekapSection
          title="Rekap per Satker"
          subtitle="Pagu efektif dan realisasi Akrual maupun SP2D berdasarkan file terbaru yang diunggah."
        >
          <SatkerRekapTable rows={data?.per_satker} total={data?.totals} loading={loading} refDate={data?.ref} />
        </RekapSection>

        {/* GRAFIK PERBANDINGAN PER SATKER */}
        <RekapSection
          title="Perbandingan Realisasi terhadap Target"
          subtitle="Pagu efektif dan realisasi Akrual maupun SP2D berdasarkan file terbaru yang diunggah."
        >
          <SatkerChart rows={data?.per_satker} loading={loading} />
        </RekapSection>

        {/* REALISASI AKRUAL PER SATKER PER JENIS BELANJA */}
        <RekapSection
          title="Realisasi Akrual per Satker per Jenis Belanja"
          subtitle="Pagu efektif dan realisasi Akrual berdasarkan file terbaru yang diunggah."
        >
          <BelanjaMatrixTable kategori="AKRUAL" data={data?.belanja_akrual} loading={loading} />
        </RekapSection>

        {/* REALISASI SP2D PER SATKER PER JENIS BELANJA */}
        <RekapSection
          title="Realisasi SP2D per Satker per Jenis Belanja"
          subtitle="Pagu efektif dan realisasi SP2D berdasarkan file terbaru yang diunggah."
        >
          <BelanjaMatrixTable kategori="SP2D" data={data?.belanja_sp2d} loading={loading} />
        </RekapSection>

        {/* GRAFIK REKAP PER PROGRAM */}
        <RekapSection
          title="Grafik Rekap per Program"
          subtitle="Pagu Total, Pagu Efektif, dan Realisasi SP2D per program dari seluruh satker."
        >
          <GroupChart rows={data?.per_program?.rows} showKode label="program" loading={loading} />
        </RekapSection>

        {/* GRAFIK REKAP PER JENIS BELANJA */}
        <RekapSection
          title="Grafik Rekap per Jenis Belanja"
          subtitle="Pagu Total, Pagu Efektif, dan Realisasi SP2D per jenis belanja dari seluruh satker."
        >
          <GroupChart rows={data?.per_belanja?.rows} label="jenis belanja" loading={loading} />
        </RekapSection>

        {/* REKAP KHUSUS BRMP PERKEBUNAN (hanya Administrator dan satker BRMP Perkebunan) */}
        {showBrmp && (
          <RekapSection
            title="Rekap BRMP Perkebunan"
            subtitle="Pagu efektif dan realisasi Akrual maupun SP2D berdasarkan file terbaru yang diunggah."
            actions={
              <div className="flex w-full flex-wrap items-center gap-3">
                <input
                  type="search"
                  className={`${input} w-full sm:w-64`}
                  placeholder="Cari kode atau nama"
                  aria-label="Cari kode atau nama di rekap BRMP Perkebunan"
                  value={brmpSearch}
                  onChange={(e) => setBrmpSearch(e.target.value)}
                />
                <button type="button" className={btnGhost} onClick={downloadBrmpPdf} disabled={!brmp?.rows?.length || brmpPdfBusy}>
                  {brmpPdfBusy ? 'Membuat PDF…' : 'Unduh PDF'}
                </button>
              </div>
            }
          >
            <BrmpRekapTable data={brmp} search={brmpSearch} loading={!brmp} refDate={brmp?.ref} />
          </RekapSection>
        )}
      </div>

      {loading && (
        <span className="sr-only" role="status">
          Memuat dashboard…
        </span>
      )}
    </div>
  );
}