import type { Role } from './store';

/**
 * Hak akses per peran. Sidebar, dashboard, dan penjaga rute membaca tabel ini.
 *
 * - tamu     : tanpa login. Hanya Ruang Rapat (lihat jadwal, pesan, ubah, batal).
 * - karyawan : login. Ruang Rapat dan Pemakaian Mobil.
 * - ga       : login. Semua 4 fitur operasional + Administrasi.
 *
 * Catatan: mekanisme login sebenarnya belum diputuskan IT.
 * Di prototipe peran diganti lewat pengalih peran.
 */
export type Feature =
    | 'ruang-rapat'
    | 'mobil'
    | 'barang'
    | 'atk'
    | 'kelola-ruang-rapat'
    | 'administrasi';

export const ACCESS: Record<Role, Feature[]> = {
    tamu: ['ruang-rapat'],
    karyawan: ['ruang-rapat', 'mobil'],
    ga: [
        'ruang-rapat',
        'mobil',
        'barang',
        'atk',
        'kelola-ruang-rapat',
        'administrasi',
    ],
};

export const can = (role: Role, feature: Feature) =>
    ACCESS[role].includes(feature);

/** Fitur yang dapat diakses oleh karyawan/GA bila sudah login (bukan khusus GA). */
export const isEmployeeFeature = (feature: Feature) =>
    ACCESS.karyawan.includes(feature) && !ACCESS.tamu.includes(feature);
