import { useMemo, useState } from 'react';
import { ChevronRight, ListFilter, RotateCcw } from 'lucide-react';
import {
    BookingDetail,
    BookingForm,
    draftFromBooking,
    type Draft,
    type PanelState,
} from '../components/BookingPanel';
import { Drawer, Sheet } from '../components/Panels';
import {
    Button,
    Card,
    CardHeader,
    cx,
    EmptyState,
    Field,
    Input,
    PageHeader,
    Select,
    StatusLabel,
    td,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { categoryName } from '../lib/priority';
import {
    describeChange,
    groupRoomsByLocation,
    useStore,
    type HistoryEntry,
} from '../lib/store';
import {
    addDays,
    currentWeekStart,
    fmtDateRange,
    fmtDayMed,
    fmtDayShort,
    fmtRange,
    fmtStamp,
    parseIso,
} from '../lib/time';

type StatusFilter = 'all' | 'terjadwal' | 'dipindahkan' | 'batal';

export default function KelolaPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const ws = currentWeekStart(now.date);
    const [from, setFrom] = useState(ws);
    const [to, setTo] = useState(addDays(ws, 13));
    const [fRoom, setFRoom] = useState('all');
    const [fDept, setFDept] = useState('all');
    const [fStatus, setFStatus] = useState<StatusFilter>('all');
    const [panel, setPanel] = useState<PanelState>(null);
    const [histLimit, setHistLimit] = useState(8);

    const roomGroups = useMemo(() => groupRoomsByLocation(s.rooms), [s.rooms]);
    const depts = useMemo(
        () => [
            ...new Set([
                ...s.departments.map((d) => d.name),
                ...s.bookings.map((b) => b.dept),
            ]),
        ],
        [s.departments, s.bookings],
    );
    const rangeErr =
        from && to && from > to
            ? 'Tanggal akhir harus sama atau setelah tanggal awal.'
            : '';
    const rows = rangeErr
        ? []
        : s.bookings
              .filter(
                  (b) =>
                      (!from || b.date >= from) &&
                      (!to || b.date <= to) &&
                      (fRoom === 'all' || b.roomId === fRoom) &&
                      (fDept === 'all' || b.dept === fDept) &&
                      (fStatus === 'all' ||
                          (fStatus === 'terjadwal' &&
                              b.status === 'terjadwal') ||
                          (fStatus === 'dipindahkan' &&
                              b.status === 'batal' &&
                              !!b.overriddenBy) ||
                          (fStatus === 'batal' &&
                              b.status === 'batal' &&
                              !b.overriddenBy)),
              )
              .sort((a, b) =>
                  (a.date + a.start).localeCompare(b.date + b.start),
              );
    const isDefault =
        from === ws &&
        to === addDays(ws, 13) &&
        fRoom === 'all' &&
        fDept === 'all' &&
        fStatus === 'all';
    const reset = () => {
        setFrom(ws);
        setTo(addDays(ws, 13));
        setFRoom('all');
        setFDept('all');
        setFStatus('all');
    };
    const activeId = panel && panel.mode !== 'new' ? panel.bookingId : null;
    const close = () => setPanel(null);

    const panelContent =
        panel &&
        (panel.mode === 'detail' ? (
            <BookingDetail
                key={panel.bookingId}
                bookingId={panel.bookingId}
                adminMode
                onClose={close}
                onEdit={(b) =>
                    setPanel({
                        mode: 'edit',
                        bookingId: b.id,
                        draft: draftFromBooking(b, s.me),
                    })
                }
                onCancelled={() => undefined}
            />
        ) : panel.mode === 'edit' ? (
            <BookingForm
                key={panel.bookingId}
                mode="edit"
                bookingId={panel.bookingId}
                draft={panel.draft}
                autoFocus={false}
                onChange={(patch: Partial<Draft>) =>
                    setPanel((p) =>
                        p && p.mode === 'edit'
                            ? { ...p, draft: { ...p.draft, ...patch } }
                            : p,
                    )
                }
                onClose={() =>
                    setPanel({ mode: 'detail', bookingId: panel.bookingId })
                }
                onSaved={(ids) =>
                    setPanel({ mode: 'detail', bookingId: ids[0] })
                }
            />
        ) : null);

    const statusLabel = (b: {
        status: 'terjadwal' | 'batal';
        overriddenBy?: string;
    }) =>
        b.status === 'batal' ? (
            b.overriddenBy ? (
                <StatusLabel tone="wait">Dipindahkan</StatusLabel>
            ) : (
                <StatusLabel tone="err">Batal</StatusLabel>
            )
        ) : (
            <StatusLabel tone="ok">Terjadwal</StatusLabel>
        );

    const history = [...s.history].sort((a, b) => b.at - a.at);

    return (
        <div>
            <PageHeader
                title="Kelola Jadwal"
                desc="Semua jadwal ruang rapat. Klik baris untuk melihat detail, mengubah jadwal, atau membatalkan."
            />

            <Card className="mb-4 p-4">
                <div
                    className={cx(
                        'grid gap-3',
                        isDesktop ? 'grid-cols-5' : 'grid-cols-2',
                    )}
                >
                    <Field label="Dari tanggal" htmlFor="f-from">
                        <Input
                            id="f-from"
                            type="date"
                            value={from}
                            invalid={!!rangeErr}
                            onChange={(e) => setFrom(e.target.value)}
                        />
                    </Field>
                    <Field label="Sampai tanggal" htmlFor="f-to">
                        <Input
                            id="f-to"
                            type="date"
                            value={to}
                            invalid={!!rangeErr}
                            onChange={(e) => setTo(e.target.value)}
                        />
                    </Field>
                    <Field label="Ruangan" htmlFor="f-room">
                        <Select
                            id="f-room"
                            value={fRoom}
                            onChange={(e) => setFRoom(e.target.value)}
                        >
                            <option value="all">Semua ruangan</option>
                            {roomGroups.map((g) => (
                                <optgroup key={g.location} label={g.location}>
                                    {g.rooms.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.name}
                                            {r.active ? '' : ' (nonaktif)'}
                                        </option>
                                    ))}
                                </optgroup>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Divisi" htmlFor="f-dept">
                        <Select
                            id="f-dept"
                            value={fDept}
                            onChange={(e) => setFDept(e.target.value)}
                        >
                            <option value="all">Semua divisi</option>
                            {depts.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field
                        label="Status"
                        htmlFor="f-status"
                        className={cx(!isDesktop && 'col-span-2')}
                    >
                        <Select
                            id="f-status"
                            value={fStatus}
                            onChange={(e) =>
                                setFStatus(e.target.value as StatusFilter)
                            }
                        >
                            <option value="all">Semua status</option>
                            <option value="terjadwal">Terjadwal</option>
                            <option value="dipindahkan">Dipindahkan</option>
                            <option value="batal">Batal</option>
                        </Select>
                    </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {rangeErr ? (
                        <p className="text-cap text-err" role="alert">
                            {rangeErr}
                        </p>
                    ) : (
                        <p className="text-cap text-abu">
                            {rows.length} jadwal
                            {from && to ? ` · ${fmtDateRange(from, to)}` : ''}
                        </p>
                    )}
                    {!isDefault && (
                        <Button
                            variant="ghost"
                            icon={RotateCcw}
                            onClick={reset}
                        >
                            Atur ulang filter
                        </Button>
                    )}
                </div>
            </Card>

            <Card className="mb-4">
                {rows.length === 0 ? (
                    <EmptyState
                        icon={ListFilter}
                        title="Tidak ada jadwal yang cocok"
                        desc="Ubah rentang tanggal atau filter untuk melihat jadwal lain."
                        action={
                            !isDefault ? (
                                <Button onClick={reset}>
                                    Atur ulang filter
                                </Button>
                            ) : undefined
                        }
                    />
                ) : isDesktop ? (
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-garis border-b">
                                <th className={th}>Tanggal</th>
                                <th className={th}>Jam</th>
                                <th className={th}>Ruangan</th>
                                <th className={th}>Agenda</th>
                                <th className={th}>Dicatat oleh</th>
                                <th className={th}>Divisi</th>
                                <th className={th}>Status</th>
                                <th className={th}>
                                    <span className="sr-only">Aksi</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-garis divide-y">
                            {rows.map((b) => (
                                <tr
                                    key={b.id}
                                    onClick={() =>
                                        setPanel({
                                            mode: 'detail',
                                            bookingId: b.id,
                                        })
                                    }
                                    className={cx(
                                        'cursor-pointer transition-colors hover:bg-latar',
                                        activeId === b.id && 'bg-latar',
                                    )}
                                >
                                    <td className={cx(td, 'whitespace-nowrap')}>
                                        {fmtDayShort(b.date)}
                                        <span className="text-cap text-abu block">
                                            {parseIso(b.date).getFullYear()}
                                        </span>
                                    </td>
                                    <td
                                        className={cx(
                                            td,
                                            'whitespace-nowrap tabular-nums',
                                        )}
                                    >
                                        {fmtRange(b.start, b.end)}
                                    </td>
                                    <td className={td}>
                                        {s.roomName(b.roomId)}
                                    </td>
                                    <td
                                        className={cx(
                                            td,
                                            'font-semibold',
                                            b.status === 'batal' &&
                                                'text-abu line-through',
                                        )}
                                    >
                                        {b.agenda}
                                        <span className="text-cap text-abu block font-normal no-underline">
                                            {categoryName(
                                                s.ops.priority.categories,
                                                b.categoryId,
                                            )}
                                        </span>
                                    </td>
                                    <td className={td}>{b.bookerName}</td>
                                    <td className={td}>{b.dept}</td>
                                    <td className={td}>{statusLabel(b)}</td>
                                    <td className={cx(td, 'py-1 text-right')}>
                                        <Button
                                            variant="ghost"
                                            aria-label={`Detail ${b.agenda}`}
                                            className="px-3"
                                        >
                                            Detail{' '}
                                            <ChevronRight
                                                size={16}
                                                aria-hidden
                                            />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <ul className="divide-garis divide-y">
                        {rows.map((b) => (
                            <li key={b.id}>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPanel({
                                            mode: 'detail',
                                            bookingId: b.id,
                                        })
                                    }
                                    className="active:bg-latar flex w-full items-start gap-3 px-4 py-3 text-left"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-cap text-abu">
                                            {fmtDayMed(b.date)} ·{' '}
                                            <span className="tabular-nums">
                                                {fmtRange(b.start, b.end)}
                                            </span>
                                        </p>
                                        <p
                                            className={cx(
                                                'font-semibold wrap-break-word',
                                                b.status === 'batal' &&
                                                    'text-abu line-through',
                                            )}
                                        >
                                            {b.agenda}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {s.roomName(b.roomId)} ·{' '}
                                            {categoryName(
                                                s.ops.priority.categories,
                                                b.categoryId,
                                            )}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {b.bookerName} · {b.dept}
                                        </p>
                                    </div>
                                    {statusLabel(b)}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <Card>
                <CardHeader
                    title="Riwayat perubahan"
                    desc="Siapa, kapan, dan apa yang diubah pada jadwal ruang rapat"
                />
                {history.length === 0 ? (
                    <p className="text-cap text-abu px-5 py-6">
                        Belum ada riwayat.
                    </p>
                ) : (
                    <>
                        <ul className="divide-garis divide-y">
                            {history.slice(0, histLimit).map((h) => (
                                <HistoryRow key={h.id} h={h} />
                            ))}
                        </ul>
                        {history.length > histLimit && (
                            <div className="border-garis border-t px-5 py-3">
                                <Button
                                    variant="ghost"
                                    onClick={() => setHistLimit((n) => n + 10)}
                                >
                                    Tampilkan lebih banyak
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </Card>

            {panelContent &&
                (isDesktop ? (
                    <Drawer label="Detail jadwal" onClose={close}>
                        {panelContent}
                    </Drawer>
                ) : (
                    <Sheet label="Detail jadwal" onClose={close}>
                        {panelContent}
                    </Sheet>
                ))}
        </div>
    );
}

function HistoryRow({ h }: { h: HistoryEntry }) {
    const s = useStore();
    const verb =
        h.action === 'dibuat'
            ? 'membuat'
            : h.action === 'diubah'
              ? 'mengubah'
              : h.action === 'ditimpa'
                ? 'memindahkan'
                : 'membatalkan';
    const changes = h.prev ? describeChange(h.prev, h.snap, s.roomName) : [];
    return (
        <li className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-3">
            <span className="w-24 shrink-0 pt-0.5">
                {h.action === 'dibatalkan' ? (
                    <StatusLabel tone="err">Batal</StatusLabel>
                ) : h.action === 'ditimpa' ? (
                    <StatusLabel tone="wait">Dipindahkan</StatusLabel>
                ) : h.action === 'diubah' ? (
                    <StatusLabel tone="neutral">Diubah</StatusLabel>
                ) : (
                    <StatusLabel tone="ok">Dibuat</StatusLabel>
                )}
            </span>
            <div className="min-w-0 flex-1 basis-60">
                <p>
                    <span className="font-semibold">{h.actor.name}</span>
                    <span className="text-abu"> ({h.actor.dept})</span> {verb}{' '}
                    jadwal{' '}
                    <span
                        className={cx(
                            'font-semibold',
                            (h.action === 'dibatalkan' ||
                                h.action === 'ditimpa') &&
                                'line-through',
                        )}
                    >
                        {h.snap.agenda}
                    </span>
                    {h.action === 'dibuat' && (h.count ?? 1) > 1 && (
                        <span className="text-abu">
                            {' '}
                            · rutin {h.count} minggu
                        </span>
                    )}
                </p>
                <p className="text-cap text-abu">
                    {s.roomName(h.snap.roomId)} · {fmtDayMed(h.snap.date)} ·{' '}
                    <span className="tabular-nums">
                        {fmtRange(h.snap.start, h.snap.end)}
                    </span>
                </p>
                {changes.map((c) => (
                    <p key={c.label} className="text-cap text-abu">
                        {c.label}:{' '}
                        <span className="line-through">{c.from}</span> →{' '}
                        <span className="text-navy">{c.to}</span>
                    </p>
                ))}
                {h.reason && (
                    <p className="text-cap text-abu">Alasan: {h.reason}</p>
                )}
            </div>
            <span className="text-cap text-abu shrink-0 tabular-nums">
                {fmtStamp(h.at)}
            </span>
        </li>
    );
}
