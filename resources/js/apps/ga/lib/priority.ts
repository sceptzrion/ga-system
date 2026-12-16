import type { Booking, Role } from './store';

/**
 * Prioritas dan penanganan bentrok jadwal ruang rapat.
 *
 * Aturan prioritas BELUM diputuskan GA. File ini menyiapkan kerangkanya
 * supaya setelah diskusi dengan GA selesai, cukup mengubah PRIORITY_POLICY
 * (atau logika di resolveConflicts) tanpa mengubah alur UI.
 *
 * Perilaku bawaan: 'none' — bentrok selalu ditolak (sama seperti kertas,
 * kotak yang sudah terisi tidak bisa ditimpa).
 */
export type Priority = 'normal' | 'tinggi';

export const PRIORITY_LEVELS: {
    value: Priority;
    label: string;
    rank: number;
}[] = [
    { value: 'normal', label: 'Normal', rank: 0 },
    { value: 'tinggi', label: 'Prioritas', rank: 1 },
];

export const rankOf = (p: Priority) =>
    PRIORITY_LEVELS.find((l) => l.value === p)?.rank ?? 0;

export const priorityLabel = (p: Priority) =>
    PRIORITY_LEVELS.find((l) => l.value === p)?.label ?? 'Normal';

export type OverrideMode =
    /** Bentrok selalu ditolak. */
    | 'none'
    /** Pesanan boleh menimpa bila prioritasnya lebih tinggi dari semua jadwal yang bentrok. */
    | 'higher-priority';

export interface PriorityPolicy {
    override: OverrideMode;
    /** Peran yang boleh memilih prioritas selain Normal. */
    canSetPriority: Role[];
    /** Peran yang boleh menimpa pesanan lain saat bentrok. */
    canOverride: Role[];
}

export const PRIORITY_POLICY: PriorityPolicy = {
    override: 'none',
    canSetPriority: ['ga'],
    canOverride: ['ga'],
};

export const canSetPriority = (role: Role) =>
    PRIORITY_POLICY.override !== 'none' &&
    PRIORITY_POLICY.canSetPriority.includes(role);

export interface ConflictDecision {
    /** Pesanan boleh disimpan. */
    allowed: boolean;
    /** Pesanan lama yang akan ditimpa (kosong bila tidak ada bentrok). */
    overrides: Booking[];
    /** Pesanan yang menghalangi bila allowed = false. */
    blockedBy: Booking[];
}

export function resolveConflicts(
    candidate: { priority: Priority; role: Role },
    conflicts: Booking[],
): ConflictDecision {
    if (conflicts.length === 0)
        return { allowed: true, overrides: [], blockedBy: [] };

    const mayOverride =
        PRIORITY_POLICY.override === 'higher-priority' &&
        PRIORITY_POLICY.canOverride.includes(candidate.role) &&
        conflicts.every((c) => rankOf(candidate.priority) > rankOf(c.priority));

    return mayOverride
        ? { allowed: true, overrides: conflicts, blockedBy: [] }
        : { allowed: false, overrides: [], blockedBy: conflicts };
}
