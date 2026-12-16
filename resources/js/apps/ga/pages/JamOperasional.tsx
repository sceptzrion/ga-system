import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
    Button,
    Card,
    CardHeader,
    cx,
    Input,
    Message,
    PageHeader,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import {
    DEFAULT_OPS,
    isEnded,
    spanOf,
    useStore,
    WORK_DAYS,
    type Slot,
} from '../lib/store';
import {
    DAY_NAMES,
    fmtDuration,
    fmtRange,
    fromMin,
    toMin,
    weekdayOf,
} from '../lib/time';

const sameOps = (
    a: { days: number[]; slots: Slot[] },
    b: { days: number[]; slots: Slot[] },
) =>
    JSON.stringify([[...a.days].sort(), a.slots]) ===
    JSON.stringify([[...b.days].sort(), b.slots]);

export default function JamOperasionalPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const [days, setDays] = useState<number[]>(s.ops.days);
    const [slots, setSlots] = useState<Slot[]>(s.ops.slots);
    const [attempted, setAttempted] = useState(false);

    const dirty = !sameOps({ days, slots }, s.ops);
    const isDefault = sameOps({ days, slots }, DEFAULT_OPS);

    const rowErrors = slots.map((sl, i) => {
        if (!sl.start || !sl.end) return 'Isi jam mulai dan jam selesai.';
        if (toMin(sl.end) <= toMin(sl.start))
            return 'Jam selesai harus setelah jam mulai.';
        const prev = slots[i - 1];
        if (prev?.end && toMin(sl.start) < toMin(prev.end))
            return 'Bertumpuk dengan slot sebelumnya. Jam mulai harus sama atau setelah jam selesai slot di atasnya.';
        return '';
    });
    const daysErr = days.length === 0 ? 'Pilih minimal satu hari aktif.' : '';
    const slotsErr =
        slots.length === 0 ? 'Tambahkan minimal satu slot jam.' : '';
    const hasErr = !!daysErr || !!slotsErr || rowErrors.some(Boolean);
    const breaks = slots.filter(
        (sl, i) =>
            i > 0 &&
            sl.start &&
            slots[i - 1].end &&
            toMin(sl.start) > toMin(slots[i - 1].end),
    ).length;

    // Upcoming bookings that would no longer appear in the table.
    const hidden = hasErr
        ? []
        : s.bookings.filter(
              (b) =>
                  b.status === 'terjadwal' &&
                  !isEnded(b, now) &&
                  (!days.includes(weekdayOf(b.date)) ||
                      !spanOf(slots, b.start, b.end)),
          );

    const update = (i: number, patch: Partial<Slot>) =>
        setSlots((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
    const addSlot = () =>
        setSlots((xs) => {
            const last = xs[xs.length - 1];
            const start = last?.end || '07:00';
            const end = fromMin(Math.min(toMin(start) + 30, 23 * 60 + 59));
            return [...xs, { start, end }];
        });

    function save() {
        setAttempted(true);
        if (hasErr) {
            s.toast(
                'err',
                'Pengaturan belum bisa disimpan',
                'Periksa isian yang ditandai.',
            );
            return;
        }
        s.setOps({ days: [...days].sort((a, b) => a - b), slots });
        setAttempted(false);
        s.toast(
            'ok',
            'Jam operasional disimpan',
            'Tabel jadwal ruang rapat sudah mengikuti pengaturan baru.',
        );
    }

    const showErr = (msg: string) =>
        (attempted ||
            msg.startsWith('Bertumpuk') ||
            msg.startsWith('Jam selesai')) &&
        msg;

    return (
        <div className="max-w-[880px]">
            <PageHeader
                title="Jam Operasional"
                desc="Hari aktif dan slot jam yang tampil di jadwal ruang rapat."
            />

            <Card className="mb-4">
                <CardHeader
                    title="Hari aktif"
                    desc="Hanya hari aktif yang bisa dipesan."
                />
                <div className="px-5 py-4">
                    <div
                        className={cx(
                            'grid gap-2',
                            isDesktop ? 'grid-cols-6' : 'grid-cols-3',
                        )}
                    >
                        {WORK_DAYS.map((d) => {
                            const on = days.includes(d);
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={on}
                                    onClick={() =>
                                        setDays((xs) =>
                                            on
                                                ? xs.filter((x) => x !== d)
                                                : [...xs, d],
                                        )
                                    }
                                    className={cx(
                                        'h-11 rounded-btn text-body font-semibold transition-[background-color,border-color,box-shadow]',
                                        on
                                            ? 'bg-navy text-white shadow-raise'
                                            : 'border border-garis bg-white text-abu hover:border-abu/50',
                                    )}
                                >
                                    {DAY_NAMES[d]}
                                </button>
                            );
                        })}
                    </div>
                    {daysErr && (
                        <p className="text-cap text-err mt-2">{daysErr}</p>
                    )}
                </div>
            </Card>

            <Card className="mb-4">
                <CardHeader
                    title="Slot jam"
                    desc={`${slots.length} slot · ${breaks} jeda istirahat. Jeda muncul otomatis bila jam mulai lebih lambat dari jam selesai slot sebelumnya.`}
                />
                <div className="px-5 py-4">
                    {!isDesktop ? null : (
                        <div className="text-cap text-abu mb-2 grid grid-cols-[40px_1fr_1fr_120px_44px] gap-3 px-1 font-semibold">
                            <span>No</span>
                            <span>Jam mulai</span>
                            <span>Jam selesai</span>
                            <span>Durasi</span>
                            <span className="sr-only">Hapus</span>
                        </div>
                    )}
                    <ol className="flex flex-col gap-2">
                        {slots.map((sl, i) => {
                            const prev = slots[i - 1];
                            const gap =
                                prev?.end &&
                                sl.start &&
                                toMin(sl.start) > toMin(prev.end);
                            const err = showErr(rowErrors[i]);
                            const dur =
                                sl.start && sl.end
                                    ? toMin(sl.end) - toMin(sl.start)
                                    : 0;
                            return (
                                <li key={i}>
                                    {gap && (
                                        <div className="rounded-btn bg-latar text-cap text-abu mb-2 flex h-8 items-center justify-center font-semibold">
                                            Jeda istirahat{' '}
                                            {fmtRange(prev.end, sl.start)} ·{' '}
                                            {fmtDuration(
                                                toMin(sl.start) -
                                                    toMin(prev.end),
                                            )}
                                        </div>
                                    )}
                                    <div
                                        className={cx(
                                            'grid items-center gap-3',
                                            isDesktop
                                                ? 'grid-cols-[40px_1fr_1fr_120px_44px]'
                                                : 'grid-cols-[28px_1fr_1fr_44px]',
                                        )}
                                    >
                                        <span className="text-cap text-abu tabular-nums">
                                            {i + 1}
                                        </span>
                                        <Input
                                            type="time"
                                            step={300}
                                            aria-label={`Jam mulai slot ${i + 1}`}
                                            value={sl.start}
                                            invalid={!!err}
                                            onChange={(e) =>
                                                update(i, {
                                                    start: e.target.value,
                                                })
                                            }
                                        />
                                        <Input
                                            type="time"
                                            step={300}
                                            aria-label={`Jam selesai slot ${i + 1}`}
                                            value={sl.end}
                                            invalid={!!err}
                                            onChange={(e) =>
                                                update(i, {
                                                    end: e.target.value,
                                                })
                                            }
                                        />
                                        {isDesktop && (
                                            <span className="text-cap text-abu">
                                                {dur > 0
                                                    ? fmtDuration(dur)
                                                    : '-'}
                                            </span>
                                        )}
                                        <Button
                                            variant="ghost"
                                            iconOnly
                                            icon={Trash2}
                                            aria-label={`Hapus slot ${i + 1}`}
                                            title="Hapus slot"
                                            onClick={() =>
                                                setSlots((xs) =>
                                                    xs.filter(
                                                        (_, k) => k !== i,
                                                    ),
                                                )
                                            }
                                        />
                                    </div>
                                    {err && (
                                        <p className="text-cap text-err mt-1">
                                            {err}
                                        </p>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                    {slotsErr && (
                        <p className="text-cap text-err mt-2">{slotsErr}</p>
                    )}
                    <Button icon={Plus} className="mt-3" onClick={addSlot}>
                        Tambah slot
                    </Button>
                </div>
            </Card>

            {hidden.length > 0 && (
                <Message
                    tone="wait"
                    className="mb-4"
                    title={`${hidden.length} pemesanan mendatang tidak akan tampil di tabel`}
                >
                    Pemesanan tersebut berada di luar hari atau slot baru.
                    Datanya tetap tercatat dan bisa dikelola di Kelola
                    Pemesanan.
                </Message>
            )}

            <div
                className={cx('flex flex-wrap gap-2', !isDesktop && 'flex-col')}
            >
                <Button variant="primary" onClick={save} disabled={!dirty}>
                    Simpan pengaturan
                </Button>
                {dirty && (
                    <Button
                        onClick={() => {
                            setDays(s.ops.days);
                            setSlots(s.ops.slots);
                            setAttempted(false);
                        }}
                    >
                        Batalkan perubahan
                    </Button>
                )}
                {!isDefault && (
                    <Button
                        variant="ghost"
                        icon={RotateCcw}
                        onClick={() => {
                            setDays(DEFAULT_OPS.days);
                            setSlots(DEFAULT_OPS.slots);
                        }}
                    >
                        Kembalikan ke bawaan
                    </Button>
                )}
            </div>
        </div>
    );
}
