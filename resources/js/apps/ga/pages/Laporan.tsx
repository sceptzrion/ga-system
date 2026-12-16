import { useState } from 'react';
import { ChartColumn, Download } from 'lucide-react';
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
    td,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { useStore } from '../lib/store';
import {
    addDays,
    currentWeekStart,
    fmtDateRange,
    fmtHours,
    fmtHoursNum,
    isoOf,
    parseIso,
    toMin,
} from '../lib/time';

type Preset = 'minggu' | 'bulan' | 'bulan-lalu' | 'custom';

const PRESETS: { value: Preset; label: string }[] = [
    { value: 'minggu', label: 'Minggu ini' },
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

interface Row {
    key: string;
    label: string;
    note?: string;
    count: number;
    minutes: number;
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

export default function LaporanPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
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
    const data = rangeErr
        ? []
        : s.bookings.filter(
              (b) => b.status === 'terjadwal' && b.date >= from && b.date <= to,
          );
    const cancelled = rangeErr
        ? 0
        : s.bookings.filter(
              (b) => b.status === 'batal' && b.date >= from && b.date <= to,
          ).length;
    const mins = (b: { start: string; end: string }) =>
        toMin(b.end) - toMin(b.start);

    const byRoom: Row[] = s.rooms
        .map((r) => {
            const xs = data.filter((b) => b.roomId === r.id);
            return {
                key: r.id,
                label: r.name,
                note: r.active ? undefined : 'Nonaktif',
                count: xs.length,
                minutes: xs.reduce((n, b) => n + mins(b), 0),
            };
        })
        .filter(
            (r) => r.count > 0 || s.rooms.find((x) => x.id === r.key)?.active,
        )
        .sort(
            (a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label),
        );
    const depts = [...new Set(data.map((b) => b.dept))];
    const byDept: Row[] = depts
        .map((d) => {
            const xs = data.filter((b) => b.dept === d);
            return {
                key: d,
                label: d,
                count: xs.length,
                minutes: xs.reduce((n, b) => n + mins(b), 0),
            };
        })
        .sort(
            (a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label),
        );
    const totalMin = data.reduce((n, b) => n + mins(b), 0);

    function exportCsv() {
        const rows: (string | number)[][] = [
            ['Rekap pemakaian ruang rapat'],
            ['Periode', fmtDateRange(from, to)],
            ['Catatan', 'Pemesanan yang dibatalkan tidak dihitung'],
            [],
            ['Rekap per ruangan'],
            ['Ruangan', 'Jumlah pemesanan', 'Total jam'],
            ...byRoom.map((r) => [
                r.label + (r.note ? ` (${r.note})` : ''),
                r.count,
                fmtHoursNum(r.minutes),
            ]),
            ['Total', data.length, fmtHoursNum(totalMin)],
            [],
            ['Rekap per bagian'],
            ['Bagian', 'Jumlah pemesanan', 'Total jam'],
            ...byDept.map((r) => [r.label, r.count, fmtHoursNum(r.minutes)]),
            ['Total', data.length, fmtHoursNum(totalMin)],
        ];
        downloadCsv(`rekap-ruang-rapat_${from}_${to}.csv`, rows);
        s.toast(
            'ok',
            'File CSV diunduh',
            `rekap-ruang-rapat_${from}_${to}.csv`,
        );
    }

    const table = (title: string, first: string, rows: Row[]) => (
        <Card>
            <CardHeader title={title} />
            <table className="w-full text-left">
                <thead>
                    <tr className="border-garis border-b">
                        <th className={th}>{first}</th>
                        <th className={cx(th, 'text-right')}>
                            Jumlah pemesanan
                        </th>
                        <th className={cx(th, 'text-right')}>Total jam</th>
                    </tr>
                </thead>
                <tbody className="divide-garis divide-y">
                    {rows.map((r) => (
                        <tr key={r.key}>
                            <td className={cx(td, 'font-semibold')}>
                                {r.label}
                                {r.note && (
                                    <span className="text-abu font-normal">
                                        {' '}
                                        · {r.note}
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
                        </tr>
                    ))}
                </tbody>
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
                    </tr>
                </tfoot>
            </table>
        </Card>
    );

    const choosePreset = (p: Preset) => {
        setPreset(p);
        if (p !== 'custom') setRange(presetRange(p, now.date));
    };

    return (
        <div>
            <PageHeader
                title="Laporan"
                desc="Rekap pemakaian ruang rapat per periode."
                actions={
                    <Button
                        variant="primary"
                        icon={Download}
                        disabled={data.length === 0}
                        onClick={exportCsv}
                    >
                        Unduh CSV
                    </Button>
                }
            />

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
                                    choosePreset(e.target.value as Preset)
                                }
                            >
                                {PRESETS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    )}
                    <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-[400px]">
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
                {rangeErr ? (
                    <p className="text-cap text-err mt-3" role="alert">
                        {rangeErr}
                    </p>
                ) : (
                    <p className="text-cap text-abu mt-3">
                        {fmtDateRange(from, to)} · {data.length} pemesanan ·{' '}
                        {fmtHours(totalMin)}. Pemesanan yang dibatalkan (
                        {cancelled}) tidak dihitung.
                    </p>
                )}
            </Card>

            {data.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={ChartColumn}
                        title={
                            rangeErr
                                ? 'Periode belum valid'
                                : 'Tidak ada pemesanan pada periode ini'
                        }
                        desc={
                            rangeErr ||
                            'Pilih periode lain untuk melihat rekap.'
                        }
                    />
                </Card>
            ) : (
                <div className="grid items-start gap-4 2xl:grid-cols-2">
                    {table('Per ruangan', 'Ruangan', byRoom)}
                    {table('Per bagian', 'Bagian', byDept)}
                </div>
            )}
        </div>
    );
}
