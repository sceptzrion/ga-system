import type { MeetingRoomAccess, Role } from './store';

/**
 * Hak akses per peran. Sidebar, dashboard, dan penjaga rute membaca tabel ini.
 *
 * - tamu  : tanpa login. Akses Ruang Rapat mengikuti kebijakan sistem (public / qr-only / login-required).
 * - user  : login. Semua Ruang Rapat dan Kendaraan Operasional.
 * - admin : login. Semua 4 fitur operasional + Administrasi.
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
    meetingRoomAccess?: MeetingRoomAccess;
}

export const can = (role: Role, feature: Feature, policy?: AccessPolicy) => {
    if (
        feature === 'ruang-rapat' &&
        role === 'tamu' &&
        policy?.meetingRoomAccess &&
        policy.meetingRoomAccess !== 'public'
    )
        return false;
    return ACCESS[role].includes(feature);
};

/** Fitur yang dapat diakses oleh User/Admin bila sudah login (bukan khusus Admin). */
export const isEmployeeFeature = (feature: Feature, policy?: AccessPolicy) => {
    if (
        feature === 'ruang-rapat' &&
        policy?.meetingRoomAccess &&
        policy.meetingRoomAccess !== 'public'
    )
        return true;
    return ACCESS.user.includes(feature) && !ACCESS.tamu.includes(feature);
};

/** Apakah pengguna boleh membuka tautan QR ruangan (/qr/:token). */
export const canAccessQr = (role: Role, policy?: AccessPolicy) =>
    role !== 'tamu' || policy?.meetingRoomAccess !== 'login-required';
