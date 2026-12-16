import { useEffect, useMemo, useRef, useState } from 'react';
import {
    CalendarDays,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import {
    addDays,
    currentWeekStart,
    fmtDateRange,
    fmtMed,
    isoOf,
    mondayOf,
    MONTHS,
    MONTHS_SHORT,
    parseIso,
} from '../lib/time';
import { PanelFrame, Sheet } from './Panels';
import { Button, cx } from './ui';

const WEEKDAY_HEADS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function buildMonthWeeks(year: number, month: number): string[][] {
    const first = isoOf(new Date(year, month, 1));
    const last = isoOf(new Date(year, month + 1, 0));
    const weeks: string[][] = [];
    let cur = mondayOf(first);
    while (cur <= last || weeks.length < 5) {
        const row: string[] = [];
        for (let i = 0; i < 7; i++) row.push(addDays(cur, i));
        weeks.push(row);
        cur = addDays(cur, 7);
        if (cur > last && weeks.length >= 5) break;
    }
    return weeks;
}

function fmtShortRange(a: string, b: string) {
    const da = parseIso(a);
    const db = parseIso(b);
    if (
        da.getMonth() === db.getMonth() &&
        da.getFullYear() === db.getFullYear()
    )
        return `${da.getDate()}–${db.getDate()} ${MONTHS_SHORT[db.getMonth()]}`;
    return `${da.getDate()} ${MONTHS_SHORT[da.getMonth()]}–${db.getDate()} ${MONTHS_SHORT[db.getMonth()]}`;
}

export function WeekPicker({
    weekStart,
    weekFrom,
    weekTo,
    today,
    opDays,
    maxDate,
    desktop,
    onSelectWeek,
    onThisWeek,
}: {
    weekStart: string;
    weekFrom: string;
    weekTo: string;
    today: string;
    opDays: number[];
    maxDate?: string | null;
    desktop: boolean;
    onSelectWeek: (monday: string, pickedDate: string) => void;
    onThisWeek: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState(() => {
        const d = parseIso(weekStart);
        return { year: d.getFullYear(), month: d.getMonth() };
    });
    const ref = useRef<HTMLDivElement>(null);

    const isCurrentWeek = weekStart === currentWeekStart(today);

    // Sinkronkan bulan kalender saat popover dibuka.
    function toggle() {
        if (!open) {
            const d = parseIso(weekStart);
            setView({ year: d.getFullYear(), month: d.getMonth() });
        }
        setOpen((v) => !v);
    }

    useEffect(() => {
        if (!open || !desktop) return;
        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node))
                setOpen(false);
        };
        const onKey = (e: KeyboardEvent) =>
            e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open, desktop]);

    const weeks = useMemo(
        () => buildMonthWeeks(view.year, view.month),
        [view.year, view.month],
    );

    function shiftMonth(delta: number) {
        setView((v) => {
            const d = new Date(v.year, v.month + delta, 1);
            return { year: d.getFullYear(), month: d.getMonth() };
        });
    }

    function pick(monday: string, date: string) {
        onSelectWeek(monday, date);
        setOpen(false);
    }

    const calendarBody = (
        <div>
            <div className="mb-3 flex items-center justify-between gap-2">
                <button
                    type="button"
                    aria-label="Bulan sebelumnya"
                    onClick={() => shiftMonth(-1)}
                    className="rounded-btn text-navy hover:bg-latar flex size-9 items-center justify-center transition-colors"
                >
                    <ChevronLeft size={18} aria-hidden />
                </button>
                <span className="text-body font-semibold">
                    {MONTHS[view.month]} {view.year}
                </span>
                <button
                    type="button"
                    aria-label="Bulan berikutnya"
                    onClick={() => shiftMonth(1)}
                    className="rounded-btn text-navy hover:bg-latar flex size-9 items-center justify-center transition-colors"
                >
                    <ChevronRight size={18} aria-hidden />
                </button>
            </div>

            <div className="mb-1 grid grid-cols-7 text-center">
                {WEEKDAY_HEADS.map((h) => (
                    <span
                        key={h}
                        className="text-cap text-abu py-1 font-semibold"
                    >
                        {h}
                    </span>
                ))}
            </div>

            <div
                role="grid"
                aria-label="Pilih pekan"
                className="flex flex-col gap-1"
            >
                {weeks.map((row) => {
                    const rowMonday = row[0];
                    const selected = rowMonday === weekStart;
                    return (
                        <div
                            key={rowMonday}
                            role="row"
                            className={cx(
                                'grid grid-cols-7 rounded-btn transition-colors',
                                selected
                                    ? 'bg-navy text-white'
                                    : 'hover:bg-latar focus-within:bg-latar',
                            )}
                        >
                            {row.map((iso, idx) => {
                                const d = parseIso(iso);
                                const inMonth = d.getMonth() === view.month;
                                const isToday = iso === today;
                                const wd = idx === 6 ? 0 : idx + 1;
                                const isOp = opDays.includes(wd);
                                const beyond = !!maxDate && iso > maxDate;
                                return (
                                    <button
                                        key={iso}
                                        type="button"
                                        role="gridcell"
                                        aria-selected={selected}
                                        aria-current={
                                            isToday ? 'date' : undefined
                                        }
                                        onClick={() => pick(rowMonday, iso)}
                                        className={cx(
                                            'relative flex h-10 flex-col items-center justify-center rounded-btn text-cap tabular-nums focus-visible:z-10',
                                            selected
                                                ? inMonth && isOp && !beyond
                                                    ? 'font-semibold text-white'
                                                    : 'text-white/55'
                                                : inMonth && isOp && !beyond
                                                  ? 'text-navy'
                                                  : 'text-abu/45',
                                            isToday && 'font-bold',
                                        )}
                                    >
                                        <span>{d.getDate()}</span>
                                        {isToday && (
                                            <span
                                                aria-hidden
                                                className={cx(
                                                    'mt-0.5 size-1 rounded-full',
                                                    selected
                                                        ? 'bg-white'
                                                        : 'bg-navy',
                                                )}
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    );
                })}
            </div>

            {maxDate && (
                <p className="text-cap text-abu mt-2 px-1">
                    Penjadwalan maks. s.d. {fmtMed(maxDate)}
                </p>
            )}

            <div className="border-garis mt-3 flex items-center justify-between gap-2 border-t pt-3">
                <span className="text-cap text-abu truncate">
                    {fmtDateRange(weekFrom, weekTo)}
                </span>
                <Button
                    variant="ghost"
                    disabled={isCurrentWeek}
                    onClick={() => {
                        onThisWeek();
                        setOpen(false);
                    }}
                    className="text-cap h-9 px-3"
                >
                    Pekan ini
                </Button>
            </div>
        </div>
    );

    return (
        <div ref={ref} className={cx('relative', !desktop && 'min-w-0 flex-1')}>
            <Button
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={toggle}
                className={cx(
                    !desktop && 'w-full',
                    open && 'border-navy/50 bg-latar',
                )}
            >
                <CalendarDays size={16} className="text-abu" aria-hidden />
                <span className="truncate">
                    {isCurrentWeek
                        ? 'Pekan ini'
                        : fmtShortRange(weekFrom, weekTo)}
                </span>
                <ChevronDown
                    size={14}
                    className={cx(
                        'text-abu transition-transform',
                        open && 'rotate-180',
                    )}
                    aria-hidden
                />
            </Button>

            {open &&
                (desktop ? (
                    <div
                        role="dialog"
                        aria-label="Pilih pekan"
                        className="animate-fade-in rounded-panel border-garis shadow-float absolute top-13 right-0 z-50 w-78 border bg-white p-3"
                    >
                        {calendarBody}
                    </div>
                ) : (
                    <Sheet label="Pilih pekan" onClose={() => setOpen(false)}>
                        <PanelFrame
                            title="Pilih pekan"
                            desc="Ketuk salah satu tanggal untuk menampilkan jadwal pekannya."
                            onClose={() => setOpen(false)}
                        >
                            {calendarBody}
                        </PanelFrame>
                    </Sheet>
                ))}
        </div>
    );
}
