import {
    Fragment,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    Ban,
    ChevronLeft,
    ChevronRight,
    DoorClosed,
    MousePointerClick,
    Plus,
} from 'lucide-react';
import {
    BookingDetail,
    BookingForm,
    draftFromBooking,
    type Draft,
    type PanelState,
} from '../components/BookingPanel';
import { Sheet, SideColumn } from '../components/Panels';
import { WeekPicker } from '../components/WeekPicker';
import {
    Button,
    Card,
    CardHeader,
    cx,
    EmptyState,
    Field,
    PageHeader,
    Select,
    StatusLabel,
} from '../components/ui';
import { useIsDesktop, useNow, type Now } from '../lib/hooks';
import { canRoleOverride, defaultCategoryId } from '../lib/priority';
import {
    ALL_DAYS,
    buildRows,
    conflictsFor,
    describeChange,
    groupRoomsByLocation,
    isOperationalDay,
    maxAdvanceDate,
    spanOf,
    useStore,
    type Booking,
    type Room,
    type Slot,
    type Snap,
} from '../lib/store';
import {
    addDays,
    currentWeekStart,
    DAY_NAMES,
    DAY_SHORT,
    fmtDateRange,
    fmtDayMed,
    fmtLong,
    fmtMed,
    fmtRange,
    fmtStamp,
    fmtT,
    mondayOf,
    parseIso,
    toMin,
    weekdayOf,
} from '../lib/time';

function occupancy(
    bookings: Booking[],
    roomId: string,
    date: string,
    slots: Slot[],
) {
    const occ: (string | null)[] = slots.map(() => null);
    const blocks: { b: Booking; a: number; z: number }[] = [];
    for (const b of bookings) {
        if (b.roomId !== roomId || b.date !== date || b.status !== 'terjadwal')
            continue;
        const sp = spanOf(slots, b.start, b.end);
        if (!sp) continue;
        for (let i = sp[0]; i <= sp[1]; i++) occ[i] = b.id;
        blocks.push({ b, a: sp[0], z: sp[1] });
    }
    return { occ, blocks };
}

const isPastSlot = (date: string, slot: Slot, now: Now) =>
    date < now.date || (date === now.date && toMin(slot.end) <= now.min);

function defaultDay(dates: string[], today: string) {
    return (
        dates.find((d) => d === today) ??
        dates.find((d) => d > today) ??
        dates[0] ??
        today
    );
}

export default function JadwalPage({ qrRoom }: { qrRoom?: Room } = {}) {
    const s = useStore();
    const isDesktop = useIsDesktop();
    const now = useNow();
    const allRooms = useMemo(
        () =>
            qrRoom
                ? s.rooms.filter(
                      (r) =>
                          r.location.trim().toLowerCase() ===
                          qrRoom.location.trim().toLowerCase(),
                  )
                : s.rooms,
        [s.rooms, qrRoom],
    );
    const activeRooms = useMemo(
        () => allRooms.filter((r) => r.active),
        [allRooms],
    );
    const maxDate = useMemo(
        () => maxAdvanceDate(s.ops, now.date),
        [s.ops, now.date],
    );
    const allowOverlap = canRoleOverride(s.ops.priority, s.role);
    const roomGroups = useMemo(
        () => groupRoomsByLocation(allRooms),
        [allRooms],
    );
    const [weekStart, setWeekStart] = useState(() =>
        currentWeekStart(now.date),
    );
    const [roomId, setRoomId] = useState<string>(() => {
        if (qrRoom) return qrRoom.id;
        const want = s.intent?.roomId;
        return (
            (want && allRooms.some((r) => r.id === want)
                ? want
                : (activeRooms[0]?.id ?? allRooms[0]?.id)) ?? ''
        );
    });
    const [panel, setPanel] = useState<PanelState>(null);
    const [flash, setFlash] = useState<string[]>([]);
    const weekDates = useMemo(
        () =>
            ALL_DAYS.filter((wd) => s.ops.days.includes(wd)).map((wd) =>
                addDays(weekStart, wd === 0 ? 6 : wd - 1),
            ),
        [s.ops.days, weekStart],
    );
    const [day, setDay] = useState(() => defaultDay(weekDates, now.date));
    const [pick, setPick] = useState<{ date: string; idx: number } | null>(
        null,
    );
    const [pickErr, setPickErr] = useState('');

    useEffect(() => {
        if (qrRoom) {
            setRoomId(qrRoom.id);
            setPanel(null);
            setPick(null);
            setPickErr('');
        }
    }, [qrRoom?.id]);

    const room = allRooms.find((r) => r.id === roomId);
    const roomKey = allRooms.map((r) => r.id).join(',');
    useEffect(() => {
        if (!allRooms.some((r) => r.id === roomId))
            setRoomId(activeRooms[0]?.id ?? allRooms[0]?.id ?? '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [roomKey]);

    useEffect(() => {
        if (!weekDates.includes(day)) setDay(defaultDay(weekDates, now.date));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [weekDates.join()]);

    useEffect(() => {
        if (!flash.length) return;
        const t = window.setTimeout(() => setFlash([]), 2400);
        return () => window.clearTimeout(t);
    }, [flash]);

    const syncView = useCallback((date: string) => {
        setWeekStart((ws) =>
            date >= ws && date <= addDays(ws, 6) ? ws : mondayOf(date),
        );
        setDay(date);
    }, []);

    function firstFree(rid: string, from: string) {
        for (let i = 0; i < 90; i++) {
            const d = addDays(from, i);
            if (maxDate && d > maxDate) break;
            if (!isOperationalDay(s.ops, d)) continue;
            for (const sl of s.ops.slots) {
                if (isPastSlot(d, sl, now)) continue;
                if (
                    conflictsFor(s.bookings, rid, d, sl.start, sl.end)
                        .length === 0
                )
                    return { date: d, start: sl.start, end: sl.end };
            }
        }
        return null;
    }

    function openNew(rid: string, preferDate?: string) {
        const base =
            weekStart > now.date && (!maxDate || weekStart <= maxDate)
                ? weekStart
                : now.date;
        const from =
            preferDate &&
            preferDate >= now.date &&
            (!maxDate || preferDate <= maxDate)
                ? preferDate
                : base;
        const first = s.ops.slots[0] ?? { start: '07:15', end: '07:45' };
        const f = firstFree(rid, from) ?? {
            date: from,
            start: first.start,
            end: first.end,
        };
        const defUntil = addDays(f.date, 28);
        setRoomId(rid);
        setPick(null);
        setPanel({
            mode: 'new',
            draft: {
                roomId: rid,
                ...f,
                agenda: '',
                note: '',
                actorName: s.me?.name ?? '',
                actorDept: s.me?.dept ?? '',
                actorEmail: s.me?.email ?? '',
                categoryId: defaultCategoryId(s.ops.priority.categories),
                repeat: false,
                until: maxDate && defUntil > maxDate ? maxDate : defUntil,
            },
        });
        syncView(f.date);
    }

    // Arriving from the dashboard ("Pesan ruangan" or a room row).
    useEffect(() => {
        const it = s.intent;
        if (!it) return;
        s.clearIntent();
        if (it.bookingId) {
            const b = s.bookings.find((x) => x.id === it.bookingId);
            if (b) {
                if (allRooms.some((r) => r.id === b.roomId))
                    setRoomId(b.roomId);
                syncView(b.date);
                setPanel({ mode: 'detail', bookingId: b.id });
                return;
            }
        }
        const rid =
            it.roomId && allRooms.some((r) => r.id === it.roomId)
                ? it.roomId
                : roomId;
        if (rid) setRoomId(rid);
        if (it.openNew) {
            const target =
                allRooms.find((r) => r.id === rid && r.active)?.id ??
                activeRooms[0]?.id;
            if (target) openNew(target);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.intent]);

    const updateDraft = useCallback(
        (patch: Partial<Draft>) => {
            setPanel((p) =>
                p && p.mode !== 'detail'
                    ? { ...p, draft: { ...p.draft, ...patch } }
                    : p,
            );
            if (patch.roomId) setRoomId(patch.roomId);
            if (patch.date) syncView(patch.date);
        },
        [syncView],
    );

    const onPick = useCallback(
        (date: string, i0: number, i1: number) => {
            const sl = s.ops.slots;
            const start = sl[i0].start;
            const end = sl[i1].end;
            setPanel((p) => {
                if (p && p.mode !== 'detail')
                    return {
                        ...p,
                        draft: {
                            ...p.draft,
                            roomId,
                            date,
                            start,
                            end,
                            until: p.draft.repeat
                                ? p.draft.until
                                : addDays(date, 28),
                        },
                    };
                return {
                    mode: 'new',
                    draft: {
                        roomId,
                        date,
                        start,
                        end,
                        agenda: '',
                        note: '',
                        actorName: s.me?.name ?? '',
                        actorDept: s.me?.dept ?? '',
                        actorEmail: s.me?.email ?? '',
                        categoryId: defaultCategoryId(
                            s.ops.priority.categories,
                        ),
                        repeat: false,
                        until: addDays(date, 28),
                    },
                };
            });
            setDay(date);
        },
        [
            roomId,
            s.ops.slots,
            s.ops.priority.categories,
            s.me?.name,
            s.me?.dept,
            s.me?.email,
        ],
    );

    const close = useCallback(() => setPanel(null), []);
    const openDetail = useCallback((id: string) => {
        setPick(null);
        setPanel({ mode: 'detail', bookingId: id });
    }, []);

    function shiftWeek(n: number) {
        const ws = addDays(weekStart, n * 7);
        setWeekStart(ws);
        setDay(addDays(day, n * 7));
        setPick(null);
        setPickErr('');
    }
    function selectWeek(monday: string, pickedDate: string) {
        setWeekStart(monday);
        const dates = ALL_DAYS.filter((wd) => s.ops.days.includes(wd)).map(
            (wd) => addDays(monday, wd === 0 ? 6 : wd - 1),
        );
        setDay(
            dates.includes(pickedDate)
                ? pickedDate
                : defaultDay(dates, now.date),
        );
        setPick(null);
        setPickErr('');
    }
    function thisWeek() {
        const ws = currentWeekStart(now.date);
        setWeekStart(ws);
        setDay(
            defaultDay(
                ALL_DAYS.filter((wd) => s.ops.days.includes(wd)).map((wd) =>
                    addDays(ws, wd === 0 ? 6 : wd - 1),
                ),
                now.date,
            ),
        );
        setPick(null);
        setPickErr('');
    }
    const weekFrom = weekDates[0] ?? weekStart;
    const weekTo = weekDates[weekDates.length - 1] ?? weekStart;
    const weekLabel = fmtDateRange(weekFrom, weekTo);

    const selection =
        panel && panel.mode !== 'detail' && panel.draft.roomId === roomId
            ? {
                  date: panel.draft.date,
                  start: panel.draft.start,
                  end: panel.draft.end,
              }
            : null;
    const activeId = panel && panel.mode !== 'new' ? panel.bookingId : null;

    const panelContent =
        panel &&
        (panel.mode === 'detail' ? (
            <BookingDetail
                key={panel.bookingId}
                bookingId={panel.bookingId}
                onClose={close}
                onEdit={(b) =>
                    setPanel({
                        mode: 'edit',
                        bookingId: b.id,
                        draft: draftFromBooking(b, s.me),
                    })
                }
                onCancelled={close}
            />
        ) : (
            <BookingForm
                key={panel.mode === 'edit' ? panel.bookingId : 'new'}
                mode={panel.mode}
                bookingId={panel.mode === 'edit' ? panel.bookingId : undefined}
                draft={panel.draft}
                onChange={updateDraft}
                onClose={close}
                autoFocus={isDesktop}
                allowedLocation={qrRoom?.location}
                onSaved={(ids) => {
                    close();
                    setFlash(ids);
                }}
            />
        ));

    const weekNav = (
        <div className="flex items-center gap-2">
            <Button
                iconOnly
                icon={ChevronLeft}
                aria-label="Pekan sebelumnya"
                title="Pekan sebelumnya"
                onClick={() => shiftWeek(-1)}
            />
            <WeekPicker
                weekStart={weekStart}
                weekFrom={weekFrom}
                weekTo={weekTo}
                today={now.date}
                opDays={s.ops.days}
                maxDate={maxDate}
                desktop
                onSelectWeek={selectWeek}
                onThisWeek={thisWeek}
            />
            <Button
                iconOnly
                icon={ChevronRight}
                aria-label="Pekan berikutnya"
                title="Pekan berikutnya"
                onClick={() => shiftWeek(1)}
            />
        </div>
    );

    const noRooms = (
        <Card>
            <EmptyState
                icon={DoorClosed}
                title="Belum ada ruangan aktif"
                desc={
                    s.role === 'admin'
                        ? 'Tambah atau aktifkan ruangan di Ruang Rapat > Data Ruangan.'
                        : 'Hubungi Admin untuk menambahkan ruangan.'
                }
                action={
                    s.role === 'admin' ? (
                        <Button
                            variant="primary"
                            onClick={() => s.navigate('/meeting-rooms/rooms')}
                        >
                            Buka Data Ruangan
                        </Button>
                    ) : undefined
                }
            />
        </Card>
    );

    const selectRoom = (id: string) => {
        setRoomId(id);
        setPick(null);
        setPickErr('');
        const next = allRooms.find((r) => r.id === id);
        if (next && !next.active && panel?.mode === 'new') setPanel(null);
    };

    const bookableRoomId =
        room && room.active ? room.id : (activeRooms[0]?.id ?? '');

    const inactiveNotice = room && !room.active && (
        <Card>
            <div className="border-garis flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <div>
                    <h2 className="text-panel font-semibold">{room.name}</h2>
                    <p className="text-cap text-abu">{room.location}</p>
                </div>
                <StatusLabel tone="neutral">Nonaktif</StatusLabel>
            </div>
            <div className="flex flex-col gap-4 p-5">
                <div className="flex items-start gap-3">
                    <Ban
                        size={20}
                        className="text-abu mt-0.5 shrink-0"
                        aria-hidden
                    />
                    <div>
                        <p className="text-body font-semibold">
                            Ruangan ini tidak dapat digunakan sementara
                        </p>
                        <p className="text-cap text-abu mt-0.5">
                            Penjadwalan ditutup sementara sampai ruangan
                            diaktifkan kembali oleh Admin.
                        </p>
                    </div>
                </div>
                <div className="rounded-btn border-garis bg-latar border px-4 py-3">
                    <p className="text-cap text-abu font-semibold">Alasan</p>
                    <p className="text-body text-navy mt-0.5">
                        {room.inactiveReason ||
                            'Ruangan sedang dinonaktifkan sementara oleh Admin.'}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {activeRooms.length > 0 && (
                        <Button onClick={() => selectRoom(activeRooms[0].id)}>
                            Lihat ruangan aktif ({activeRooms[0].name})
                        </Button>
                    )}
                    {s.role === 'admin' && (
                        <Button
                            variant="ghost"
                            onClick={() => s.navigate('/meeting-rooms/rooms')}
                        >
                            Kelola di Data Ruangan
                        </Button>
                    )}
                </div>
            </div>
        </Card>
    );

    // ---------- Desktop ----------
    if (isDesktop) {
        return (
            <div>
                <PageHeader
                    title="Jadwal Ruang Rapat"
                    desc={weekLabel}
                    actions={
                        <>
                            {room?.active && weekNav}
                            <Button
                                variant="primary"
                                icon={Plus}
                                disabled={!bookableRoomId}
                                onClick={() =>
                                    bookableRoomId && openNew(bookableRoomId)
                                }
                                className="ml-2"
                            >
                                Jadwalkan ruang
                            </Button>
                        </>
                    }
                />
                {!room ? (
                    noRooms
                ) : (
                    <>
                        <div
                            role="tablist"
                            aria-label="Pilih ruangan"
                            className="flex flex-wrap items-end gap-y-3"
                        >
                            {roomGroups.map((g, gi) => (
                                <div
                                    key={g.location}
                                    className={cx(
                                        'flex flex-col gap-1',
                                        gi > 0 &&
                                            'ml-3 border-l border-garis pl-3',
                                    )}
                                >
                                    <span className="text-cap text-abu px-1 font-semibold">
                                        {g.location}
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                        {g.rooms.map((r) => (
                                            <button
                                                key={r.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={r.id === roomId}
                                                onClick={() => selectRoom(r.id)}
                                                className={cx(
                                                    'inline-flex h-11 items-center gap-2 rounded-btn px-4 text-body font-semibold transition-colors',
                                                    r.id === roomId
                                                        ? 'bg-navy text-white'
                                                        : r.active
                                                          ? 'border border-garis bg-white text-navy hover:border-abu/50'
                                                          : 'border border-dashed border-garis bg-latar/60 text-abu hover:border-abu/50 hover:text-navy',
                                                )}
                                            >
                                                <span>{r.name}</span>
                                                {!r.active && (
                                                    <span
                                                        className={cx(
                                                            'text-cap font-normal',
                                                            r.id === roomId
                                                                ? 'text-white/75'
                                                                : 'text-abu',
                                                        )}
                                                    >
                                                        · Nonaktif
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-4 flex items-start gap-4">
                            <div className="flex min-w-0 flex-1 flex-col gap-4">
                                {!room.active ? (
                                    inactiveNotice
                                ) : (
                                    <>
                                        <Card as="div">
                                            <div className="border-garis text-cap text-abu flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
                                                <span className="flex items-center gap-2">
                                                    <MousePointerClick
                                                        size={16}
                                                        aria-hidden
                                                    />
                                                    {maxDate && weekTo > maxDate
                                                        ? `Penjadwalan dibatasi maks. ${s.ops.maxAdvanceMonths} bulan sejak pekan ini (s.d. ${fmtMed(maxDate)}).`
                                                        : 'Klik kotak kosong untuk menjadwalkan, atau tarik ke bawah untuk beberapa slot.'}
                                                </span>
                                                <span>
                                                    <span className="text-navy font-semibold">
                                                        {room.name}
                                                    </span>{' '}
                                                    · {room.location}
                                                </span>
                                            </div>
                                            <WeekGrid
                                                roomId={room.id}
                                                roomName={room.name}
                                                dates={weekDates}
                                                now={now}
                                                maxDate={maxDate}
                                                allowOverlap={allowOverlap}
                                                selection={selection}
                                                activeId={activeId}
                                                flash={flash}
                                                onPick={onPick}
                                                onOpen={openDetail}
                                            />
                                        </Card>
                                        <ChangeHistory
                                            roomId={room.id}
                                            roomName={room.name}
                                            from={weekFrom}
                                            to={weekTo}
                                        />
                                    </>
                                )}
                            </div>
                            {panelContent && (
                                <SideColumn label="Panel penjadwalan">
                                    {panelContent}
                                </SideColumn>
                            )}
                        </div>
                    </>
                )}
            </div>
        );
    }

    // ---------- Phone ----------
    const dayOcc = room
        ? occupancy(s.bookings, room.id, day, s.ops.slots)
        : null;
    const draftRange =
        selection && selection.date === day
            ? spanOf(s.ops.slots, selection.start, selection.end)
            : null;

    function onTap(idx: number) {
        if (maxDate && day > maxDate) return;
        setPickErr('');
        if (!pick || pick.date !== day || idx < pick.idx) {
            setPick({ date: day, idx });
            return;
        }
        if (!allowOverlap) {
            for (let i = pick.idx; i <= idx; i++) {
                if (dayOcc?.occ[i]) {
                    setPickErr(
                        `Rentang melewati jadwal yang sudah terisi. Pilih jam selesai sebelum ${fmtT(s.ops.slots[i].start)}.`,
                    );
                    return;
                }
            }
        }
        onPick(day, pick.idx, idx);
        setPick(null);
    }

    return (
        <div className={cx(pick && 'pb-28')}>
            <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-page font-bold">Jadwal Ruang Rapat</h1>
                    <p className="text-cap text-abu">{weekLabel}</p>
                </div>
                <Button
                    variant="primary"
                    icon={Plus}
                    disabled={!bookableRoomId}
                    onClick={() =>
                        bookableRoomId && openNew(bookableRoomId, day)
                    }
                >
                    Jadwalkan
                </Button>
            </div>
            {room?.active && (
                <div className="mb-3 grid grid-cols-[44px_1fr_44px] gap-2">
                    <Button
                        iconOnly
                        icon={ChevronLeft}
                        aria-label="Pekan sebelumnya"
                        onClick={() => shiftWeek(-1)}
                    />
                    <WeekPicker
                        weekStart={weekStart}
                        weekFrom={weekFrom}
                        weekTo={weekTo}
                        today={now.date}
                        opDays={s.ops.days}
                        maxDate={maxDate}
                        desktop={false}
                        onSelectWeek={selectWeek}
                        onThisWeek={thisWeek}
                    />
                    <Button
                        iconOnly
                        icon={ChevronRight}
                        aria-label="Pekan berikutnya"
                        onClick={() => shiftWeek(1)}
                    />
                </div>
            )}
            {!room ? (
                noRooms
            ) : (
                <>
                    <div className="mb-3">
                        <Field label="Ruangan" htmlFor="mobile-room">
                            <Select
                                id="mobile-room"
                                value={roomId}
                                onChange={(e) => selectRoom(e.target.value)}
                            >
                                {roomGroups.map((g) => (
                                    <optgroup
                                        key={g.location}
                                        label={g.location}
                                    >
                                        {g.rooms.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.name}
                                                {r.active ? '' : ' (Nonaktif)'}
                                            </option>
                                        ))}
                                    </optgroup>
                                ))}
                            </Select>
                        </Field>
                    </div>
                    {!room.active ? (
                        inactiveNotice
                    ) : (
                        <>
                            <div
                                role="tablist"
                                aria-label="Pilih hari"
                                className="mb-4 grid gap-1"
                                style={{
                                    gridTemplateColumns: `repeat(${weekDates.length}, minmax(0, 1fr))`,
                                }}
                            >
                                {weekDates.map((d) => {
                                    const active = d === day;
                                    return (
                                        <button
                                            key={d}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            aria-label={fmtLong(d)}
                                            onClick={() => {
                                                setDay(d);
                                                setPick(null);
                                                setPickErr('');
                                            }}
                                            className={cx(
                                                'flex h-14 min-w-0 flex-col items-center justify-center rounded-btn',
                                                active
                                                    ? 'bg-navy text-white'
                                                    : 'border border-garis bg-white',
                                                !active &&
                                                    d < now.date &&
                                                    'text-abu',
                                            )}
                                        >
                                            <span className="text-cap">
                                                {DAY_SHORT[weekdayOf(d)]}
                                            </span>
                                            <span className="text-body font-semibold">
                                                {parseIso(d).getDate()}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-body font-semibold">
                                    {fmtLong(day)}
                                    {day === now.date && (
                                        <span className="text-abu font-normal">
                                            {' '}
                                            · Hari ini
                                        </span>
                                    )}
                                </p>
                            </div>
                            <p className="text-cap text-abu mb-3">
                                {maxDate && day > maxDate
                                    ? `Di luar batas penjadwalan (maks. s.d. ${fmtMed(maxDate)}).`
                                    : 'Ketuk jam mulai, lalu ketuk jam selesai.'}
                            </p>
                            <DayList
                                date={day}
                                now={now}
                                maxDate={maxDate}
                                occ={dayOcc!}
                                pickIdx={
                                    pick && pick.date === day ? pick.idx : null
                                }
                                range={draftRange}
                                onTap={onTap}
                                onOpen={openDetail}
                            />
                            <div className="mt-4">
                                <ChangeHistory
                                    roomId={room.id}
                                    roomName={room.name}
                                    from={weekFrom}
                                    to={weekTo}
                                />
                            </div>
                        </>
                    )}
                </>
            )}

            {pick && (
                <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-4 pb-3">
                    <div
                        className="rounded-panel border-garis shadow-panel flex items-center gap-3 border bg-white p-3"
                        role="status"
                    >
                        <div className="min-w-0 flex-1">
                            <p className="text-body font-semibold">
                                Jam mulai {fmtT(s.ops.slots[pick.idx].start)}
                            </p>
                            {pickErr ? (
                                <p className="text-cap text-err">{pickErr}</p>
                            ) : (
                                <p className="text-cap text-abu">
                                    Ketuk jam selesai. Ketuk slot yang sama
                                    untuk 30 menit.
                                </p>
                            )}
                        </div>
                        <Button
                            onClick={() => {
                                setPick(null);
                                setPickErr('');
                            }}
                        >
                            Batal
                        </Button>
                    </div>
                </div>
            )}

            {panelContent && (
                <Sheet onClose={close} label="Panel penjadwalan">
                    {panelContent}
                </Sheet>
            )}
        </div>
    );
}

// ---------- Weekly table (desktop) ----------

function WeekGrid({
    roomId,
    roomName,
    dates,
    now,
    maxDate,
    allowOverlap,
    selection,
    activeId,
    flash,
    onPick,
    onOpen,
}: {
    roomId: string;
    roomName: string;
    dates: string[];
    now: Now;
    maxDate: string | null;
    allowOverlap: boolean;
    selection: { date: string; start: string; end: string } | null;
    activeId: string | null;
    flash: string[];
    onPick: (date: string, i0: number, i1: number) => void;
    onOpen: (id: string) => void;
}) {
    const s = useStore();
    const slots = s.ops.slots;
    const rows = useMemo(() => buildRows(slots), [slots]);
    const rowLine = useMemo(() => {
        const m: number[] = [];
        rows.forEach((r, i) => {
            if (r.type === 'slot') m[r.idx] = i + 1;
        });
        return m;
    }, [rows]);
    const datesKey = dates.join();
    const cols = useMemo(
        () =>
            dates.map((date) => ({
                date,
                ...occupancy(s.bookings, roomId, date, slots),
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [datesKey, s.bookings, roomId, slots],
    );

    type Drag = { col: number; date: string; anchor: number; cur: number };
    const [drag, setDrag] = useState<Drag | null>(null);
    const dragRef = useRef<Drag | null>(null);
    const pickRef = useRef(onPick);
    pickRef.current = onPick;
    const dragging = drag !== null;

    // Listener is attached on mousedown so even a very quick click is captured.
    const startDrag = (d: Drag) => {
        dragRef.current = d;
        setDrag(d);
        const up = () => {
            const cur = dragRef.current;
            dragRef.current = null;
            setDrag(null);
            if (cur)
                pickRef.current(
                    cur.date,
                    Math.min(cur.anchor, cur.cur),
                    Math.max(cur.anchor, cur.cur),
                );
        };
        window.addEventListener('mouseup', up, { once: true });
    };

    const isBeyond = (date: string) => !!maxDate && date > maxDate;
    const canTraverse = (col: number, i: number) =>
        (allowOverlap || !cols[col].occ[i]) &&
        !isPastSlot(cols[col].date, slots[i], now) &&
        !isBeyond(cols[col].date);
    const extendTo = (i: number) => {
        const d = dragRef.current;
        if (!d) return;
        const step = i >= d.anchor ? 1 : -1;
        let cur = d.anchor;
        for (let k = d.anchor + step; step > 0 ? k <= i : k >= i; k += step) {
            if (!canTraverse(d.col, k)) break;
            cur = k;
        }
        if (cur === d.cur) return;
        dragRef.current = { ...d, cur };
        setDrag(dragRef.current);
    };
    const slotInBlock = (
        e: React.MouseEvent<HTMLDivElement>,
        a: number,
        z: number,
    ) => {
        if (a === z) return a;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.min(
            0.999,
            Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)),
        );
        return a + Math.floor(ratio * (z - a + 1));
    };

    const tmpl = `88px repeat(${dates.length}, minmax(0, 1fr))`;
    const lastRow = rows.length;

    let sel: { col: number; a: number; z: number; label: string } | null = null;
    if (drag) {
        const a = Math.min(drag.anchor, drag.cur);
        const z = Math.max(drag.anchor, drag.cur);
        sel = {
            col: drag.col,
            a,
            z,
            label: fmtRange(slots[a].start, slots[z].end),
        };
    } else if (selection) {
        const col = dates.indexOf(selection.date);
        const sp = spanOf(slots, selection.start, selection.end);
        if (col >= 0 && sp)
            sel = {
                col,
                a: sp[0],
                z: sp[1],
                label: fmtRange(selection.start, selection.end),
            };
    }

    return (
        <div>
            <div
                className="border-garis sticky top-[60px] z-20 grid border-b bg-white"
                style={{ gridTemplateColumns: tmpl }}
            >
                <div className="text-cap text-abu flex h-14 items-center justify-center font-semibold">
                    Jam
                </div>
                {dates.map((d) => {
                    const isToday = d === now.date;
                    return (
                        <div
                            key={d}
                            className="border-garis flex h-14 flex-col items-center justify-center gap-1 border-l px-1 text-center"
                        >
                            <span
                                className={cx(
                                    'text-body leading-5 font-semibold',
                                    d < now.date && 'text-abu',
                                )}
                            >
                                {DAY_NAMES[weekdayOf(d)]}{' '}
                                {parseIso(d).getDate()}
                            </span>
                            {isToday && (
                                <span className="bg-navy text-cap inline-flex h-5 items-center rounded-[5px] px-2 leading-none font-semibold text-white">
                                    Hari ini
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>

            <div
                role="grid"
                aria-label={`Jadwal ${roomName}`}
                className={cx(
                    'grid select-none',
                    dragging && 'cursor-ns-resize',
                )}
                style={{
                    gridTemplateColumns: tmpl,
                    gridTemplateRows: rows
                        .map((r) =>
                            r.type === 'slot' ? 'minmax(44px, auto)' : '32px',
                        )
                        .join(' '),
                }}
            >
                {rows.map((r, ri) => {
                    const line = ri + 1;
                    const edge = line === lastRow ? '' : 'border-b';
                    if (r.type === 'break')
                        return (
                            <div
                                key={`br-${ri}`}
                                style={{ gridRow: line, gridColumn: '1 / -1' }}
                                className="border-abu/25 bg-latar text-cap text-abu flex items-center justify-center gap-3 border-y font-semibold"
                            >
                                <span
                                    className="bg-abu/30 h-px w-8"
                                    aria-hidden
                                />
                                Istirahat {fmtRange(r.start, r.end)}
                                <span
                                    className="bg-abu/30 h-px w-8"
                                    aria-hidden
                                />
                            </div>
                        );
                    const sl = slots[r.idx];
                    return (
                        <Fragment key={`r-${r.idx}`}>
                            <div
                                style={{ gridRow: line, gridColumn: 1 }}
                                className={cx(
                                    'flex items-center justify-center border-garis px-2 text-cap text-abu tabular-nums',
                                    edge,
                                )}
                            >
                                {fmtRange(sl.start, sl.end)}
                            </div>
                            {cols.map((c, ci) => {
                                if (c.occ[r.idx]) return null;
                                if (
                                    isPastSlot(c.date, sl, now) ||
                                    isBeyond(c.date)
                                )
                                    return (
                                        <div
                                            key={c.date}
                                            style={{
                                                gridRow: line,
                                                gridColumn: ci + 2,
                                            }}
                                            title={
                                                isBeyond(c.date) && maxDate
                                                    ? `Di luar batas penjadwalan (maks. s.d. ${fmtMed(maxDate)})`
                                                    : 'Waktu sudah lewat'
                                            }
                                            className={cx(
                                                'border-l border-garis bg-latar/70',
                                                edge,
                                                line === lastRow &&
                                                    ci === cols.length - 1 &&
                                                    'rounded-br-panel',
                                            )}
                                        />
                                    );
                                return (
                                    <button
                                        key={c.date}
                                        type="button"
                                        style={{
                                            gridRow: line,
                                            gridColumn: ci + 2,
                                        }}
                                        aria-label={`Jadwalkan ${roomName}, ${fmtLong(c.date)}, ${fmtRange(sl.start, sl.end)}`}
                                        onMouseDown={(e) => {
                                            if (e.button !== 0) return;
                                            e.preventDefault();
                                            startDrag({
                                                col: ci,
                                                date: c.date,
                                                anchor: r.idx,
                                                cur: r.idx,
                                            });
                                        }}
                                        onMouseEnter={() =>
                                            dragging && extendTo(r.idx)
                                        }
                                        onClick={(e) => {
                                            if (e.detail === 0)
                                                onPick(c.date, r.idx, r.idx);
                                        }}
                                        className={cx(
                                            'group flex items-center justify-center border-l border-garis transition-colors duration-150 hover:bg-latar focus-visible:-outline-offset-2',
                                            edge,
                                        )}
                                    >
                                        {!dragging && (
                                            <span className="text-cap text-abu flex items-center gap-1 font-semibold opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                                                <Plus size={14} aria-hidden />
                                                Jadwalkan
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </Fragment>
                    );
                })}

                {cols.map((c, ci) =>
                    c.blocks.map(({ b, a, z }) => {
                        const last = rowLine[z] === lastRow;
                        return (
                            <div
                                key={b.id}
                                style={{
                                    gridRow: `${rowLine[a]} / ${rowLine[z] + 1}`,
                                    gridColumn: ci + 2,
                                }}
                                className={cx(
                                    'relative z-[3] border-l border-garis bg-white p-1',
                                    !last && 'border-b',
                                )}
                                onMouseEnter={(e) =>
                                    dragging && extendTo(slotInBlock(e, a, z))
                                }
                                onMouseMove={(e) =>
                                    dragging &&
                                    allowOverlap &&
                                    extendTo(slotInBlock(e, a, z))
                                }
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpen(b.id)}
                                    aria-label={`${b.agenda}, ${fmtRange(b.start, b.end)}. Klik untuk melihat detail`}
                                    className={cx(
                                        'flex h-full w-full flex-col items-start rounded-block bg-navy px-2 py-1 text-left text-cap text-white transition-[background-color,box-shadow] duration-150 hover:bg-navy/90',
                                        (activeId === b.id ||
                                            flash.includes(b.id)) &&
                                            'ring-2 ring-navy ring-offset-2',
                                    )}
                                >
                                    <span className="font-semibold [overflow-wrap:anywhere]">
                                        {b.agenda}
                                    </span>
                                    <span className="text-white/80 tabular-nums">
                                        {fmtRange(b.start, b.end)}
                                    </span>
                                </button>
                            </div>
                        );
                    }),
                )}

                {sel &&
                    (() => {
                        let overlaps = false;
                        for (let k = sel.a; k <= sel.z; k++) {
                            if (cols[sel.col]?.occ[k]) {
                                overlaps = true;
                                break;
                            }
                        }
                        return (
                            <div
                                aria-hidden
                                style={{
                                    gridRow: `${rowLine[sel.a]} / ${rowLine[sel.z] + 1}`,
                                    gridColumn: sel.col + 2,
                                }}
                                className="pointer-events-none relative z-[5]"
                            >
                                <div
                                    className={cx(
                                        'absolute inset-1 flex flex-col overflow-hidden rounded-block border-2 px-2 py-1 text-cap',
                                        overlaps
                                            ? 'border-wait bg-wait-bg/92 text-wait'
                                            : 'border-navy bg-latar text-navy',
                                    )}
                                >
                                    <span className="font-semibold tabular-nums">
                                        {sel.label}
                                    </span>
                                    {(sel.z > sel.a || overlaps) && (
                                        <span
                                            className={
                                                overlaps
                                                    ? 'text-wait'
                                                    : 'text-abu'
                                            }
                                        >
                                            {overlaps
                                                ? dragging
                                                    ? 'Lepas untuk cek prioritas'
                                                    : 'Melewati jadwal lain (cek prioritas)'
                                                : dragging
                                                  ? 'Lepas untuk menjadwalkan'
                                                  : 'Dipilih'}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
            </div>
        </div>
    );
}

// ---------- Day list (phone) ----------

function DayList({
    date,
    now,
    maxDate,
    occ,
    pickIdx,
    range,
    onTap,
    onOpen,
}: {
    date: string;
    now: Now;
    maxDate: string | null;
    occ: ReturnType<typeof occupancy>;
    pickIdx: number | null;
    range: [number, number] | null;
    onTap: (idx: number) => void;
    onOpen: (id: string) => void;
}) {
    const s = useStore();
    const slots = s.ops.slots;
    const rows = buildRows(slots);

    type Item =
        | { k: 'break'; start: string; end: string }
        | { k: 'slot'; idx: number }
        | { k: 'booking'; b: Booking; a: number; z: number };
    const items: Item[] = [];
    rows.forEach((r, ri) => {
        if (r.type === 'break') {
            const prev = rows[ri - 1];
            const next = rows[ri + 1];
            const inside =
                prev?.type === 'slot' &&
                next?.type === 'slot' &&
                occ.occ[prev.idx] &&
                occ.occ[prev.idx] === occ.occ[next.idx];
            if (!inside) items.push({ k: 'break', start: r.start, end: r.end });
            return;
        }
        const bid = occ.occ[r.idx];
        if (!bid) return items.push({ k: 'slot', idx: r.idx });
        const blk = occ.blocks.find((x) => x.b.id === bid);
        if (blk && blk.a === r.idx) items.push({ k: 'booking', ...blk });
    });

    if (!isOperationalDay(s.ops, date))
        return (
            <Card>
                <EmptyState
                    icon={DoorClosed}
                    title="Bukan hari operasional"
                    desc="Pilih hari lain untuk melihat jadwal."
                />
            </Card>
        );

    return (
        <Card as="div">
            <ul>
                {items.map((it, i) => {
                    const edge =
                        i === items.length - 1 ? '' : 'border-b border-garis';
                    if (it.k === 'break')
                        return (
                            <li
                                key={`br-${i}`}
                                className={cx(
                                    'flex h-8 items-center justify-center bg-latar text-cap font-semibold text-abu',
                                    edge,
                                )}
                            >
                                Istirahat {fmtRange(it.start, it.end)}
                            </li>
                        );
                    if (it.k === 'booking') {
                        return (
                            <li key={it.b.id} className={cx('p-1', edge)}>
                                <button
                                    type="button"
                                    onClick={() => onOpen(it.b.id)}
                                    style={{
                                        minHeight: (it.z - it.a + 1) * 52 - 8,
                                    }}
                                    className="rounded-block bg-navy flex w-full flex-col items-start px-3 py-2 text-left text-white"
                                >
                                    <span className="text-body font-semibold [overflow-wrap:anywhere]">
                                        {it.b.agenda}
                                    </span>
                                    <span className="text-cap text-white/80 tabular-nums">
                                        {fmtRange(it.b.start, it.b.end)}
                                    </span>
                                </button>
                            </li>
                        );
                    }
                    const sl = slots[it.idx];
                    const past = isPastSlot(date, sl, now);
                    const beyond = !!maxDate && date > maxDate;
                    const locked = past || beyond;
                    const isStart = pickIdx === it.idx;
                    const inRange =
                        !!range && it.idx >= range[0] && it.idx <= range[1];
                    return (
                        <li key={`s-${it.idx}`} className={edge}>
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => onTap(it.idx)}
                                className={cx(
                                    'flex h-[52px] w-full items-center justify-between gap-3 px-4 text-left transition-colors',
                                    locked
                                        ? 'bg-latar/70 text-abu'
                                        : 'active:bg-latar',
                                    (isStart || inRange) &&
                                        'bg-latar ring-2 ring-navy ring-inset',
                                )}
                            >
                                <span className="font-semibold tabular-nums">
                                    {fmtRange(sl.start, sl.end)}
                                </span>
                                <span
                                    className={cx(
                                        'flex items-center gap-1 text-cap',
                                        isStart || inRange
                                            ? 'font-semibold text-navy'
                                            : 'text-abu',
                                    )}
                                >
                                    {past ? (
                                        'Sudah lewat'
                                    ) : beyond ? (
                                        'Di luar batas'
                                    ) : isStart ? (
                                        'Jam mulai'
                                    ) : inRange ? (
                                        'Dipilih'
                                    ) : (
                                        <>
                                            <Plus size={14} aria-hidden />{' '}
                                            Kosong
                                        </>
                                    )}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </Card>
    );
}

// ---------- Change history under the table ----------

function ChangeHistory({
    roomId,
    roomName,
    from,
    to,
}: {
    roomId: string;
    roomName: string;
    from: string;
    to: string;
}) {
    const s = useStore();
    const inRange = (sn?: Snap) =>
        !!sn && sn.roomId === roomId && sn.date >= from && sn.date <= to;
    const entries = s.history
        .filter(
            (h) =>
                h.action !== 'dibuat' && (inRange(h.snap) || inRange(h.prev)),
        )
        .sort((a, b) => b.at - a.at);

    return (
        <Card>
            <CardHeader
                title="Riwayat perubahan"
                desc={`${roomName} · ${fmtDateRange(from, to)}`}
            />
            {entries.length === 0 ? (
                <p className="text-cap text-abu px-5 py-6">
                    Belum ada perubahan atau pembatalan untuk ruangan ini pada
                    pekan ini.
                </p>
            ) : (
                <ul className="divide-garis divide-y">
                    {entries.map((h) => {
                        const by = `${h.actor.name} (${h.actor.dept})`;
                        if (h.action === 'dibatalkan' || h.action === 'ditimpa')
                            return (
                                <li
                                    key={h.id}
                                    className="flex items-start justify-between gap-4 px-5 py-3"
                                >
                                    <div className="min-w-0">
                                        <p className="text-abu decoration-abu/70 line-through">
                                            <span className="font-semibold">
                                                {h.snap.agenda}
                                            </span>{' '}
                                            · {fmtDayMed(h.snap.date)} ·{' '}
                                            <span className="tabular-nums">
                                                {fmtRange(
                                                    h.snap.start,
                                                    h.snap.end,
                                                )}
                                            </span>{' '}
                                            · {h.snap.dept}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {h.action === 'ditimpa'
                                                ? 'Dipindahkan'
                                                : 'Dibatalkan'}{' '}
                                            oleh {by} · {fmtStamp(h.at)}
                                            {h.reason &&
                                                ` · Alasan: ${h.reason}`}
                                        </p>
                                    </div>
                                    <StatusLabel
                                        tone={
                                            h.action === 'ditimpa'
                                                ? 'wait'
                                                : 'err'
                                        }
                                    >
                                        {h.action === 'ditimpa'
                                            ? 'Dipindahkan'
                                            : 'Batal'}
                                    </StatusLabel>
                                </li>
                            );
                        const changes = h.prev
                            ? describeChange(h.prev, h.snap, s.roomName)
                            : [];
                        return (
                            <li
                                key={h.id}
                                className="flex items-start justify-between gap-4 px-5 py-3"
                            >
                                <div className="min-w-0">
                                    <p>
                                        <span className="font-semibold">
                                            {h.snap.agenda}
                                        </span>
                                        {changes.map((c) => (
                                            <span key={c.label}>
                                                {' '}
                                                · {c.label}{' '}
                                                <span className="text-abu line-through">
                                                    {c.from}
                                                </span>{' '}
                                                → {c.to}
                                            </span>
                                        ))}
                                    </p>
                                    <p className="text-cap text-abu">
                                        Diubah oleh {by} · {fmtStamp(h.at)}
                                    </p>
                                </div>
                                <StatusLabel tone="neutral">Diubah</StatusLabel>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
