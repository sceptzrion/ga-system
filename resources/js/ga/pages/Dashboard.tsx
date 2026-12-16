import {
    ArrowLeftRight,
    ArrowRight,
    CalendarDays,
    CalendarPlus,
    Car,
    ClipboardList,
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
import { useIsDesktop, useNow } from '../lib/hooks';
import {
    isEnded,
    isOperationalDay,
    useStore,
    type Booking,
} from '../lib/store';
import {
    DAY_SHORT,
    fmtLong,
    fmtRange,
    fmtT,
    fromMin,
    parseIso,
    toMin,
    weekdayOf,
} from '../lib/time';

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
                className={cx(!isDesktop && 'col-span-2')}
            >
                Pesan ruangan
            </Button>
            <Button icon={Car} onClick={() => s.navigate('/mobil')}>
                Ajukan mobil
            </Button>
            <Button icon={ClipboardList} onClick={() => s.navigate('/atk')}>
                Minta ATK
            </Button>
            <Button
                icon={ArrowLeftRight}
                onClick={() => s.navigate('/barang')}
                className={cx(!isDesktop && 'col-span-2')}
            >
                Catat barang
            </Button>
        </div>
    );

    return (
        <div>
            <div className="mb-5">
                <h1 className="text-page font-bold">
                    {greet}, {s.me.name.split(' ')[0]}
                </h1>
                <p className="text-body text-abu mt-1">{fmtLong(now.date)}</p>
            </div>
            {actions}
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <RoomsNow />
                <MyRequests />
            </div>
        </div>
    );
}

function RoomsNow() {
    const s = useStore();
    const now = useNow();
    const rooms = s.rooms.filter((r) => r.active);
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
                sub: `${cur.agenda} · ${cur.dept}`,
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
                <ul className="divide-garis divide-y">
                    {rooms.map((r) => {
                        const st = statusOf(r.id);
                        return (
                            <li
                                key={r.id}
                                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3"
                            >
                                <div className="min-w-[140px] flex-1">
                                    <p className="font-semibold">{r.name}</p>
                                    <p className="text-cap text-abu">
                                        {r.location}
                                    </p>
                                </div>
                                <div className="min-w-0 flex-[2]">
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
                                            s.navigate('/ruang-rapat', {
                                                roomId: r.id,
                                                openNew: true,
                                            })
                                        }
                                    >
                                        Pesan
                                    </Button>
                                ) : (
                                    <Button
                                        variant="ghost"
                                        onClick={() =>
                                            s.navigate('/ruang-rapat', {
                                                roomId: r.id,
                                            })
                                        }
                                    >
                                        Lihat
                                    </Button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}

function MyRequests() {
    const s = useStore();
    const now = useNow();
    const mine = s.bookings
        .filter(
            (b) =>
                b.userId === s.me.id &&
                b.status === 'terjadwal' &&
                !isEnded(b, now),
        )
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const shown = mine.slice(0, 5);

    const item = (b: Booking) => {
        const d = parseIso(b.date);
        return (
            <li key={b.id}>
                <button
                    type="button"
                    onClick={() =>
                        s.navigate('/ruang-rapat', { bookingId: b.id })
                    }
                    className="hover:bg-latar flex w-full items-center gap-4 px-5 py-3 text-left transition-colors"
                >
                    <span className="rounded-btn border-garis bg-latar flex h-12 w-12 shrink-0 flex-col items-center justify-center border leading-tight">
                        <span className="text-cap text-abu">
                            {DAY_SHORT[weekdayOf(b.date)]}
                        </span>
                        <span className="text-body font-bold">
                            {d.getDate()}
                        </span>
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">
                            {b.agenda}
                        </span>
                        <span className="text-cap text-abu block">
                            {s.roomName(b.roomId)} ·{' '}
                            <span className="tabular-nums">
                                {fmtRange(b.start, b.end)}
                            </span>
                        </span>
                    </span>
                    <StatusLabel tone="ok">Terjadwal</StatusLabel>
                </button>
            </li>
        );
    };

    return (
        <Card>
            <CardHeader
                title="Pengajuan saya"
                desc="Pesanan ruang rapat yang akan datang"
            />
            {mine.length === 0 ? (
                <EmptyState
                    icon={CalendarDays}
                    title="Belum ada pengajuan"
                    desc="Pesanan ruang rapat Anda akan tampil di sini."
                    action={
                        <Button
                            variant="primary"
                            icon={CalendarPlus}
                            onClick={() =>
                                s.navigate('/ruang-rapat', { openNew: true })
                            }
                        >
                            Pesan ruangan
                        </Button>
                    }
                />
            ) : (
                <>
                    <ul className="divide-garis divide-y">{shown.map(item)}</ul>
                    {mine.length > shown.length && (
                        <p className="border-garis text-cap text-abu border-t px-5 py-3">
                            dan {mine.length - shown.length} pesanan lain di
                            jadwal.
                        </p>
                    )}
                </>
            )}
            <p className="border-garis text-cap text-abu border-t px-5 py-3">
                Pengajuan mobil dan ATK akan tampil di sini setelah modulnya
                tersedia.
            </p>
        </Card>
    );
}
