import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import {
    addDays,
    addMonths,
    currentWeekStart,
    fmtDayMed,
    fmtRange,
    mondayOf,
    todayIso,
    toMin,
    weekdayOf,
} from './time';
import {
    DEFAULT_PRIORITY,
    defaultCategoryId,
    resolveConflicts,
    type ConflictDecision,
    type PriorityConfig,
} from './priority';

// ---------- Types ----------

/** tamu = tanpa login. user dan admin = memakai akun. */
export type Role = 'tamu' | 'user' | 'admin';
export type AccountRole = Exclude<Role, 'tamu'>;

/** Identitas pencatat/pengubah/pembatal. Diisi manual tanpa verifikasi akun, menyerupai kertas. */
export interface Actor {
    name: string;
    dept: string;
}

export interface Department {
    id: string;
    name: string;
    active: boolean;
}

export interface User {
    id: string;
    name: string;
    /** NPK / Nomor Pokok Karyawan. */
    employeeId: string;
    email: string;
    /** Hanya untuk simulasi autentikasi prototipe (nanti ditangani Laravel Fortify). */
    password: string;
    dept: string;
    role: AccountRole;
    active: boolean;
}

export type MeetingRoomAccess = 'public' | 'qr-only' | 'login-required';

export interface Room {
    id: string;
    name: string;
    location: string;
    active: boolean;
    /** Token acak non-tebak untuk URL QR statis ruangan (/qr/{qrToken}). */
    qrToken: string;
    /** Alasan penonaktifan sementara (renovasi, steril tamu, dll). */
    inactiveReason?: string;
}

export interface Booking {
    id: string;
    roomId: string;
    date: string;
    start: string;
    end: string;
    agenda: string;
    note: string;
    /** Nama pencatat (diketik, bukan relasi akun). */
    bookerName: string;
    /** Email pencatat untuk kontak & notifikasi bila jadwal berubah/tertimpa. */
    bookerEmail?: string;
    /** Divisi pencatat (dari Data Master Divisi). */
    dept: string;
    /** Id jenis rapat (menentukan urutan prioritas, diatur GA di Pengaturan). */
    categoryId: string;
    status: 'terjadwal' | 'batal';
    seriesId?: string;
    createdAt: number;
    cancelReason?: string;
    cancelledBy?: Actor;
    cancelledAt?: number;
    /** Diisi bila pesanan batal karena ditimpa pesanan lain (id pesanan penimpa). */
    overriddenBy?: string;
}

export interface Slot {
    start: string;
    end: string;
}

export interface OpsSettings {
    days: number[];
    slots: Slot[];
    /** Batasi seberapa jauh ke depan ruang rapat boleh dijadwalkan. */
    maxAdvanceEnabled: boolean;
    /** Maksimal berapa bulan ke depan sejak pekan ini (default 1 bulan). */
    maxAdvanceMonths: number;
    /** Pengaturan jenis rapat & urutan prioritas saat terjadi bentrok. */
    priority: PriorityConfig;
    /** Mode akses Ruang Rapat: terbuka semua, khusus QR lokasi (non-login), atau wajib login. */
    meetingRoomAccess: MeetingRoomAccess;
}

export interface Snap {
    roomId: string;
    date: string;
    start: string;
    end: string;
    agenda: string;
    bookerName: string;
    dept: string;
}

export interface HistoryEntry {
    id: string;
    at: number;
    actor: Actor;
    action: 'dibuat' | 'diubah' | 'dibatalkan' | 'ditimpa';
    bookingId: string;
    seriesId?: string;
    count?: number;
    snap: Snap;
    prev?: Snap;
    reason?: string;
}

export type NewBooking = Pick<
    Booking,
    'roomId' | 'date' | 'start' | 'end' | 'agenda' | 'note'
> & { categoryId?: string; bookerEmail?: string };
export type BookingPatch = Partial<
    Pick<
        Booking,
        | 'roomId'
        | 'date'
        | 'start'
        | 'end'
        | 'agenda'
        | 'note'
        | 'categoryId'
        | 'bookerEmail'
    >
>;
export type RoomInput = Omit<
    Room,
    'id' | 'active' | 'qrToken' | 'inactiveReason'
> & { id?: string };
export type UserInput = Omit<User, 'id' | 'active' | 'password'> & {
    id?: string;
    password?: string;
};

export interface RegisterInput {
    name: string;
    employeeId: string;
    dept: string;
    email: string;
    password: string;
}

export interface Toast {
    id: number;
    kind: 'ok' | 'err' | 'info';
    title: string;
    desc?: string;
}

export interface Intent {
    roomId?: string;
    openNew?: boolean;
    bookingId?: string;
    redirectTo?: string;
}

// ---------- Constants ----------

/** Isi awal Data Master > Divisi. Daftar resmi perlu divalidasi ke GA. */
export const DEFAULT_DEPARTMENTS = [
    'HRGA',
    'PPIC',
    'PUD',
    'Quality',
    'Engineering',
    'Produksi',
    'Finance',
    'Purchasing',
    'IT',
];
export const WORK_DAYS = [1, 2, 3, 4, 5, 6];
/** Urutan tampilan hari (Senin sampai Minggu). */
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];

const SLOT_TIMES =
    '07:15-07:45 07:45-08:15 08:15-08:45 08:45-09:15 09:15-09:45 09:45-10:15 10:15-10:45 10:45-11:15 11:15-11:50 12:30-13:00 13:00-13:30 13:30-14:00 14:00-14:30 14:30-15:00 15:00-15:30 15:30-16:00 16:00-16:30 16:30-17:00 17:00-17:30 17:30-18:00';
export const DEFAULT_SLOTS: Slot[] = SLOT_TIMES.split(' ').map((p) => {
    const [start, end] = p.split('-');
    return { start, end };
});
export const DEFAULT_OPS: OpsSettings = {
    days: [...WORK_DAYS],
    slots: DEFAULT_SLOTS,
    maxAdvanceEnabled: true,
    maxAdvanceMonths: 1,
    priority: DEFAULT_PRIORITY,
    meetingRoomAccess: 'qr-only',
};

/** Akun contoh untuk peran yang butuh login (pengalih peran prototipe). Tamu tidak punya akun. */
export const PERSONA: Record<AccountRole, string> = {
    user: 'u-andi',
    admin: 'u-dewi',
};

let idSeq = 1000;
export const uid = (prefix: string) => `${prefix}${++idSeq}`;

const QR_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export function makeQrToken(len = 12): string {
    const bytes = new Uint8Array(len);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < len; i++)
            bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < len; i++)
        out += QR_ALPHABET[bytes[i] % QR_ALPHABET.length];
    return out;
}

// ---------- Schedule helpers ----------

export function conflictsFor(
    bookings: Booking[],
    roomId: string,
    date: string,
    start: string,
    end: string,
    exclude: string[] = [],
) {
    const s = toMin(start);
    const e = toMin(end);
    return bookings.filter(
        (b) =>
            b.status === 'terjadwal' &&
            b.roomId === roomId &&
            b.date === date &&
            !exclude.includes(b.id) &&
            toMin(b.start) < e &&
            toMin(b.end) > s,
    );
}

/** First and last slot index that a time range overlaps, or null when outside all slots. */
export function spanOf(
    slots: Slot[],
    start: string,
    end: string,
): [number, number] | null {
    const s = toMin(start);
    const e = toMin(end);
    let a = -1;
    let z = -1;
    slots.forEach((sl, i) => {
        if (toMin(sl.start) < e && toMin(sl.end) > s) {
            if (a < 0) a = i;
            z = i;
        }
    });
    return a < 0 ? null : [a, z];
}

export type GridRow =
    | { type: 'slot'; idx: number }
    | { type: 'break'; start: string; end: string };

/** Slot rows with a break row wherever a slot does not start where the previous one ended. */
export function buildRows(slots: Slot[]): GridRow[] {
    const rows: GridRow[] = [];
    slots.forEach((sl, i) => {
        if (i > 0 && toMin(slots[i - 1].end) < toMin(sl.start))
            rows.push({
                type: 'break',
                start: slots[i - 1].end,
                end: sl.start,
            });
        rows.push({ type: 'slot', idx: i });
    });
    return rows;
}

export const isEnded = (
    b: { date: string; end: string },
    now: { date: string; min: number },
) => b.date < now.date || (b.date === now.date && toMin(b.end) <= now.min);

export interface Suggestion {
    roomId: string;
    start: string;
    end: string;
}

export function suggestAlternatives(
    data: { bookings: Booking[]; rooms: Room[]; ops: OpsSettings },
    draft: { roomId: string; start: string; end: string },
    dates: string[],
    exclude: string[],
    now: { date: string; min: number },
): { times: Suggestion[]; rooms: Suggestion[] } {
    const slots = data.ops.slots;
    const s0 = toMin(draft.start);
    const e0 = toMin(draft.end);
    const k = Math.max(
        1,
        slots.filter((sl) => toMin(sl.start) < e0 && toMin(sl.end) > s0).length,
    );
    const free = (roomId: string, st: string, en: string) =>
        dates.every(
            (d) =>
                d >= now.date &&
                !(d === now.date && toMin(en) <= now.min) &&
                conflictsFor(data.bookings, roomId, d, st, en, exclude)
                    .length === 0,
        );
    const times: (Suggestion & { dist: number })[] = [];
    for (let i = 0; i + k <= slots.length; i++) {
        let contiguous = true;
        for (let j = i; j < i + k - 1; j++)
            if (slots[j].end !== slots[j + 1].start) contiguous = false;
        if (!contiguous) continue;
        const st = slots[i].start;
        const en = slots[i + k - 1].end;
        if (st === draft.start && en === draft.end) continue;
        if (free(draft.roomId, st, en))
            times.push({
                roomId: draft.roomId,
                start: st,
                end: en,
                dist: Math.abs(toMin(st) - s0),
            });
    }
    times.sort((a, b) => a.dist - b.dist);
    const rooms = data.rooms
        .filter(
            (r) =>
                r.active &&
                r.id !== draft.roomId &&
                free(r.id, draft.start, draft.end),
        )
        .map((r) => ({ roomId: r.id, start: draft.start, end: draft.end }));
    return {
        times: times.slice(0, 3).map(({ dist: _d, ...rest }) => rest),
        rooms: rooms.slice(0, 2),
    };
}

export const snapOf = (b: Booking): Snap => ({
    roomId: b.roomId,
    date: b.date,
    start: b.start,
    end: b.end,
    agenda: b.agenda,
    bookerName: b.bookerName,
    dept: b.dept,
});

/** Human readable list of what changed between two snapshots. */
export function describeChange(
    prev: Snap,
    next: Snap,
    roomName: (id: string) => string,
) {
    const parts: { label: string; from: string; to: string }[] = [];
    if (prev.roomId !== next.roomId)
        parts.push({
            label: 'Ruangan',
            from: roomName(prev.roomId),
            to: roomName(next.roomId),
        });
    if (prev.date !== next.date)
        parts.push({
            label: 'Tanggal',
            from: fmtDayMed(prev.date),
            to: fmtDayMed(next.date),
        });
    if (prev.start !== next.start || prev.end !== next.end)
        parts.push({
            label: 'Jam',
            from: fmtRange(prev.start, prev.end),
            to: fmtRange(next.start, next.end),
        });
    if (prev.agenda !== next.agenda)
        parts.push({ label: 'Agenda', from: prev.agenda, to: next.agenda });
    return parts;
}

// ---------- Seed data (relative to the current week) ----------

interface Db {
    users: User[];
    departments: Department[];
    rooms: Room[];
    bookings: Booking[];
    history: HistoryEntry[];
    ops: OpsSettings;
}

function buildSeed(): Db {
    const mkUser = (
        id: string,
        employeeId: string,
        name: string,
        dept: string,
        role: AccountRole,
        active = true,
    ): User => ({
        id,
        employeeId,
        name,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@fujiseat.co.id`,
        password: 'password123',
        dept,
        role,
        active,
    });
    const users: User[] = [
        mkUser('u-andi', 'FSI-1012', 'Andi Pratama', 'PPIC', 'user'),
        mkUser('u-dewi', 'FSI-0204', 'Dewi Lestari', 'HRGA', 'admin'),
        mkUser('u-siti', 'FSI-0218', 'Siti Rahmawati', 'HRGA', 'admin'),
        mkUser('u-bagus', 'FSI-1035', 'Bagus Santoso', 'PUD', 'user'),
        mkUser('u-rina', 'FSI-1041', 'Rina Wulandari', 'Quality', 'user'),
        mkUser('u-hendra', 'FSI-1058', 'Hendra Gunawan', 'Engineering', 'user'),
        mkUser('u-yoga', 'FSI-1064', 'Yoga Prasetyo', 'Produksi', 'user'),
        mkUser('u-maya', 'FSI-1077', 'Maya Kartika', 'Finance', 'user'),
        mkUser('u-teguh', 'FSI-1089', 'Teguh Wibowo', 'IT', 'user'),
        mkUser(
            'u-fajar',
            'FSI-0991',
            'Fajar Nugroho',
            'Purchasing',
            'user',
            false,
        ),
    ];
    const deptOf = (id: string) => users.find((u) => u.id === id)!.dept;
    const nameOf = (id: string) => users.find((u) => u.id === id)!.name;
    const actorOf = (id: string): Actor => ({
        name: nameOf(id),
        dept: deptOf(id),
    });
    const rooms: Room[] = [
        {
            id: 'r-besar',
            name: 'Meeting Besar',
            location: 'Office 1',
            active: true,
            qrToken: 'k7m2p9x4q1w8',
        },
        {
            id: 'r-kecil',
            name: 'Meeting Kecil',
            location: 'Office 1',
            active: true,
            qrToken: 'v3n8r5t2y6h4',
        },
        {
            id: 'r-training-1',
            name: 'Training 1',
            location: 'Office 2',
            active: true,
            qrToken: 'b9d4f7j2m5p3',
        },
        {
            id: 'r-training-2',
            name: 'Training 2',
            location: 'Office 2',
            active: true,
            qrToken: 'c6g3k8n2q7s5',
        },
        {
            id: 'r-training-3',
            name: 'Training 3',
            location: 'Office 2',
            active: true,
            qrToken: 'e4h9m3r6w2z8',
        },
        {
            id: 'r-quality',
            name: 'Meeting Quality',
            location: 'Quality',
            active: true,
            qrToken: 'p5t8x2a9d4f6',
        },
    ];

    const W = currentWeekStart(todayIso());
    const day = (week: number, wd: number) => addDays(W, week * 7 + (wd - 1));
    const now = Date.now();
    const hoursAgo = (h: number) => now - h * 3600_000;
    let n = 0;
    const bookings: Booking[] = [];
    const add = (
        roomId: string,
        date: string,
        start: string,
        end: string,
        agenda: string,
        userId: string,
        extra: Partial<Booking> = {},
    ) => {
        const emailOf = (name: string) =>
            `${name.toLowerCase().replace(/\s+/g, '.')}@fujiseat.co.id`;
        const bookerName = nameOf(userId);
        const b: Booking = {
            id: `b${++n}`,
            roomId,
            date,
            start,
            end,
            agenda,
            note: '',
            bookerName,
            bookerEmail: emailOf(bookerName),
            dept: deptOf(userId),
            categoryId: 'cat-rutin',
            status: 'terjadwal',
            createdAt: hoursAgo(72 + n),
            ...extra,
        };
        bookings.push(b);
        return b;
    };
    const series = (
        seriesId: string,
        weeks: number[],
        roomId: string,
        wd: number,
        start: string,
        end: string,
        agenda: string,
        userId: string,
        note = '',
    ) =>
        weeks.map((w) =>
            add(roomId, day(w, wd), start, end, agenda, userId, {
                seriesId,
                note,
            }),
        );

    // Meeting Besar — mirrors the paper sheet
    const pud = series(
        's-pud',
        [-2, -1, 0, 1, 2],
        'r-besar',
        1,
        '13:30',
        '15:00',
        'Meeting PUD',
        'u-bagus',
    );
    const hrtv = series(
        's-hrtv',
        [-2, -1, 0, 1, 2],
        'r-besar',
        2,
        '08:45',
        '10:15',
        'HR TV',
        'u-dewi',
    );
    const ppic = series(
        's-ppic',
        [-2, -1, 0, 1, 2, 3],
        'r-besar',
        2,
        '13:30',
        '15:00',
        'Weekly meeting PPIC',
        'u-andi',
        'Rapat rutin mingguan PPIC.',
    );
    add('r-besar', day(0, 3), '09:45', '11:50', 'PUD & TTME', 'u-bagus', {
        categoryId: 'cat-lintas',
    });
    add('r-besar', day(0, 4), '08:45', '10:15', 'Meeting VtoV', 'u-hendra');
    const koord = add(
        'r-besar',
        day(0, 4),
        '10:15',
        '11:15',
        'Koordinasi PUD',
        'u-bagus',
        { categoryId: 'cat-lintas' },
    );
    add('r-besar', day(0, 5), '13:00', '14:30', 'HR', 'u-siti');
    add('r-besar', day(0, 5), '14:30', '16:30', 'PPIC dengan tamu', 'u-andi', {
        categoryId: 'cat-tamu',
        note: 'Tamu dari customer, 6 orang. Mohon siapkan air mineral.',
    });
    const vtovBatal = add(
        'r-besar',
        day(0, 4),
        '13:00',
        '13:30',
        'Meeting VtoV with FJJ',
        'u-hendra',
        {
            status: 'batal',
            cancelledBy: actorOf('u-hendra'),
            cancelledAt: hoursAgo(20),
            cancelReason: 'Jadwal tamu dari FJJ mundur.',
        },
    );
    add('r-besar', day(-1, 4), '08:45', '10:15', 'Meeting VtoV', 'u-hendra');
    add('r-besar', day(-1, 5), '13:00', '14:30', 'HR', 'u-siti');
    add('r-besar', day(1, 3), '09:45', '11:15', 'Review KPI PUD', 'u-bagus');

    // Meeting Kecil
    const prod = series(
        's-prod',
        [-2, -1, 0, 1, 2],
        'r-kecil',
        1,
        '08:15',
        '09:15',
        'Briefing produksi',
        'u-yoga',
    );
    add(
        'r-kecil',
        day(0, 3),
        '13:00',
        '14:00',
        'Review anggaran 2027',
        'u-maya',
    );
    add(
        'r-kecil',
        day(0, 4),
        '15:00',
        '16:00',
        'Interview kandidat operator',
        'u-dewi',
    );
    add(
        'r-kecil',
        day(0, 6),
        '08:15',
        '09:45',
        'Koordinasi shift Sabtu',
        'u-yoga',
    );
    add(
        'r-kecil',
        day(1, 4),
        '10:15',
        '11:15',
        'Koordinasi jadwal produksi',
        'u-andi',
    );
    add('r-kecil', day(1, 4), '13:00', '14:00', 'Sosialisasi BPJS', 'u-siti');
    add(
        'r-kecil',
        day(-1, 3),
        '13:00',
        '14:30',
        'Evaluasi supplier',
        'u-hendra',
    );

    // Meeting Quality
    add(
        'r-quality',
        day(0, 1),
        '07:45',
        '08:15',
        'Quality morning review',
        'u-rina',
    );
    add(
        'r-quality',
        day(0, 2),
        '10:15',
        '11:50',
        'Audit internal IATF',
        'u-rina',
    );
    add(
        'r-quality',
        day(0, 4),
        '07:45',
        '08:15',
        'Quality morning review',
        'u-rina',
    );
    add(
        'r-quality',
        day(0, 5),
        '09:15',
        '10:45',
        'Analisa claim customer',
        'u-rina',
    );
    add(
        'r-quality',
        day(-1, 2),
        '10:15',
        '11:50',
        'Audit internal IATF',
        'u-rina',
    );

    // Training 1, 2, 3
    add(
        'r-training-1',
        day(0, 2),
        '13:00',
        '16:00',
        'Training K3 karyawan baru',
        'u-dewi',
    );
    add('r-training-2', day(0, 4), '08:15', '11:50', 'Training SPC', 'u-rina');
    add(
        'r-training-3',
        day(0, 6),
        '08:15',
        '11:15',
        'Training forklift',
        'u-yoga',
    );
    add('r-training-1', day(-1, 3), '08:15', '11:50', 'Training 5S', 'u-dewi');
    add('r-training-2', day(1, 1), '13:00', '16:00', 'Training APAR', 'u-dewi');

    const h = (entry: Omit<HistoryEntry, 'id'>): HistoryEntry => ({
        id: uid('h'),
        ...entry,
    });
    const history: HistoryEntry[] = [
        h({
            at: hoursAgo(400),
            actor: actorOf('u-andi'),
            action: 'dibuat',
            bookingId: ppic[0].id,
            seriesId: 's-ppic',
            count: ppic.length,
            snap: snapOf(ppic[0]),
        }),
        h({
            at: hoursAgo(398),
            actor: actorOf('u-bagus'),
            action: 'dibuat',
            bookingId: pud[0].id,
            seriesId: 's-pud',
            count: pud.length,
            snap: snapOf(pud[0]),
        }),
        h({
            at: hoursAgo(396),
            actor: actorOf('u-dewi'),
            action: 'dibuat',
            bookingId: hrtv[0].id,
            seriesId: 's-hrtv',
            count: hrtv.length,
            snap: snapOf(hrtv[0]),
        }),
        h({
            at: hoursAgo(390),
            actor: actorOf('u-yoga'),
            action: 'dibuat',
            bookingId: prod[0].id,
            seriesId: 's-prod',
            count: prod.length,
            snap: snapOf(prod[0]),
        }),
        h({
            at: hoursAgo(50),
            actor: actorOf('u-bagus'),
            action: 'dibuat',
            bookingId: koord.id,
            snap: { ...snapOf(koord), start: '13:00', end: '14:00' },
        }),
        h({
            at: hoursAgo(26),
            actor: actorOf('u-bagus'),
            action: 'diubah',
            bookingId: koord.id,
            snap: snapOf(koord),
            prev: { ...snapOf(koord), start: '13:00', end: '14:00' },
        }),
        h({
            at: hoursAgo(60),
            actor: actorOf('u-hendra'),
            action: 'dibuat',
            bookingId: vtovBatal.id,
            snap: snapOf(vtovBatal),
        }),
        h({
            at: hoursAgo(20),
            actor: actorOf('u-hendra'),
            action: 'dibatalkan',
            bookingId: vtovBatal.id,
            snap: snapOf(vtovBatal),
            reason: 'Jadwal tamu dari FJJ mundur.',
        }),
    ];

    const departments: Department[] = DEFAULT_DEPARTMENTS.map((name, i) => ({
        id: `d${i + 1}`,
        name,
        active: true,
    }));

    return { users, departments, rooms, bookings, history, ops: DEFAULT_OPS };
}

// ---------- Store ----------

interface Store extends Db {
    role: Role;
    /** Akun yang sedang masuk; null bila mode tanpa login (tamu). */
    me: User | null;
    route: string;
    intent: Intent | null;
    toasts: Toast[];
    navigate: (path: string, intent?: Intent) => void;
    clearIntent: () => void;
    setRole: (role: Role) => void;
    login: (
        email: string,
        password: string,
    ) => { ok: true; user: User } | { ok: false; error: string };
    register: (
        input: RegisterInput,
    ) =>
        | { ok: true; user: User }
        | { ok: false; field: 'email' | 'employeeId'; error: string };
    logout: () => void;
    toast: (kind: Toast['kind'], title: string, desc?: string) => void;
    dismissToast: (id: number) => void;
    roomName: (id: string) => string;
    userOf: (id: string) => User | undefined;
    /** Nama divisi yang aktif, untuk pilihan di form. */
    deptNames: string[];
    /** Cek bentrok sekaligus evaluasi aturan prioritas (lihat lib/priority.ts). */
    decide: (
        item: Pick<Booking, 'roomId' | 'date' | 'start' | 'end'> & {
            categoryId?: string;
        },
        exclude?: string[],
    ) => ConflictDecision & { conflicts: Booking[] };
    createBookings: (items: NewBooking[], actor: Actor) => string[];
    updateBooking: (id: string, patch: BookingPatch, actor: Actor) => boolean;
    cancelBookings: (ids: string[], actor: Actor, reason?: string) => void;
    saveRoom: (input: RoomInput) => void;
    setRoomActive: (id: string, active: boolean, reason?: string) => void;
    regenerateRoomQrToken: (id: string) => string;
    deleteRoom: (id: string) => void;
    saveUser: (input: UserInput) => void;
    setUserActive: (id: string, active: boolean) => void;
    saveDepartment: (name: string, id?: string) => void;
    setDepartmentActive: (id: string, active: boolean) => void;
    deleteDepartment: (id: string) => void;
    setOps: (ops: OpsSettings) => void;
}

const StoreCtx = createContext<Store | null>(null);

// Routing memakai History API (URL bersih). Rute internal '/dashboard' dipetakan ke URL '/'.
export const toUrl = (path: string) => (path === '/dashboard' ? '/' : path);
const readPath = () => {
    const p = window.location.pathname.replace(/\/+$/, '');
    return p === '' ? '/dashboard' : p;
};

export function StoreProvider({ children }: { children: ReactNode }) {
    const [db, setDb] = useState<Db>(buildSeed);
    const [authUserId, setAuthUserId] = useState<string | null>(null);
    const [route, setRoute] = useState(readPath);
    const [intent, setIntent] = useState<Intent | null>(null);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const toastSeq = useRef(0);

    const me = authUserId
        ? (db.users.find((u) => u.id === authUserId) ?? null)
        : null;
    const role: Role = me ? me.role : 'tamu';
    const dbRef = useRef(db);
    dbRef.current = db;
    const roleRef = useRef(role);
    roleRef.current = role;

    const setRole = useCallback((next: Role) => {
        setAuthUserId(next === 'tamu' ? null : PERSONA[next]);
    }, []);

    const login = useCallback((email: string, password: string) => {
        const cleanEmail = email.trim().toLowerCase();
        const found = dbRef.current.users.find(
            (u) => u.email.toLowerCase() === cleanEmail,
        );
        if (!found || found.password !== password) {
            return {
                ok: false as const,
                error: 'Email atau kata sandi tidak sesuai.',
            };
        }
        if (!found.active) {
            return {
                ok: false as const,
                error: 'Akun ini sedang dinonaktifkan. Hubungi GA.',
            };
        }
        setAuthUserId(found.id);
        return { ok: true as const, user: found };
    }, []);

    const register = useCallback((input: RegisterInput) => {
        const cleanEmail = input.email.trim().toLowerCase();
        const cleanEmpId = input.employeeId.trim().toUpperCase();
        if (
            dbRef.current.users.some(
                (u) => u.email.toLowerCase() === cleanEmail,
            )
        ) {
            return {
                ok: false as const,
                field: 'email' as const,
                error: 'Email ini sudah terdaftar.',
            };
        }
        if (
            dbRef.current.users.some(
                (u) => u.employeeId.toLowerCase() === cleanEmpId.toLowerCase(),
            )
        ) {
            return {
                ok: false as const,
                field: 'employeeId' as const,
                error: 'NPK / ID karyawan ini sudah terdaftar.',
            };
        }
        const created: User = {
            id: uid('u'),
            name: input.name.trim().replace(/\s+/g, ' '),
            employeeId: cleanEmpId,
            email: cleanEmail,
            password: input.password,
            dept: input.dept,
            role: 'user',
            active: true,
        };
        setDb((d) => ({ ...d, users: [...d.users, created] }));
        setAuthUserId(created.id);
        return { ok: true as const, user: created };
    }, []);

    const logout = useCallback(() => {
        setAuthUserId(null);
    }, []);

    useEffect(() => {
        const onPop = () => setRoute(readPath());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const navigate = useCallback((path: string, next?: Intent) => {
        setIntent(next ?? null);
        if (readPath() !== path)
            window.history.pushState(null, '', toUrl(path));
        setRoute(path);
        window.scrollTo({ top: 0 });
    }, []);

    const dismissToast = useCallback(
        (id: number) => setToasts((t) => t.filter((x) => x.id !== id)),
        [],
    );
    const toast = useCallback(
        (kind: Toast['kind'], title: string, desc?: string) => {
            const id = ++toastSeq.current;
            setToasts((t) => [...t.slice(-2), { id, kind, title, desc }]);
            window.setTimeout(() => dismissToast(id), 5000);
        },
        [dismissToast],
    );

    const decide = useCallback(
        (
            item: Pick<Booking, 'roomId' | 'date' | 'start' | 'end'> & {
                categoryId?: string;
            },
            exclude: string[] = [],
        ) => {
            const conflicts = conflictsFor(
                dbRef.current.bookings,
                item.roomId,
                item.date,
                item.start,
                item.end,
                exclude,
            );
            const prio = dbRef.current.ops.priority;
            return {
                conflicts,
                ...resolveConflicts(
                    prio,
                    {
                        categoryId:
                            item.categoryId ??
                            defaultCategoryId(prio.categories),
                        role: roleRef.current,
                    },
                    conflicts,
                ),
            };
        },
        [],
    );

    const overridePlan = (
        overrides: Booking[],
        by: Booking,
        actor: Actor,
        at: number,
    ) => {
        const ids = new Set(overrides.map((o) => o.id));
        const entries: HistoryEntry[] = overrides.map((o) => ({
            id: uid('h'),
            at,
            actor,
            action: 'ditimpa',
            bookingId: o.id,
            snap: snapOf(o),
            reason: `Dipindahkan oleh "${by.agenda}" (${by.bookerName}, ${by.dept}). Notifikasi dikirim ke ${o.bookerName}.`,
        }));
        const mark = (b: Booking): Booking =>
            ids.has(b.id)
                ? {
                      ...b,
                      status: 'batal',
                      cancelReason: `Dipindahkan oleh "${by.agenda}".`,
                      cancelledBy: actor,
                      cancelledAt: at,
                      overriddenBy: by.id,
                  }
                : b;
        return { entries, mark };
    };

    const createBookings = useCallback(
        (items: NewBooking[], actor: Actor) => {
            const cleanActor: Actor = {
                name: actor.name.trim().replace(/\s+/g, ' '),
                dept: actor.dept.trim(),
            };
            const defCat = defaultCategoryId(
                dbRef.current.ops.priority.categories,
            );
            const seriesId = items.length > 1 ? uid('s') : undefined;
            const at = Date.now();
            const created: Booking[] = [];
            const entries: HistoryEntry[] = [];
            const marks: ((b: Booking) => Booking)[] = [];
            for (const it of items) {
                const d = decide(it);
                if (!d.allowed) return [];
                const b: Booking = {
                    ...it,
                    categoryId: it.categoryId ?? defCat,
                    bookerEmail: it.bookerEmail?.trim() || undefined,
                    id: uid('b'),
                    bookerName: cleanActor.name,
                    dept: cleanActor.dept,
                    status: 'terjadwal',
                    createdAt: at,
                    seriesId,
                };
                created.push(b);
                if (d.overrides.length) {
                    const o = overridePlan(d.overrides, b, cleanActor, at);
                    entries.push(...o.entries);
                    marks.push(o.mark);
                }
            }
            if (created.length === 0) return [];
            entries.unshift({
                id: uid('h'),
                at,
                actor: cleanActor,
                action: 'dibuat',
                bookingId: created[0].id,
                seriesId,
                count: created.length,
                snap: snapOf(created[0]),
            });
            setDb((d) => ({
                ...d,
                bookings: [
                    ...d.bookings.map((b) => marks.reduce((x, m) => m(x), b)),
                    ...created,
                ],
                history: [...d.history, ...entries],
            }));
            return created.map((c) => c.id);
        },
        [decide],
    );

    const updateBooking = useCallback(
        (id: string, patch: BookingPatch, actor: Actor) => {
            const cleanActor: Actor = {
                name: actor.name.trim().replace(/\s+/g, ' '),
                dept: actor.dept.trim(),
            };
            const b = dbRef.current.bookings.find((x) => x.id === id);
            if (!b) return false;
            const nb: Booking = { ...b, ...patch };
            const d = decide(nb, [id]);
            if (!d.allowed) return false;
            const at = Date.now();
            const entry: HistoryEntry = {
                id: uid('h'),
                at,
                actor: cleanActor,
                action: 'diubah',
                bookingId: id,
                snap: snapOf(nb),
                prev: snapOf(b),
            };
            const o = overridePlan(d.overrides, nb, cleanActor, at);
            setDb((cur) => ({
                ...cur,
                bookings: cur.bookings.map((x) =>
                    x.id === id ? nb : o.mark(x),
                ),
                history: [...cur.history, entry, ...o.entries],
            }));
            return true;
        },
        [decide],
    );

    const cancelBookings = useCallback(
        (ids: string[], actor: Actor, reason?: string) => {
            const cleanActor: Actor = {
                name: actor.name.trim().replace(/\s+/g, ' '),
                dept: actor.dept.trim(),
            };
            const at = Date.now();
            const set = new Set(ids);
            const clean = reason?.trim() || undefined;
            setDb((d) => {
                const entries: HistoryEntry[] = d.bookings
                    .filter((b) => set.has(b.id) && b.status === 'terjadwal')
                    .map((b) => ({
                        id: `h-${b.id}-${at}`,
                        at,
                        actor: cleanActor,
                        action: 'dibatalkan',
                        bookingId: b.id,
                        snap: snapOf(b),
                        reason: clean,
                    }));
                return {
                    ...d,
                    bookings: d.bookings.map((b) =>
                        set.has(b.id) && b.status === 'terjadwal'
                            ? {
                                  ...b,
                                  status: 'batal',
                                  cancelReason: clean,
                                  cancelledBy: cleanActor,
                                  cancelledAt: at,
                              }
                            : b,
                    ),
                    history: [...d.history, ...entries],
                };
            });
        },
        [],
    );

    const saveRoom = useCallback((input: RoomInput) => {
        setDb((d) => {
            if (input.id)
                return {
                    ...d,
                    rooms: d.rooms.map((r) =>
                        r.id === input.id ? { ...r, ...input, id: r.id } : r,
                    ),
                };
            return {
                ...d,
                rooms: [
                    ...d.rooms,
                    {
                        ...input,
                        id: uid('r'),
                        active: true,
                        qrToken: makeQrToken(),
                    },
                ],
            };
        });
    }, []);
    const regenerateRoomQrToken = useCallback((id: string) => {
        const token = makeQrToken();
        setDb((d) => ({
            ...d,
            rooms: d.rooms.map((r) =>
                r.id === id ? { ...r, qrToken: token } : r,
            ),
        }));
        return token;
    }, []);
    const setRoomActive = useCallback(
        (id: string, active: boolean, reason?: string) => {
            setDb((d) => ({
                ...d,
                rooms: d.rooms.map((r) =>
                    r.id === id
                        ? {
                              ...r,
                              active,
                              inactiveReason: active
                                  ? undefined
                                  : reason?.trim() || undefined,
                          }
                        : r,
                ),
            }));
        },
        [],
    );
    const deleteRoom = useCallback((id: string) => {
        setDb((d) => ({ ...d, rooms: d.rooms.filter((r) => r.id !== id) }));
    }, []);
    const saveUser = useCallback((input: UserInput) => {
        setDb((d) => {
            if (input.id)
                return {
                    ...d,
                    users: d.users.map((u) =>
                        u.id === input.id
                            ? {
                                  ...u,
                                  ...input,
                                  password: input.password || u.password,
                                  id: u.id,
                              }
                            : u,
                    ),
                };
            return {
                ...d,
                users: [
                    ...d.users,
                    {
                        ...input,
                        password: input.password || 'password123',
                        id: uid('u'),
                        active: true,
                    },
                ],
            };
        });
    }, []);
    const setUserActive = useCallback((id: string, active: boolean) => {
        setDb((d) => ({
            ...d,
            users: d.users.map((u) => (u.id === id ? { ...u, active } : u)),
        }));
    }, []);
    const saveDepartment = useCallback((name: string, id?: string) => {
        setDb((d) => {
            if (id) {
                const prev = d.departments.find((x) => x.id === id);
                if (!prev) return d;
                const oldName = prev.name;
                return {
                    ...d,
                    departments: d.departments.map((x) =>
                        x.id === id ? { ...x, name } : x,
                    ),
                    // Ikut perbarui nama divisi pada data existing agar konsisten di filter & laporan.
                    users: d.users.map((u) =>
                        u.dept === oldName ? { ...u, dept: name } : u,
                    ),
                    bookings: d.bookings.map((b) =>
                        b.dept === oldName ? { ...b, dept: name } : b,
                    ),
                };
            }
            return {
                ...d,
                departments: [
                    ...d.departments,
                    { id: uid('d'), name, active: true },
                ],
            };
        });
    }, []);
    const setDepartmentActive = useCallback((id: string, active: boolean) => {
        setDb((d) => ({
            ...d,
            departments: d.departments.map((x) =>
                x.id === id ? { ...x, active } : x,
            ),
        }));
    }, []);
    const deleteDepartment = useCallback((id: string) => {
        setDb((d) => ({
            ...d,
            departments: d.departments.filter((x) => x.id !== id),
        }));
    }, []);
    const setOps = useCallback(
        (ops: OpsSettings) => setDb((d) => ({ ...d, ops })),
        [],
    );

    const deptNames = useMemo(
        () =>
            db.departments
                .filter((x) => x.active)
                .map((x) => x.name)
                .sort((a, b) => a.localeCompare(b)),
        [db.departments],
    );

    const value = useMemo<Store>(
        () => ({
            ...db,
            role,
            me,
            route,
            intent,
            toasts,
            navigate,
            clearIntent: () => setIntent(null),
            setRole,
            login,
            register,
            logout,
            toast,
            dismissToast,
            roomName: (id: string) =>
                db.rooms.find((r) => r.id === id)?.name ?? 'Ruangan dihapus',
            userOf: (id: string) => db.users.find((u) => u.id === id),
            deptNames,
            decide,
            createBookings,
            updateBooking,
            cancelBookings,
            saveRoom,
            setRoomActive,
            regenerateRoomQrToken,
            deleteRoom,
            saveUser,
            setUserActive,
            saveDepartment,
            setDepartmentActive,
            deleteDepartment,
            setOps,
        }),
        [
            db,
            role,
            me,
            route,
            intent,
            toasts,
            navigate,
            setRole,
            login,
            register,
            logout,
            toast,
            dismissToast,
            deptNames,
            decide,
            createBookings,
            updateBooking,
            cancelBookings,
            saveRoom,
            setRoomActive,
            regenerateRoomQrToken,
            deleteRoom,
            saveUser,
            setUserActive,
            saveDepartment,
            setDepartmentActive,
            deleteDepartment,
            setOps,
        ],
    );

    return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
    const s = useContext(StoreCtx);
    if (!s) throw new Error('useStore must be used inside StoreProvider');
    return s;
}

export const isOperationalDay = (ops: OpsSettings, date: string) =>
    ops.days.includes(weekdayOf(date));

/**
 * Tanggal maksimal penjadwalan ruang rapat (inklusif), atau null bila tanpa batas.
 * Dihitung dari awal pekan ini ditambah maxAdvanceMonths, hingga akhir hari operasional pada pekan tersebut.
 */
export function maxAdvanceDate(ops: OpsSettings, today: string): string | null {
    if (!ops.maxAdvanceEnabled) return null;
    const months = Math.max(1, Math.round(ops.maxAdvanceMonths));
    const target = addMonths(currentWeekStart(today), months);
    const targetMon = mondayOf(target);
    for (let i = 6; i >= 0; i--) {
        const d = addDays(targetMon, i);
        if (isOperationalDay(ops, d)) return d;
    }
    return addDays(targetMon, 6);
}

/** Kelompokkan ruangan berdasarkan field lokasi (menjaga urutan kemunculan lokasi). */
export function groupRoomsByLocation(
    rooms: Room[],
): { location: string; rooms: Room[] }[] {
    const groups: { location: string; rooms: Room[] }[] = [];
    const byLoc = new Map<string, Room[]>();
    for (const r of rooms) {
        const key = r.location.trim() || 'Lainnya';
        let list = byLoc.get(key);
        if (!list) {
            list = [];
            byLoc.set(key, list);
            groups.push({ location: key, rooms: list });
        }
        list.push(r);
    }
    return groups;
}
