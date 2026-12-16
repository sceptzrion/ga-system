import type { Booking, Role } from './store';

/**
 * Jenis rapat, urutan prioritas, dan penanganan bentrok jadwal ruang rapat.
 *
 * Daftar jenis rapat dan mode penimpaan dapat diatur langsung oleh GA
 * di halaman Pengaturan.
 */
export interface MeetingCategory {
    id: string;
    name: string;
    /** Semakin besar angkanya, semakin tinggi prioritasnya. */
    rank: number;
}

export const DEFAULT_CATEGORIES: MeetingCategory[] = [
    { id: 'cat-rutin', name: 'Rapat internal / rutin', rank: 1 },
    { id: 'cat-lintas', name: 'Koordinasi lintas divisi', rank: 2 },
    { id: 'cat-tamu', name: 'Tamu / audit eksternal', rank: 3 },
    { id: 'cat-direksi', name: 'Rapat manajemen / direksi', rank: 4 },
];

export type OverrideMode =
    /** Bentrok selalu ditolak. */
    | 'none'
    /** Hanya GA yang boleh menimpa jadwal yang prioritas jenis rapatnya lebih rendah. */
    | 'ga-only'
    /** Otomatis: siapa saja boleh menimpa bila jenis rapatnya berprioritas lebih tinggi. */
    | 'auto';

export interface PriorityConfig {
    mode: OverrideMode;
    categories: MeetingCategory[];
}

export const DEFAULT_PRIORITY: PriorityConfig = {
    mode: 'auto',
    categories: DEFAULT_CATEGORIES,
};

/** Urutkan kategori dari prioritas tertinggi ke terendah (untuk tampilan admin). */
export const sortByRankDesc = (cats: MeetingCategory[]) =>
    [...cats].sort((a, b) => b.rank - a.rank);

/** Urutkan kategori dari prioritas terendah ke tertinggi (untuk pilihan form). */
export const sortByRankAsc = (cats: MeetingCategory[]) =>
    [...cats].sort((a, b) => a.rank - b.rank);

export const rankOfCategory = (cats: MeetingCategory[], id: string) =>
    cats.find((c) => c.id === id)?.rank ?? 0;

export const categoryName = (cats: MeetingCategory[], id: string) =>
    cats.find((c) => c.id === id)?.name ?? 'Rapat internal / rutin';

export const defaultCategoryId = (cats: MeetingCategory[]) =>
    sortByRankAsc(cats)[0]?.id ?? DEFAULT_CATEGORIES[0].id;

export function canRoleOverride(config: PriorityConfig, role: Role) {
    if (config.mode === 'auto') return true;
    if (config.mode === 'ga-only') return role === 'admin';
    return false;
}

export interface ConflictDecision {
    /** Jadwal boleh disimpan. */
    allowed: boolean;
    /** Jadwal lama yang akan tertimpa (kosong bila tidak ada bentrok). */
    overrides: Booking[];
    /** Jadwal yang menghalangi bila allowed = false. */
    blockedBy: Booking[];
}

export function resolveConflicts(
    config: PriorityConfig,
    candidate: { categoryId: string; role: Role },
    conflicts: Booking[],
): ConflictDecision {
    if (conflicts.length === 0)
        return { allowed: true, overrides: [], blockedBy: [] };

    if (!canRoleOverride(config, candidate.role))
        return { allowed: false, overrides: [], blockedBy: conflicts };

    const myRank = rankOfCategory(config.categories, candidate.categoryId);
    const higherOrEqual = conflicts.filter(
        (c) => rankOfCategory(config.categories, c.categoryId) >= myRank,
    );

    if (higherOrEqual.length > 0)
        return { allowed: false, overrides: [], blockedBy: conflicts };

    return { allowed: true, overrides: conflicts, blockedBy: [] };
}
