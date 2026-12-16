import { useMemo, useState } from 'react';
import {
    ArrowLeftRight,
    Car,
    ChartColumn,
    ClipboardList,
    Download,
} from 'lucide-react';
import {
    Button,
    Card,
    CardHeader,
    cx,
    EmptyState,
    Field,
    Input,
    PageHeader,
    Segmented,
    Select,
    StatusLabel,
    td,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { categoryName } from '../lib/priority';
import { isOperationalDay, useStore, type Booking } from '../lib/store';
import {
    addDays,
    currentWeekStart,
    fmtDateRange,
    fmtDayShort,
    fmtHours,
    fmtHoursNum,
    fmtRange,
    isoOf,
    parseIso,
    toMin,
} from '../lib/time';

type ReportModule = 'ruang' | 'mobil' | 'atk' | 'barang';
type ReportView = 'ringkasan' | 'rincian';
type Preset = 'minggu' | 'bulan' | 'bulan-lalu' | 'custom';

const MODULES: { value: ReportModule; label: string }[] = [
    { value: 'ruang', label: 'Ruang Rapat' },
    { value: 'mobil', label: 'Kendaraan Operasional' },
    { value: 'atk', label: 'Inventori ATK' },
    { value: 'barang', label: 'Barang Masuk/Keluar' },
];

const PRESETS: { value: Preset; label: string }[] = [
    { value: 'minggu', label: 'Pekan ini' },
    { value: 'bulan', label: 'Bulan ini' },
    { value: 'bulan-lalu', label: 'Bulan lalu' },
    { value: 'custom', label: 'Pilih tanggal' },
];

function presetRange(p: Preset, today: string): [string, string] {
    const d = parseIso(today);
    if (p === 'minggu') {
        const ws = currentWeekStart(today);
        return [ws, addDays(ws, 6)];
    }
    if (p === 'bulan-lalu')
        return [
            isoOf(new Date(d.getFullYear(), d.getMonth() - 1, 1)),
            isoOf(new Date(d.getFullYear(), d.getMonth(), 0)),
        ];
    return [
        isoOf(new Date(d.getFullYear(), d.getMonth(), 1)),
        isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
    ];
}

interface SummaryRow {
    key: string;
    label: string;
    sub?: string;
    count: number;
    minutes: number;
    pct: number;
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
    const esc = (v: string | number) => {
        const str = String(v);
        return /[;"\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const csv = '\ufeff' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
    const url = URL.createObjectURL(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const minsOf = (b: { start: string; end: string }) =>
    toMin(b.end) - toMin(b.start);

export default function LaporanPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const [mod, setMod] = useState<ReportModule>('ruang');
    const [view, setView] = useState<ReportView>('ringkasan');
    const [preset, setPreset] = useState<Preset>('bulan');
    const [[from, to], setRange] = useState<[string, string]>(() =>
        presetRange('bulan', now.date),
    );

    const rangeErr =
        !from || !to
            ? 'Isi tanggal awal dan akhir.'
            : from > to
              ? 'Tanggal akhir harus sama atau setelah tanggal awal.'
              : '';

    const allInRange = useMemo(
        () =>
            rangeErr
                ? []
                : s.bookings
                      .filter((b) => b.date >= from && b.date <= to)
                      .sort((a, b) =>
                          (a.date + a.start).localeCompare(b.date + b.start),
                      ),
        [rangeErr, s.bookings, from, to],
    );

    const data = useMemo(
        () => allInRange.filter((b) => b.status === 'terjadwal'),
        [allInRange],
    );
    const overriddenCount = useMemo(
        () =>
            allInRange.filter((b) => b.status === 'batal' && !!b.overriddenBy)
                .length,
        [allInRange],
    );
    const cancelledManual = useMemo(
        () =>
            allInRange.filter((b) => b.status === 'batal' && !b.overriddenBy)
                .length,
        [allInRange],
    );

    const totalMin = useMemo(
        () => data.reduce((n, b) => n + minsOf(b), 0),
        [data],
    );

    // Hitung kapasitas menit operasional per ruangan pada rentang tanggal [from..to] untuk utilitas %.
    const roomCapacityMin = useMemo(() => {
        if (rangeErr) return 0;
        const dailyMin = s.ops.slots.reduce((n, sl) => n + minsOf(sl), 0);
        if (dailyMin === 0) return 0;
        let opDaysCount = 0;
        for (
            let d = from, guard = 0;
            d <= to && guard < 400;
            d = addDays(d, 1), guard++
        ) {
            if (isOperationalDay(s.ops, d)) opDaysCount++;
        }
        return opDaysCount * dailyMin;
    }, [rangeErr, from, to, s.ops]);

    const byRoom: SummaryRow[] = useMemo(
        () =>
            s.rooms
                .map((r) => {
                    const xs = data.filter((b) => b.roomId === r.id);
                    const minutes = xs.reduce((n, b) => n + minsOf(b), 0);
                    return {
                        key: r.id,
                        label: r.name,
                        sub: r.active ? r.location : `${r.location} · Nonaktif`,
                        count: xs.length,
                        minutes,
                        pct:
                            roomCapacityMin > 0
                                ? Math.round((minutes / roomCapacityMin) * 100)
                                : 0,
                    };
                })
                .filter(
                    (r) =>
                        r.count > 0 ||
                        s.rooms.find((x) => x.id === r.key)?.active,
                )
                .sort(
                    (a, b) =>
                        b.minutes - a.minutes || a.label.localeCompare(b.label),
                ),
        [s.rooms, data, roomCapacityMin],
    );

    const byDept: SummaryRow[] = useMemo(() => {
        const depts = [...new Set(data.map((b) => b.dept))];
        return depts
            .map((d) => {
                const xs = data.filter((b) => b.dept === d);
                const minutes = xs.reduce((n, b) => n + minsOf(b), 0);
                return {
                    key: d,
                    label: d,
                    count: xs.length,
                    minutes,
                    pct:
                        totalMin > 0
                            ? Math.round((minutes / totalMin) * 100)
                            : 0,
                };
            })
            .sort(
                (a, b) =>
                    b.minutes - a.minutes || a.label.localeCompare(b.label),
            );
    }, [data, totalMin]);

    const byCategory: SummaryRow[] = useMemo(() => {
        const catIds = [...new Set(data.map((b) => b.categoryId))];
        return catIds
            .map((cid) => {
                const xs = data.filter((b) => b.categoryId === cid);
                const minutes = xs.reduce((n, b) => n + minsOf(b), 0);
                return {
                    key: cid,
                    label: categoryName(s.ops.priority.categories, cid),
                    count: xs.length,
                    minutes,
                    pct:
                        totalMin > 0
                            ? Math.round((minutes / totalMin) * 100)
                            : 0,
                };
            })
            .sort(
                (a, b) =>
                    b.minutes - a.minutes || a.label.localeCompare(b.label),
            );
    }, [data, totalMin, s.ops.priority.categories]);

    const statusText = (b: Booking) =>
        b.status === 'batal'
            ? b.overriddenBy
                ? 'Dipindahkan'
                : 'Batal'
            : 'Terjadwal';

    function exportCsv() {
        const rows: (string | number)[][] = [
            ['Laporan Pemakaian Ruang Rapat - PT Fuji Seat Indonesia'],
            ['Periode', fmtDateRange(from, to)],
            ['Rapat terjadwal', data.length],
            ['Total jam pakai', fmtHoursNum(totalMin)],
            ['Dibatalkan', cancelledManual],
            ['Dipindahkan (prioritas)', overriddenCount],
            [],
            ['Rekap per ruangan'],
            ['Ruangan', 'Lokasi', 'Jumlah jadwal', 'Total jam', 'Utilitas (%)'],
            ...byRoom.map((r) => [
                r.label,
                r.sub ?? '',
                r.count,
                fmtHoursNum(r.minutes),
                `${r.pct}%`,
            ]),
            ['Total', '', data.length, fmtHoursNum(totalMin), ''],
            [],
            ['Rekap per divisi'],
            ['Divisi', 'Jumlah jadwal', 'Total jam', 'Porsi (%)'],
            ...byDept.map((r) => [
                r.label,
                r.count,
                fmtHoursNum(r.minutes),
                `${r.pct}%`,
            ]),
            [],
            ['Rekap per jenis rapat'],
            ['Jenis rapat', 'Jumlah jadwal', 'Total jam', 'Porsi (%)'],
            ...byCategory.map((r) => [
                r.label,
                r.count,
                fmtHoursNum(r.minutes),
                `${r.pct}%`,
            ]),
            [],
            ['Rincian jadwal'],
            [
                'Tanggal',
                'Jam',
                'Ruangan',
                'Agenda',
                'Jenis rapat',
                'Dicatat oleh',
                'Divisi',
                'Status',
            ],
            ...allInRange.map((b) => [
                b.date,
                fmtRange(b.start, b.end),
                s.roomName(b.roomId),
                b.agenda,
                categoryName(s.ops.priority.categories, b.categoryId),
                b.bookerName,
                b.dept,
                statusText(b),
            ]),
        ];
        downloadCsv(`laporan-ruang-rapat_${from}_${to}.csv`, rows);
        s.toast(
            'ok',
            'File CSV diunduh',
            `laporan-ruang-rapat_${from}_${to}.csv`,
        );
    }

    const summaryTable = (
        title: string,
        desc: string,
        firstCol: string,
        pctCol: string,
        rows: SummaryRow[],
        showTotal = true,
    ) => (
        <Card>
            <CardHeader title={title} desc={desc} />
            <table className="w-full text-left">
                <thead>
                    <tr className="border-garis border-b">
                        <th className={th}>{firstCol}</th>
                        <th className={cx(th, 'text-right')}>Jadwal</th>
                        <th className={cx(th, 'text-right')}>Total jam</th>
                        <th className={cx(th, 'text-right')}>{pctCol}</th>
                    </tr>
                </thead>
                <tbody className="divide-garis divide-y">
                    {rows.map((r) => (
                        <tr key={r.key}>
                            <td className={cx(td, 'font-semibold')}>
                                {r.label}
                                {r.sub && (
                                    <span className="text-cap text-abu block font-normal">
                                        {r.sub}
                                    </span>
                                )}
                            </td>
                            <td className={cx(td, 'text-right tabular-nums')}>
                                {r.count}
                            </td>
                            <td
                                className={cx(
                                    td,
                                    'text-right whitespace-nowrap tabular-nums',
                                )}
                            >
                                {fmtHours(r.minutes)}
                            </td>
                            <td
                                className={cx(
                                    td,
                                    'text-right text-abu tabular-nums',
                                )}
                            >
                                {r.pct}%
                            </td>
                        </tr>
                    ))}
                </tbody>
                {showTotal && (
                    <tfoot>
                        <tr className="border-garis bg-latar/60 border-t-2">
                            <td className={cx(td, 'font-semibold')}>Total</td>
                            <td
                                className={cx(
                                    td,
                                    'text-right font-semibold tabular-nums',
                                )}
                            >
                                {data.length}
                            </td>
                            <td
                                className={cx(
                                    td,
                                    'text-right font-semibold whitespace-nowrap tabular-nums',
                                )}
                            >
                                {fmtHours(totalMin)}
                            </td>
                            <td className={td} />
                        </tr>
                    </tfoot>
                )}
            </table>
        </Card>
    );

    const choosePreset = (p: Preset) => {
        setPreset(p);
        if (p !== 'custom') setRange(presetRange(p, now.date));
    };

    const statusBadge = (b: Booking) =>
        b.status === 'batal' ? (
            b.overriddenBy ? (
                <StatusLabel tone="wait">Dipindahkan</StatusLabel>
            ) : (
                <StatusLabel tone="err">Batal</StatusLabel>
            )
        ) : (
            <StatusLabel tone="ok">Terjadwal</StatusLabel>
        );

    return (
        <div>
            <PageHeader
                title="Laporan"
                desc="Rekap dan rincian operasional GA per modul dan periode."
                actions={
                    mod === 'ruang' ? (
                        <Button
                            variant="primary"
                            icon={Download}
                            disabled={allInRange.length === 0}
                            onClick={exportCsv}
                        >
                            Unduh CSV
                        </Button>
                    ) : undefined
                }
            />

            <div className="mb-4">
                {isDesktop ? (
                    <Segmented
                        label="Pilih modul laporan"
                        value={mod}
                        onChange={setMod}
                        options={MODULES}
                    />
                ) : (
                    <Field label="Modul" htmlFor="lp-mod">
                        <Select
                            id="lp-mod"
                            value={mod}
                            onChange={(e) =>
                                setMod(e.target.value as ReportModule)
                            }
                        >
                            {MODULES.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                )}
            </div>

            {mod !== 'ruang' ? (
                <Card>
                    <EmptyState
                        icon={
                            mod === 'mobil'
                                ? Car
                                : mod === 'atk'
                                  ? ClipboardList
                                  : ArrowLeftRight
                        }
                        title={`Laporan ${MODULES.find((m) => m.value === mod)?.label} belum tersedia`}
                        desc="Rekap laporan modul ini akan aktif otomatis setelah modulnya dirancang."
                    />
                </Card>
            ) : (
                <>
                    <Card className="mb-4 p-4">
                        <div
                            className={cx(
                                'flex gap-3',
                                isDesktop ? 'flex-row items-end' : 'flex-col',
                            )}
                        >
                            {isDesktop ? (
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span className="text-cap font-semibold">
                                        Periode
                                    </span>
                                    <Segmented
                                        label="Periode"
                                        value={preset}
                                        onChange={choosePreset}
                                        options={PRESETS}
                                    />
                                </div>
                            ) : (
                                <Field label="Periode" htmlFor="lp-preset">
                                    <Select
                                        id="lp-preset"
                                        value={preset}
                                        onChange={(e) =>
                                            choosePreset(
                                                e.target.value as Preset,
                                            )
                                        }
                                    >
                                        {PRESETS.map((p) => (
                                            <option
                                                key={p.value}
                                                value={p.value}
                                            >
                                                {p.label}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            )}
                            <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-100">
                                <Field label="Dari tanggal" htmlFor="lp-from">
                                    <Input
                                        id="lp-from"
                                        type="date"
                                        value={from}
                                        invalid={!!rangeErr}
                                        onChange={(e) => {
                                            setPreset('custom');
                                            setRange([e.target.value, to]);
                                        }}
                                    />
                                </Field>
                                <Field label="Sampai tanggal" htmlFor="lp-to">
                                    <Input
                                        id="lp-to"
                                        type="date"
                                        value={to}
                                        invalid={!!rangeErr}
                                        onChange={(e) => {
                                            setPreset('custom');
                                            setRange([from, e.target.value]);
                                        }}
                                    />
                                </Field>
                            </div>
                        </div>
                        {rangeErr && (
                            <p className="text-cap text-err mt-3" role="alert">
                                {rangeErr}
                            </p>
                        )}
                    </Card>

                    {!rangeErr && (
                        <Card className="mb-4">
                            <dl className="divide-garis grid grid-cols-2 divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                                <div className="px-5 py-3.5">
                                    <dt className="text-cap text-abu">
                                        Jadwal terlaksana
                                    </dt>
                                    <dd className="text-panel mt-0.5 font-bold tabular-nums">
                                        {data.length} rapat
                                    </dd>
                                </div>
                                <div className="px-5 py-3.5">
                                    <dt className="text-cap text-abu">
                                        Total jam pakai
                                    </dt>
                                    <dd className="text-panel mt-0.5 font-bold tabular-nums">
                                        {fmtHours(totalMin)}
                                    </dd>
                                </div>
                                <div className="px-5 py-3.5">
                                    <dt className="text-cap text-abu">
                                        Dibatalkan
                                    </dt>
                                    <dd className="text-panel mt-0.5 font-bold tabular-nums">
                                        {cancelledManual}
                                    </dd>
                                </div>
                                <div className="px-5 py-3.5">
                                    <dt className="text-cap text-abu">
                                        Dipindahkan (prioritas)
                                    </dt>
                                    <dd className="text-panel mt-0.5 font-bold tabular-nums">
                                        {overriddenCount}
                                    </dd>
                                </div>
                            </dl>
                        </Card>
                    )}

                    {allInRange.length === 0 ? (
                        <Card>
                            <EmptyState
                                icon={ChartColumn}
                                title={
                                    rangeErr
                                        ? 'Periode belum valid'
                                        : 'Tidak ada jadwal pada periode ini'
                                }
                                desc={
                                    rangeErr ||
                                    'Pilih periode lain untuk melihat laporan.'
                                }
                            />
                        </Card>
                    ) : (
                        <>
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <Segmented
                                    label="Tampilan laporan"
                                    value={view}
                                    onChange={setView}
                                    className={cx(!isDesktop && 'w-full')}
                                    options={[
                                        {
                                            value: 'ringkasan',
                                            label: 'Ringkasan',
                                        },
                                        {
                                            value: 'rincian',
                                            label: `Rincian jadwal (${allInRange.length})`,
                                        },
                                    ]}
                                />
                                <p className="text-cap text-abu">
                                    {fmtDateRange(from, to)}
                                </p>
                            </div>

                            {view === 'ringkasan' ? (
                                data.length === 0 ? (
                                    <Card>
                                        <EmptyState
                                            icon={ChartColumn}
                                            title="Tidak ada jadwal aktif pada periode ini"
                                            desc="Semua jadwal pada periode ini berstatus batal atau dipindahkan. Buka tab Rincian jadwal untuk melihat daftarnya."
                                        />
                                    </Card>
                                ) : (
                                    <div className="flex flex-col gap-4">
                                        {summaryTable(
                                            'Utilitas per ruangan',
                                            'Persentase dihitung terhadap total jam operasional aktif pada periode ini.',
                                            'Ruangan',
                                            'Utilitas',
                                            byRoom,
                                            true,
                                        )}
                                        <div className="grid items-start gap-4 xl:grid-cols-2">
                                            {summaryTable(
                                                'Pemakaian per divisi',
                                                'Porsi terhadap total jam pemakaian seluruh ruang.',
                                                'Divisi',
                                                'Porsi',
                                                byDept,
                                                false,
                                            )}
                                            {summaryTable(
                                                'Komposisi jenis rapat',
                                                'Sebaran rapat berdasarkan kategori prioritas.',
                                                'Jenis rapat',
                                                'Porsi',
                                                byCategory,
                                                false,
                                            )}
                                        </div>
                                    </div>
                                )
                            ) : (
                                <Card>
                                    <CardHeader
                                        title="Rincian jadwal"
                                        desc="Daftar lengkap seluruh jadwal pada periode terpilih (termasuk batal dan dipindahkan)."
                                    />
                                    {isDesktop ? (
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-garis border-b">
                                                    <th className={th}>
                                                        Tanggal
                                                    </th>
                                                    <th className={th}>Jam</th>
                                                    <th className={th}>
                                                        Ruangan
                                                    </th>
                                                    <th className={th}>
                                                        Agenda & jenis rapat
                                                    </th>
                                                    <th className={th}>
                                                        Dicatat oleh
                                                    </th>
                                                    <th className={th}>
                                                        Status
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-garis divide-y">
                                                {allInRange.map((b) => (
                                                    <tr key={b.id}>
                                                        <td
                                                            className={cx(
                                                                td,
                                                                'whitespace-nowrap',
                                                            )}
                                                        >
                                                            {fmtDayShort(
                                                                b.date,
                                                            )}
                                                        </td>
                                                        <td
                                                            className={cx(
                                                                td,
                                                                'whitespace-nowrap tabular-nums',
                                                            )}
                                                        >
                                                            {fmtRange(
                                                                b.start,
                                                                b.end,
                                                            )}
                                                        </td>
                                                        <td className={td}>
                                                            {s.roomName(
                                                                b.roomId,
                                                            )}
                                                        </td>
                                                        <td
                                                            className={cx(
                                                                td,
                                                                'font-semibold',
                                                                b.status ===
                                                                    'batal' &&
                                                                    'text-abu line-through',
                                                            )}
                                                        >
                                                            {b.agenda}
                                                            <span className="text-cap text-abu block font-normal no-underline">
                                                                {categoryName(
                                                                    s.ops
                                                                        .priority
                                                                        .categories,
                                                                    b.categoryId,
                                                                )}
                                                            </span>
                                                        </td>
                                                        <td className={td}>
                                                            {b.bookerName}
                                                            <span className="text-cap text-abu block">
                                                                {b.dept}
                                                            </span>
                                                        </td>
                                                        <td className={td}>
                                                            {statusBadge(b)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <ul className="divide-garis divide-y">
                                            {allInRange.map((b) => (
                                                <li
                                                    key={b.id}
                                                    className="flex items-start justify-between gap-3 px-4 py-3"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-cap text-abu">
                                                            {fmtDayShort(
                                                                b.date,
                                                            )}{' '}
                                                            ·{' '}
                                                            <span className="tabular-nums">
                                                                {fmtRange(
                                                                    b.start,
                                                                    b.end,
                                                                )}
                                                            </span>
                                                        </p>
                                                        <p
                                                            className={cx(
                                                                'font-semibold wrap-break-word',
                                                                b.status ===
                                                                    'batal' &&
                                                                    'text-abu line-through',
                                                            )}
                                                        >
                                                            {b.agenda}
                                                        </p>
                                                        <p className="text-cap text-abu">
                                                            {s.roomName(
                                                                b.roomId,
                                                            )}{' '}
                                                            ·{' '}
                                                            {categoryName(
                                                                s.ops.priority
                                                                    .categories,
                                                                b.categoryId,
                                                            )}
                                                        </p>
                                                        <p className="text-cap text-abu">
                                                            {b.bookerName} ·{' '}
                                                            {b.dept}
                                                        </p>
                                                    </div>
                                                    {statusBadge(b)}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </Card>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
