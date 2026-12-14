# SIMORA-BUN

**Sistem Monitoring Realisasi Anggaran Lingkup BRMP Perkebunan**

Sistem web multi-pengguna untuk merekap laporan realisasi anggaran satuan kerja (satker). Setiap satker mengunggah file Excel (basis Akrual dan SP2D), lalu sistem menghimpun hasilnya dalam satu database terpusat dan menampilkannya sebagai rekap, grafik, dan PDF siap cetak.

**Demo:** https://lra.brmpperkebunan.workers.dev
---

## Fitur

- **Autentikasi** berbasis username dan password (JWT), dengan dua peran: `ADMIN` dan `USER`.
- **Upload Excel** per satker untuk kategori **Akrual** dan **SP2D**. Sistem membaca baris yang relevan dan menyimpannya sebagai rekap.
- **Dashboard** (hanya menampilkan data)
  - Ringkasan Pagu Total, Pagu Efektif, Realisasi Akrual, dan Realisasi SP2D.
  - Rekap per Satker dan grafik perbandingan antar satker.
  - Realisasi Akrual dan SP2D per satker per jenis belanja.
  - Grafik batang rekap per Program dan per Jenis Belanja (Pagu Total, Pagu Efektif, Realisasi SP2D, beserta persentasenya).
  - Rekap BRMP Perkebunan per Program, RO, Komponen, dan Sub-komponen (hanya Admin dan satker BRMP Perkebunan).
  - Filter tanggal; Download PDF 1 hanya tersedia bila tanggal sama dengan unggahan terbaru.
- **Pelaporan**: pengisian Pagu Total dan % Target SP2D (rekap per satker, matriks jenis belanja, rekap BRMP termasuk isi sekaligus), serta riwayat unggahan.
- **Pagu & Target**: pengisian Pagu Total dan % Target SP2D secara manual.
- **Export PDF** (A4 lanskap) dengan judul dan tanggal mengikuti filter, serta sumber data di bawah tiap tabel.
- **Kelola Pengguna** oleh Admin.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express, JWT, bcryptjs, multer, ExcelJS |
| Database | PostgreSQL (Neon) dengan Prisma 6 |
| PDF | jsPDF dan jspdf-autotable |
| Hosting | Frontend di Cloudflare, backend di SnapDeploy, database di Neon |

## Struktur Proyek

```
.
├── backend/
│   ├── prisma/          # schema.prisma dan migrasi
│   └── src/             # controllers, routes, middleware, config
└── frontend/
    ├── public/          # logo dan aset statis
    ├── wrangler.jsonc   # konfigurasi deploy Cloudflare
    └── src/             # pages, components, services, utils
```

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+ dan database PostgreSQL (disarankan branch Neon khusus pengembangan, bukan database produksi).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # lalu isi nilainya (lihat tabel di bawah)
npx prisma migrate deploy
npm run dev
```

Variabel lingkungan backend:

| Nama | Keterangan |
| --- | --- |
| `DATABASE_URL` | Connection string PostgreSQL (Neon pooler) |
| `JWT_SECRET` | Kunci rahasia JWT (wajib, string acak yang panjang) |
| `JWT_EXPIRES_IN` | Masa berlaku token, misalnya `8h` |
| `CLIENT_URL` | Alamat frontend yang diizinkan (CORS), pisahkan dengan koma bila lebih dari satu |
| `MAX_UPLOAD_MB` | Batas ukuran file upload |
| `PORT` | Port server |

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Variabel lingkungan frontend:

| Nama | Keterangan |
| --- | --- |
| `VITE_API_URL` | Alamat API backend, misalnya `https://backend.example.com/api`. Bila kosong, dipakai `/api` |

## Deploy

- **Backend (SnapDeploy):** hubungkan repo, isi context directory `backend`, dan atur environment variable di atas. Endpoint `/health` dapat dipakai untuk memeriksa status server. Paket gratis tidur setelah 15 menit tanpa request, jadi request pertama bisa lambat.
- **Frontend (Cloudflare):** Root directory `frontend`, build command `npm run build`, deploy command `npx wrangler deploy`. Folder hasil build (`dist`) diatur di `frontend/wrangler.jsonc`. Atur `VITE_API_URL` sebagai *build variable*.
- **Database (Neon):** terapkan migrasi dengan `npx prisma migrate deploy`. Buat backup (branch) sebelum mengubah struktur tabel.

Setelah alamat frontend berubah, perbarui `CLIENT_URL` di backend lalu restart.

## Keamanan

- Jangan commit file `.env`, `DATABASE_URL`, atau `JWT_SECRET`. Simpan di environment variable hosting.
- Gunakan repositori privat bila berisi data instansi.
- Password disimpan dalam bentuk hash (bcryptjs).
- Aktifkan autentikasi dua faktor pada akun GitHub, Cloudflare, SnapDeploy, dan Neon.

## Lisensi

Digunakan secara internal oleh BRMP Perkebunan. Hak penggunaan dan distribusi mengikuti ketentuan instansi.