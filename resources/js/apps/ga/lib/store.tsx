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
    currentWeekStart,
    fmtDayMed,
    fmtRange,
    todayIso,
    toMin,
    weekdayOf,
} from './time';

// ---------- Types ----------

export type Role = 'karyawan' | 'ga';

export interface User {
    id: string;
    name: string;
    dept: string;
    role: Role;
    active: boolean;
}

export interface Room {
    id: string;
    name: string;
    location: string;
    plant: string;
    capacity: number | null;
    facilities: string[];
    active: boolean;
}

export interface Booking {
    id: string;
    roomId: string;
    date: string;
    start: string;
    end: string;
    agenda: string;
    note: string;
    userId: string;
    dept: string;
    status: 'terjadwal' | 'batal';
    seriesId?: string;
    createdAt: number;
    cancelReason?: string;
    cancelledBy?: string;
    cancelledAt?: number;
}

export interface Slot {
    start: string;
    end: string;
}

export interface OpsSettings {
    days: number[];
    slots: Slot[];
}

export interface Snap {
    roomId: string;
    date: string;
    start: string;
    end: string;
    agenda: string;
    userId: string;
    dept: string;
}

export interface HistoryEntry {
    id: string;
    at: number;
    actorId: string;
    action: 'dibuat' | 'diubah' | 'dibatalkan';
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
>;
export type BookingPatch = Partial<
    Pick<Booking, 'roomId' | 'date' | 'start' | 'end' | 'agenda' | 'note'>
>;
export type RoomInput = Omit<Room, 'id' | 'active'> & { id?: string };
export type UserInput = Omit<User, 'id' | 'active'> & { id?: string };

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
}

// ---------- Constants ----------

export const DEPARTMENTS = [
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
export const FACILITIES = [
    'Proyektor',
    'Layar TV',
    'Papan tulis',
    'Video conference',
    'Pengeras suara',
];
export const WORK_DAYS = [1, 2, 3, 4, 5, 6];

const SLOT_TIMES =
    '07:15-07:45 07:45-08:15 08:15-08:45 08:45-09:15 09:15-09:45 09:45-10:15 10:15-10:45 10:45-11:15 11:15-11:50 12:30-13:00 13:00-13:30 13:30-14:00 14:00-14:30 14:30-15:00 15:00-15:30 15:30-16:00 16:00-16:30 16:30-17:00 17:00-17:30 17:30-18:00';
export const DEFAULT_SLOTS: Slot[] = SLOT_TIMES.split(' ').map((p) => {
    const [start, end] = p.split('-');
    return { start, end };
});
export const DEFAULT_OPS: OpsSettings = {
    days: [...WORK_DAYS],
    slots: DEFAULT_SLOTS,
};

/** Prototype personas used by the role switch in the account menu. */
export const PERSONA: Record<Role, string> = {
    karyawan: 'u-andi',
    ga: 'u-dewi',
};

let idSeq = 1000;
export const uid = (prefix: string) => `${prefix}${++idSeq}`;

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
    userId: b.userId,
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
    rooms: Room[];
    bookings: Booking[];
    history: HistoryEntry[];
    ops: OpsSettings;
}

function buildSeed(): Db {
    const users: User[] = [
        {
            id: 'u-andi',
            name: 'Andi Pratama',
            dept: 'PPIC',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-dewi',
            name: 'Dewi Lestari',
            dept: 'HRGA',
            role: 'ga',
            active: true,
        },
        {
            id: 'u-siti',
            name: 'Siti Rahmawati',
            dept: 'HRGA',
            role: 'ga',
            active: true,
        },
        {
            id: 'u-bagus',
            name: 'Bagus Santoso',
            dept: 'PUD',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-rina',
            name: 'Rina Wulandari',
            dept: 'Quality',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-hendra',
            name: 'Hendra Gunawan',
            dept: 'Engineering',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-yoga',
            name: 'Yoga Prasetyo',
            dept: 'Produksi',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-maya',
            name: 'Maya Kartika',
            dept: 'Finance',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-teguh',
            name: 'Teguh Wibowo',
            dept: 'IT',
            role: 'karyawan',
            active: true,
        },
        {
            id: 'u-fajar',
            name: 'Fajar Nugroho',
            dept: 'Purchasing',
            role: 'karyawan',
            active: false,
        },
    ];
    const deptOf = (id: string) => users.find((u) => u.id === id)!.dept;
    const rooms: Room[] = [
        {
            id: 'r-besar',
            name: 'Meeting Besar',
            location: 'Office depan',
            plant: '',
            capacity: null,
            facilities: [],
            active: true,
        },
        {
            id: 'r-kecil',
            name: 'Meeting Kecil',
            location: 'Office depan',
            plant: '',
            capacity: null,
            facilities: [],
            active: true,
        },
        {
            id: 'r-quality',
            name: 'Meeting Quality',
            location: 'Office 2',
            plant: '',
            capacity: null,
            facilities: [],
            active: true,
        },
        {
            id: 'r-training',
            name: 'Training 123',
            location: 'Office 2',
            plant: '',
            capacity: null,
            facilities: [],
            active: true,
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
        const b: Booking = {
            id: `b${++n}`,
            roomId,
            date,
            start,
            end,
            agenda,
            note: '',
            userId,
            dept: deptOf(userId),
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
    add('r-besar', day(0, 3), '09:45', '11:50', 'PUD & TTME', 'u-bagus');
    add('r-besar', day(0, 4), '08:45', '10:15', 'Meeting VtoV', 'u-hendra');
    const koord = add(
        'r-besar',
        day(0, 4),
        '10:15',
        '11:15',
        'Koordinasi PUD',
        'u-bagus',
    );
    add('r-besar', day(0, 5), '13:00', '14:30', 'HR', 'u-siti');
    add('r-besar', day(0, 5), '14:30', '16:30', 'PPIC dengan tamu', 'u-andi', {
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
            cancelledBy: 'u-hendra',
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

    // Training 123
    add(
        'r-training',
        day(0, 2),
        '13:00',
        '16:00',
        'Training K3 karyawan baru',
        'u-dewi',
    );
    add('r-training', day(0, 4), '08:15', '11:50', 'Training SPC', 'u-rina');
    add(
        'r-training',
        day(0, 6),
        '08:15',
        '11:15',
        'Training forklift',
        'u-yoga',
    );
    add('r-training', day(-1, 3), '08:15', '11:50', 'Training 5S', 'u-dewi');
    add('r-training', day(1, 1), '13:00', '16:00', 'Training APAR', 'u-dewi');

    const h = (entry: Omit<HistoryEntry, 'id'>): HistoryEntry => ({
        id: uid('h'),
        ...entry,
    });
    const history: HistoryEntry[] = [
        h({
            at: hoursAgo(400),
            actorId: 'u-andi',
            action: 'dibuat',
            bookingId: ppic[0].id,
            seriesId: 's-ppic',
            count: ppic.length,
            snap: snapOf(ppic[0]),
        }),
        h({
            at: hoursAgo(398),
            actorId: 'u-bagus',
            action: 'dibuat',
            bookingId: pud[0].id,
            seriesId: 's-pud',
            count: pud.length,
            snap: snapOf(pud[0]),
        }),
        h({
            at: hoursAgo(396),
            actorId: 'u-dewi',
            action: 'dibuat',
            bookingId: hrtv[0].id,
            seriesId: 's-hrtv',
            count: hrtv.length,
            snap: snapOf(hrtv[0]),
        }),
        h({
            at: hoursAgo(390),
            actorId: 'u-yoga',
            action: 'dibuat',
            bookingId: prod[0].id,
            seriesId: 's-prod',
            count: prod.length,
            snap: snapOf(prod[0]),
        }),
        h({
            at: hoursAgo(50),
            actorId: 'u-bagus',
            action: 'dibuat',
            bookingId: koord.id,
            snap: { ...snapOf(koord), start: '13:00', end: '14:00' },
        }),
        h({
            at: hoursAgo(26),
            actorId: 'u-bagus',
            action: 'diubah',
            bookingId: koord.id,
            snap: snapOf(koord),
            prev: { ...snapOf(koord), start: '13:00', end: '14:00' },
        }),
        h({
            at: hoursAgo(60),
            actorId: 'u-hendra',
            action: 'dibuat',
            bookingId: vtovBatal.id,
            snap: snapOf(vtovBatal),
        }),
        h({
            at: hoursAgo(20),
            actorId: 'u-hendra',
            action: 'dibatalkan',
            bookingId: vtovBatal.id,
            snap: snapOf(vtovBatal),
            reason: 'Jadwal tamu dari FJJ mundur.',
        }),
    ];

    return { users, rooms, bookings, history, ops: DEFAULT_OPS };
}

// ---------- Store ----------

interface Store extends Db {
    role: Role;
    me: User;
    route: string;
    intent: Intent | null;
    toasts: Toast[];
    navigate: (path: string, intent?: Intent) => void;
    clearIntent: () => void;
    setRole: (role: Role) => void;
    toast: (kind: Toast['kind'], title: string, desc?: string) => void;
    dismissToast: (id: number) => void;
    roomName: (id: string) => string;
    userOf: (id: string) => User | undefined;
    createBookings: (items: NewBooking[]) => string[];
    updateBooking: (id: string, patch: BookingPatch) => void;
    cancelBookings: (ids: string[], reason?: string) => void;
    saveRoom: (input: RoomInput) => void;
    setRoomActive: (id: string, active: boolean) => void;
    deleteRoom: (id: string) => void;
    saveUser: (input: UserInput) => void;
    setUserActive: (id: string, active: boolean) => void;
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
    const [role, setRoleState] = useState<Role>('karyawan');
    const [route, setRoute] = useState(readPath);
    const [intent, setIntent] = useState<Intent | null>(null);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const toastSeq = useRef(0);

    const me = db.users.find((u) => u.id === PERSONA[role])!;
    const meRef = useRef(me);
    meRef.current = me;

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

    const createBookings = useCallback((items: NewBooking[]) => {
        const actor = meRef.current;
        const seriesId = items.length > 1 ? uid('s') : undefined;
        const at = Date.now();
        const created: Booking[] = items.map((it) => ({
            ...it,
            id: uid('b'),
            userId: actor.id,
            dept: actor.dept,
            status: 'terjadwal',
            createdAt: at,
            seriesId,
        }));
        const entry: HistoryEntry = {
            id: uid('h'),
            at,
            actorId: actor.id,
            action: 'dibuat',
            bookingId: created[0].id,
            seriesId,
            count: created.length,
            snap: snapOf(created[0]),
        };
        setDb((d) => ({
            ...d,
            bookings: [...d.bookings, ...created],
            history: [...d.history, entry],
        }));
        return created.map((c) => c.id);
    }, []);

    const updateBooking = useCallback((id: string, patch: BookingPatch) => {
        const actor = meRef.current;
        const at = Date.now();
        const hid = uid('h');
        setDb((d) => {
            const b = d.bookings.find((x) => x.id === id);
            if (!b) return d;
            const nb = { ...b, ...patch };
            const entry: HistoryEntry = {
                id: hid,
                at,
                actorId: actor.id,
                action: 'diubah',
                bookingId: id,
                snap: snapOf(nb),
                prev: snapOf(b),
            };
            return {
                ...d,
                bookings: d.bookings.map((x) => (x.id === id ? nb : x)),
                history: [...d.history, entry],
            };
        });
    }, []);

    const cancelBookings = useCallback((ids: string[], reason?: string) => {
        const actor = meRef.current;
        const at = Date.now();
        const set = new Set(ids);
        const clean = reason?.trim() || undefined;
        setDb((d) => {
            const entries: HistoryEntry[] = d.bookings
                .filter((b) => set.has(b.id) && b.status === 'terjadwal')
                .map((b) => ({
                    id: `h-${b.id}-${at}`,
                    at,
                    actorId: actor.id,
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
                              cancelledBy: actor.id,
                              cancelledAt: at,
                          }
                        : b,
                ),
                history: [...d.history, ...entries],
            };
        });
    }, []);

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
                rooms: [...d.rooms, { ...input, id: uid('r'), active: true }],
            };
        });
    }, []);
    const setRoomActive = useCallback((id: string, active: boolean) => {
        setDb((d) => ({
            ...d,
            rooms: d.rooms.map((r) => (r.id === id ? { ...r, active } : r)),
        }));
    }, []);
    const deleteRoom = useCallback((id: string) => {
        setDb((d) => ({ ...d, rooms: d.rooms.filter((r) => r.id !== id) }));
    }, []);
    const saveUser = useCallback((input: UserInput) => {
        setDb((d) => {
            if (input.id)
                return {
                    ...d,
                    users: d.users.map((u) =>
                        u.id === input.id ? { ...u, ...input, id: u.id } : u,
                    ),
                };
            return {
                ...d,
                users: [...d.users, { ...input, id: uid('u'), active: true }],
            };
        });
    }, []);
    const setUserActive = useCallback((id: string, active: boolean) => {
        setDb((d) => ({
            ...d,
            users: d.users.map((u) => (u.id === id ? { ...u, active } : u)),
        }));
    }, []);
    const setOps = useCallback(
        (ops: OpsSettings) => setDb((d) => ({ ...d, ops })),
        [],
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
            setRole: setRoleState,
            toast,
            dismissToast,
            roomName: (id: string) =>
                db.rooms.find((r) => r.id === id)?.name ?? 'Ruangan dihapus',
            userOf: (id: string) => db.users.find((u) => u.id === id),
            createBookings,
            updateBooking,
            cancelBookings,
            saveRoom,
            setRoomActive,
            deleteRoom,
            saveUser,
            setUserActive,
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
            toast,
            dismissToast,
            createBookings,
            updateBooking,
            cancelBookings,
            saveRoom,
            setRoomActive,
            deleteRoom,
            saveUser,
            setUserActive,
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
