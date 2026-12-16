import {
    ArrowLeftRight,
    ArrowRight,
    CalendarDays,
    CalendarPlus,
    Car,
    ClipboardList,
    Lock,
} from 'lucide-react';
import {
    Button,
    Card,
    CardHeader,
    cx,
    EmptyState,
    StatusLabel,
    type Tone,
} from '../components/ui';
import { can } from '../lib/access';
import { useIsDesktop, useNow } from '../lib/hooks';
import {
    groupRoomsByLocation,
    isEnded,
    isOperationalDay,
    useStore,
    type Booking,
} from '../lib/store';
import { fmtLong, fmtRange, fmtT, fromMin, toMin } from '../lib/time';

export default function Dashboard() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const hour = Math.floor(now.min / 60);
    const greet =
        hour < 11
            ? 'Selamat pagi'
            : hour < 15
              ? 'Selamat siang'
              : hour < 18
                ? 'Selamat sore'
                : 'Selamat malam';

    const showAtk = can(s.role, 'atk');
    const showBarang = can(s.role, 'barang');

    const actions = (
        <div
            className={cx(
                'mb-6 gap-2',
                isDesktop ? 'flex flex-wrap' : 'grid grid-cols-2',
            )}
        >
            <Button
                variant="primary"
                icon={CalendarPlus}
                onClick={() => s.navigate('/ruang-rapat', { openNew: true })}
                className={cx(
                    !isDesktop && !showAtk && !showBarang && 'col-span-1',
                    !isDesktop && (showAtk || showBarang) && 'col-span-2',
                )}
            >
                Jadwalkan ruang
            </Button>
            <Button
                icon={s.role === 'tamu' ? Lock : Car}
                onClick={() => s.navigate('/mobil')}
            >
                Ajukan mobil
            </Button>
            {showAtk && (
                <Button icon={ClipboardList} onClick={() => s.navigate('/atk')}>
                    Minta ATK
                </Button>
            )}
            {showBarang && (
                <Button
                    icon={ArrowLeftRight}
                    onClick={() => s.navigate('/barang')}
                    className={cx(!isDesktop && 'col-span-2')}
                >
                    Catat barang
                </Button>
            )}
        </div>
    );

    return (
        <div>
            <div className="mb-5">
                <h1 className="text-page font-bold">
                    {s.me ? `${greet}, ${s.me.name.split(' ')[0]}` : greet}
                </h1>
                <p className="text-body text-abu mt-1">{fmtLong(now.date)}</p>
            </div>
            {actions}
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <RoomsNow />
                <TodaySchedule />
            </div>
        </div>
    );
}

function RoomsNow() {
    const s = useStore();
    const now = useNow();
    const rooms = s.rooms.filter((r) => r.active);
    const roomGroups = groupRoomsByLocation(rooms);
    const slots = s.ops.slots;
    const dayEnd = slots.length ? toMin(slots[slots.length - 1].end) : 0;
    const opDay = isOperationalDay(s.ops, now.date);

    const statusOf = (
        roomId: string,
    ): {
        tone: Tone;
        label: string;
        text: string;
        sub?: string;
        free: boolean;
    } => {
        if (!opDay)
            return {
                tone: 'neutral',
                label: 'Tutup',
                text: 'Hari ini bukan hari operasional',
                free: false,
            };
        const list = s.bookings
            .filter(
                (b) =>
                    b.roomId === roomId &&
                    b.date === now.date &&
                    b.status === 'terjadwal',
            )
            .sort((a, b) => toMin(a.start) - toMin(b.start));
        const cur = list.find(
            (b) => toMin(b.start) <= now.min && now.min < toMin(b.end),
        );
        if (cur) {
            let end = cur.end;
            for (
                let next = list.find((b) => b.start === end);
                next;
                next = list.find((b) => b.start === end)
            )
                end = next.end;
            return {
                tone: 'neutral',
                label: 'Terisi',
                text: `sampai ${fmtT(end)}`,
                sub: cur.agenda,
                free: false,
            };
        }
        if (now.min >= dayEnd)
            return {
                tone: 'neutral',
                label: 'Tutup',
                text: 'Jam operasional hari ini selesai',
                free: false,
            };
        const next = list.find((b) => toMin(b.start) > now.min);
        return next
            ? {
                  tone: 'ok',
                  label: 'Kosong',
                  text: `sampai ${fmtT(next.start)}`,
                  sub: `Berikutnya: ${next.agenda}`,
                  free: true,
              }
            : {
                  tone: 'ok',
                  label: 'Kosong',
                  text: `sampai ${fmtT(slots[slots.length - 1].end)}`,
                  sub: 'Tidak ada jadwal lagi hari ini',
                  free: true,
              };
    };

    return (
        <Card>
            <CardHeader
                title="Ruang rapat sekarang"
                desc={`Per pukul ${fmtT(fromMin(now.min))}`}
                actions={
                    <Button
                        variant="ghost"
                        onClick={() => s.navigate('/ruang-rapat')}
                    >
                        Lihat jadwal <ArrowRight size={16} aria-hidden />
                    </Button>
                }
            />
            {rooms.length === 0 ? (
                <EmptyState
                    icon={CalendarDays}
                    title="Belum ada ruangan aktif"
                />
            ) : (
                <div>
                    {roomGroups.map((g, gi) => (
                        <div key={g.location}>
                            <p
                                className={cx(
                                    'bg-latar px-5 py-1.5 text-cap font-semibold text-abu',
                                    gi > 0 && 'border-t border-garis',
                                    'border-b border-garis',
                                )}
                            >
                                {g.location}
                            </p>
                            <ul className="divide-garis divide-y">
                                {g.rooms.map((r) => {
                                    const st = statusOf(r.id);
                                    return (
                                        <li
                                            key={r.id}
                                            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3"
                                        >
                                            <div className="min-w-35 flex-1">
                                                <p className="font-semibold">
                                                    {r.name}
                                                </p>
                                            </div>
                                            <div className="min-w-0 flex-2">
                                                <p className="flex flex-wrap items-center gap-2">
                                                    <StatusLabel tone={st.tone}>
                                                        {st.label}
                                                    </StatusLabel>
                                                    <span className="font-semibold">
                                                        {st.text}
                                                    </span>
                                                </p>
                                                {st.sub && (
                                                    <p className="text-cap text-abu mt-1">
                                                        {st.sub}
                                                    </p>
                                                )}
                                            </div>
                                            {st.free ? (
                                                <Button
                                                    onClick={() =>
                                                        s.navigate(
                                                            '/ruang-rapat',
                                                            {
                                                                roomId: r.id,
                                                                openNew: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Jadwalkan
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="ghost"
                                                    onClick={() =>
                                                        s.navigate(
                                                            '/ruang-rapat',
                                                            {
                                                                roomId: r.id,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Lihat
                                                </Button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}

function TodaySchedule() {
    const s = useStore();
    const now = useNow();
    const today = s.bookings
        .filter((b) => b.date === now.date && b.status === 'terjadwal')
        .sort((a, b) => toMin(a.start) - toMin(b.start));

    const badge = (b: Booking) => {
        if (isEnded(b, now))
            return <StatusLabel tone="neutral">Selesai</StatusLabel>;
        if (toMin(b.start) <= now.min && now.min < toMin(b.end))
            return <StatusLabel tone="wait">Berlangsung</StatusLabel>;
        return <StatusLabel tone="ok">Terjadwal</StatusLabel>;
    };

    const item = (b: Booking) => (
        <li key={b.id}>
            <button
                type="button"
                onClick={() => s.navigate('/ruang-rapat', { bookingId: b.id })}
                className="hover:bg-latar flex w-full items-center gap-4 px-5 py-3 text-left transition-colors"
            >
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-break-word">
                        {b.agenda}
                    </span>
                    <span className="text-cap text-abu block">
                        {s.roomName(b.roomId)} ·{' '}
                        <span className="tabular-nums">
                            {fmtRange(b.start, b.end)}
                        </span>
                    </span>
                </span>
                {badge(b)}
            </button>
        </li>
    );

    return (
        <Card>
            <CardHeader
                title="Jadwal hari ini"
                desc={
                    today.length > 0
                        ? `${today.length} rapat terjadwal hari ini`
                        : 'Semua ruang rapat'
                }
            />
            {today.length === 0 ? (
                <EmptyState
                    icon={CalendarDays}
                    title="Belum ada jadwal hari ini"
                    desc="Semua ruang rapat masih kosong hari ini."
                    action={
                        <Button
                            variant="primary"
                            icon={CalendarPlus}
                            onClick={() =>
                                s.navigate('/ruang-rapat', { openNew: true })
                            }
                        >
                            Jadwalkan ruang
                        </Button>
                    }
                />
            ) : (
                <ul className="divide-garis divide-y">{today.map(item)}</ul>
            )}
        </Card>
    );
}
