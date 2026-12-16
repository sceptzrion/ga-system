import type { Role } from './store';

/**
 * Hak akses per peran. Sidebar, dashboard, dan penjaga rute membaca tabel ini.
 *
 * - tamu  : tanpa login. Hanya Ruang Rapat (lihat jadwal, jadwalkan, ubah, batal).
 * - user  : login. Ruang Rapat dan Kendaraan Operasional.
 * - admin : login. Semua 4 fitur operasional + Administrasi.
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
    user: ['ruang-rapat', 'mobil'],
    admin: [
        'ruang-rapat',
        'mobil',
        'barang',
        'atk',
        'kelola-ruang-rapat',
        'administrasi',
    ],
};

export interface AccessPolicy {
    requireLoginForMeetingRooms?: boolean;
}

export const can = (role: Role, feature: Feature, policy?: AccessPolicy) => {
    if (
        feature === 'ruang-rapat' &&
        role === 'tamu' &&
        policy?.requireLoginForMeetingRooms
    )
        return false;
    return ACCESS[role].includes(feature);
};

/** Fitur yang dapat diakses oleh User/Admin bila sudah login (bukan khusus Admin). */
export const isEmployeeFeature = (feature: Feature, policy?: AccessPolicy) => {
    if (feature === 'ruang-rapat' && policy?.requireLoginForMeetingRooms)
        return true;
    return ACCESS.user.includes(feature) && !ACCESS.tamu.includes(feature);
};
