import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';
import StatusBadge, { KategoriBadge } from '../components/StatusBadge';
import { BelanjaMatrixTable, RekapSection, SatkerRekapTable } from '../components/RekapTables';
import BrmpRekapTable from '../components/BrmpRekapTable';
import useManualInput from '../components/ManualInput';
import { buildItems } from '../utils/bulkInput';
import ConfirmModal from '../components/ConfirmModal';
import Select from '../components/Select';
import DatePicker from '../components/DatePicker';
import { SkeletonRows } from '../components/Skeleton';
import { IconButton, IconLink } from '../components/ActionIcon';
import { STATUS_LABEL, fmtNum, fmtShortDate } from '../utils/format';
import { btnGhost, btnPrimary, card, input, td, th } from '../utils/ui';

const EMPTY = {
  search: '',
  status: '',
  kategori: '',
  satker_id: '',
  date_from: '',
  date_to: '',
};

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })),
];

const KATEGORI_OPTIONS = [
  { value: '', label: 'Semua kategori' },
  { value: 'AKRUAL', label: 'Akrual' },
  { value: 'SP2D', label: 'SP2D' },
];

export default function Pelaporan() {
  const { user } = useAuth();
  const admin = user.role === 'ADMIN';

  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [satkers, setSatkers] = useState([]);
  const [summary, setSummary] = useState(null); // respons /dashboard (per_satker, totals, matriks belanja)
  const [brmp, setBrmp] = useState(null);
  const [brmpSearch, setBrmpSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Isi Pagu Total dan % Target SP2D sekaligus (rekap BRMP): nilai ditahan sebagai draft sampai "Simpan Semua"
  const [bulkOn, setBulkOn] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [bulkDate, setBulkDate] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  const showBrmp = admin || (user.satker?.name || '').trim().toLowerCase() === 'brmp perkebunan';
  const canEditSatker = (id) => admin || user.satker?.id === Number(id);

  const manual = useManualInput({
    onSaved: (msg) => {
      setNotice(msg);
      setReloadKey((k) => k + 1);
    },
  });

  const canBulk = Boolean(showBrmp && brmp?.satker && canEditSatker(brmp.satker.id) && brmp.rows?.length);
  const bulkItems = bulkOn && brmp ? buildItems(drafts, brmp) : [];

  const startBulk = () => {
    setDrafts({});
    setBulkError('');
    setBulkDate(brmp?.ref || '');
    setBulkOn(true);
  };

  const discardBulk = () => {
    setConfirmCancel(false);
    setBulkOn(false);
    setDrafts({});
    setBulkError('');
  };

  const cancelBulk = () => {
    if (bulkItems.length) setConfirmCancel(true);
    else discardBulk();
  };

  const saveBulk = async () => {
    if (!bulkItems.length || bulkBusy) return;
    setBulkBusy(true);
    setBulkError('');
    try {
      const res = await api.put('/pagu/batch', { satker_id: brmp.satker.id, berlaku_mulai: bulkDate || undefined, items: bulkItems });
      setNotice(res.data?.message || 'Perubahan berhasil disimpan.');
      setBulkOn(false);
      setDrafts({});
      setReloadKey((k) => k + 1);
    } catch (e) {
      setBulkError(errMsg(e));
    } finally {
      setBulkBusy(false);
    }
  };

  // Peringatan bila halaman ditutup saat ada perubahan yang belum disimpan
  useEffect(() => {
    if (!bulkItems.length) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [bulkItems.length]);

  // Riwayat upload (mengikuti semua filter)
  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = Object.fromEntries(
        Object.entries({ ...filters, page, limit: 10 }).filter(([, v]) => v !== '')
      );
      const res = await api.get('/uploads', { params });
      setRows(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  // Rekap yang dapat diisi (per satker dan matriks jenis belanja): mengikuti filter satker dan tanggal unggah
  const loadSummary = useCallback(async () => {
    try {
      const params = Object.fromEntries(
        Object.entries({
          satker_id: filters.satker_id,
          date_from: filters.date_from,
          date_to: filters.date_to,
          lite: '1',
        }).filter(([, v]) => v !== '')
      );
      const res = await api.get('/dashboard', { params });
      setSummary(res.data);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [filters.satker_id, filters.date_from, filters.date_to]);

  // Rekap BRMP Perkebunan mengikuti filter tanggal
  useEffect(() => {
    if (!showBrmp) return undefined;
    let alive = true;
    const params = Object.fromEntries(
      Object.entries({ date_from: filters.date_from, date_to: filters.date_to }).filter(([, v]) => v !== '')
    );
    api
      .get('/dashboard/brmp', { params })
      .then((r) => alive && setBrmp(r.data))
      .catch((e) => alive && setError(errMsg(e)));
    return () => {
      alive = false;
    };
  }, [showBrmp, filters.date_from, filters.date_to, reloadKey]);

  // Jeda 300 ms agar pencarian tidak memanggil API di setiap ketikan
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, reloadKey]);

  useEffect(() => {
    api
      .get('/satker')
      .then((r) => setSatkers(r.data.data))
      .catch(() => {});
  }, []);

  const satkerOptions = [
    { value: '', label: 'Semua satker' },
    ...satkers.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const setFilter = (key, value) => {
    setPage(1);

    setFilters((f) => {
      const next = { ...f, [key]: value };

      // Rentang tanggal tidak boleh terbalik
      if (next.date_from && next.date_to && next.date_from > next.date_to) {
        if (key === 'date_from') next.date_to = '';
        else if (key === 'date_to') next.date_from = '';
      }

      return next;
    });
  };

  const askDelete = (u) => {
    setDeleteError('');
    setTarget(u);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');

    try {
      await api.delete(`/uploads/${target.id}`);
      setNotice(`Upload "${target.file_name}" berhasil dihapus.`);
      setTarget(null);
      loadSummary();

      // Jika yang dihapus adalah satu-satunya baris di halaman terakhir, mundur satu halaman
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (e) {
      setDeleteError(errMsg(e));
    } finally {
      setDeleting(false);
    }
  };

  const startNumber = pagination ? (pagination.page - 1) * pagination.limit : 0;
  const summaryLoading = !summary;
  const manualCtl = { canEdit: canEditSatker, edit: manual.edit, history: manual.history };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Pelaporan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pagu efektif dan realisasi Akrual maupun SP2D berdasarkan file terbaru yang diunggah. 
          </p>
        </div>
      </div>

      {/* FILTER */}
      <div className={`${card} flex flex-wrap items-center gap-3 p-4`}>
        <Select
          className="w-full sm:w-80"
          ariaLabel="Filter satker"
          searchable
          searchPlaceholder="Cari satker..."
          options={satkerOptions}
          value={filters.satker_id}
          onChange={(v) => setFilter('satker_id', v)}
        />
        <Select
            className="w-full sm:w-44"
            ariaLabel="Filter status"
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(v) => setFilter('status', v)}
          />

        <div className="ml-auto flex flex-wrap items-center gap-3">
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
          
        </div>
      </div>

      {/* NOTIFIKASI */}
      {notice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="break-all">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 font-semibold hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* ERROR MEMUAT DATA */}
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* REKAP PER SATKER */}
      <RekapSection
        title="Rekap per Satker"
        subtitle="File terbaru tiap satker pada rentang tanggal unggahan yang dipilih. Klik angka Pagu Total atau % Target SP2D untuk mengisi atau mengubahnya."
      >
        <SatkerRekapTable
          rows={summary?.per_satker}
          total={summary?.totals}
          loading={summaryLoading}
          refDate={summary?.ref}
          manual={{ ...manualCtl, canEditTotal: admin }}
        />
      </RekapSection>

      {/* REALISASI AKRUAL PER SATKER PER JENIS BELANJA */}
      <RekapSection
        title="Realisasi Akrual per Satker per Jenis Belanja"
        subtitle="Pagu efektif dan realisasi Akrual berdasarkan file terbaru yang diunggah. Klik angka Pagu Total untuk mengisinya."
      >
        <BelanjaMatrixTable kategori="AKRUAL" data={summary?.belanja_akrual} loading={summaryLoading} manual={manualCtl} />
      </RekapSection>

      {/* REALISASI SP2D PER SATKER PER JENIS BELANJA */}
      <RekapSection
        title="Realisasi SP2D per Satker per Jenis Belanja"
        subtitle="Pagu efektif dan realisasi SP2D berdasarkan file terbaru yang diunggah. Klik angka Pagu Total untuk mengisinya."
      >
        <BelanjaMatrixTable kategori="SP2D" data={summary?.belanja_sp2d} loading={summaryLoading} manual={manualCtl} />
      </RekapSection>

      {/* REKAP BRMP PERKEBUNAN (hanya Administrator dan satker BRMP Perkebunan) */}
      {showBrmp && (
        <RekapSection
          title="Rekap BRMP Perkebunan"
          subtitle="Pagu efektif dan realisasi Akrual maupun SP2D berdasarkan file terbaru yang diunggah. Klik angkanya atau gunakan tombol Isi Pagu Total dan Target SP2D untuk mengisi sekaligus."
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
              {canBulk && !bulkOn && (
                <button type="button" className={`${btnGhost} ml-auto`} onClick={startBulk}>
                  Isi Pagu Total dan Target SP2D
                </button>
              )}
            </div>
          }
        >
          {bulkOn && (
            <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
                <p className="text-sm text-slate-700">
                  Isi Pagu Total dan % Target SP2D, lalu tekan Simpan Semua. Kolom yang dikosongkan tidak diubah.
                </p>
                <DatePicker
                  className="w-full sm:w-44"
                  ariaLabel="Berlaku mulai"
                  placeholder="Berlaku mulai"
                  align="right"
                  value={bulkDate}
                  onChange={setBulkDate}
                />

                <div className="col-span-2 flex flex-wrap items-center gap-3">
                  <span className="text-sm text-slate-700">{bulkItems.length} perubahan belum disimpan</span>
                  <button type="button" className={btnGhost} onClick={cancelBulk} disabled={bulkBusy}>
                    Batal
                  </button>
                  <button type="button" className={btnPrimary} onClick={saveBulk} disabled={!bulkItems.length || bulkBusy}>
                    {bulkBusy ? 'Menyimpan…' : `Simpan Semua${bulkItems.length ? ` (${bulkItems.length})` : ''}`}
                  </button>
                </div>
              </div>

              {bulkError && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {bulkError}
                </p>
              )}
            </div>
          )}

          <BrmpRekapTable
            data={brmp}
            bulk={{ on: bulkOn, drafts, set: (jenis, kode, v) => setDrafts((d) => ({ ...d, [`${jenis}|${kode}`]: v })) }}
            search={brmpSearch}
            loading={!brmp}
            refDate={brmp?.ref}
            manual={manualCtl}
          />
        </RekapSection>
      )}

      {/* RIWAYAT UPLOAD */}
      <section className={card} aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Riwayat Unggah</h2>
            <p className="mt-1 text-xs text-slate-400">
              Semua unggahan tetap tersimpan. Dashboard memakai file terbaru tiap satker pada masing-masing kategori.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <input
              type="search"
              className={`${input} w-full sm:w-64`}
              placeholder="Cari nama file atau pengguna"
              aria-label="Cari nama file atau pengguna"
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
            />
            <Select
              className="w-full sm:w-44"
              ariaLabel="Filter kategori"
              options={KATEGORI_OPTIONS}
              value={filters.kategori}
              onChange={(v) => setFilter('kategori', v)}
            />
          </div>
        </div>

        <div className="overflow-x-auto overflow-y-hidden">
          <table className="w-full min-w-[1000px] table-fixed divide-y divide-slate-100">
            <colgroup>
              <col style={{ width: '4%' }} />
              <col style={{ width: '19%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '13%' }} />
            </colgroup>

            <thead>
              <tr>
                <th className={`${th} text-center`}>No</th>
                <th className={`${th} text-left`}>Satker</th>
                <th className={`${th} text-left`}>Pengguna</th>
                <th className={`${th} text-left`}>File</th>
                <th className={`${th} text-center`}>Kategori</th>
                <th className={`${th} text-center`}>Jumlah Data</th>
                <th className={`${th} text-center`}>Tanggal Unggah</th>
                <th className={`${th} text-center`}>Status</th>
                <th className={`${th} text-center`}>Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 && (
                <SkeletonRows rows={6} cols={9} />
              )}

              {!loading && rows.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className={`${td} py-8 text-center text-slate-500`}
                  >
                    Tidak ada data yang sesuai.
                  </td>
                </tr>
              )}

              {rows.map((u, i) => (
                <tr key={u.id} className={`hover:bg-slate-50 ${loading ? 'opacity-50' : ''}`}>
                  <td className={`${td} text-center`}>{startNumber + i + 1}</td>

                  <td className={`${td} break-words text-left`} title={u.satker?.name}>
                    {u.satker ? u.satker.name : '-'}
                  </td>

                  <td className={`${td} truncate text-left`} title={u.user.name}>
                    {u.user.name}
                  </td>

                  <td
                    className={`${td} truncate text-left font-medium text-slate-900`}
                    title={u.file_name}
                  >
                    {u.file_name}
                  </td>

                  <td className={`${td} text-center`}>
                    <KategoriBadge kategori={u.kategori} />
                  </td>

                  <td className={`${td} text-center`}>{fmtNum(u.processed_rows, 0)}</td>

                  <td className={`${td} whitespace-nowrap text-center`}>
                    {fmtShortDate(u.uploaded_at)}
                  </td>

                  <td className={`${td} text-center`}>
                    <StatusBadge status={u.upload_status} />
                    {u.upload_status !== 'FAILED' && u.is_latest && (
                      <span className="mt-1 block text-[11px] font-medium text-emerald-600">Terbaru</span>
                    )}
                  </td>

                  <td className={td}>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      <IconLink to={`/pelaporan/${u.id}`} icon="detail" label="Detail" variant="primary" />

                      {admin && (
                        <IconButton icon="trash" label="Hapus" variant="danger" onClick={() => askDelete(u)} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onChange={setPage} />
      </section>

      {manual.element}

      {confirmCancel && (
        <ConfirmModal
          title="Buang perubahan?"
          confirmLabel="Ya, Buang Perubahan"
          onConfirm={discardBulk}
          onCancel={() => setConfirmCancel(false)}
        >
          {bulkItems.length} perubahan belum disimpan akan dibuang. Tindakan ini tidak dapat dibatalkan.
        </ConfirmModal>
      )}

      {/* POPUP HAPUS FILE UPLOAD */}
      {target && (
        <ConfirmModal
          title="Hapus file unggah?"
          confirmLabel="Ya, Hapus File"
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={() => setTarget(null)}
          detail={
            <>
              {target.file_name}
              <span className="mt-1 block text-xs font-normal text-slate-500">
                {target.satker ? `${target.satker.name} · ` : ''}Diunggah oleh {target.user.name}
              </span>
            </>
          }
        >
          Apakah kamu yakin ingin menghapus file ini beserta{' '}
          <span className="font-semibold text-slate-800">
            {fmtNum(target.processed_rows, 0)} data rekap
          </span>
          -nya? Tindakan ini tidak dapat dibatalkan.
          {target.is_latest && (
            <span className="mt-2 block text-slate-600">
              File ini adalah yang terbaru untuk satker dan kategorinya. Jika ada unggahan sebelumnya,
              dashboard otomatis memakai unggahan tersebut.
            </span>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}