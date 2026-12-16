import {
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import {
    ArrowRight,
    Ban,
    CalendarDays,
    CircleAlert,
    Clock,
    DoorOpen,
    Info,
    NotebookText,
    Pencil,
    Repeat,
    SearchX,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { useNow } from '../lib/hooks';
import {
    conflictsFor,
    describeChange,
    isEnded,
    isOperationalDay,
    suggestAlternatives,
    useStore,
    type Booking,
    type Suggestion,
} from '../lib/store';
import {
    addDays,
    DAY_NAMES,
    fmtDayMed,
    fmtDuration,
    fmtLong,
    fmtMed,
    fmtRange,
    fmtStamp,
    fmtT,
    toMin,
    weekdayOf,
} from '../lib/time';
import { PanelFrame } from './Panels';
import {
    Button,
    Checkbox,
    EmptyState,
    Field,
    Input,
    Message,
    Select,
    StatusLabel,
    Textarea,
} from './ui';

export interface Draft {
    roomId: string;
    date: string;
    start: string;
    end: string;
    agenda: string;
    note: string;
    repeat: boolean;
    until: string;
}

export type PanelState =
    | { mode: 'new'; draft: Draft }
    | { mode: 'edit'; bookingId: string; draft: Draft }
    | { mode: 'detail'; bookingId: string }
    | null;

export const draftFromBooking = (b: Booking): Draft => ({
    roomId: b.roomId,
    date: b.date,
    start: b.start,
    end: b.end,
    agenda: b.agenda,
    note: b.note,
    repeat: false,
    until: addDays(b.date, 28),
});

const uniqSorted = (xs: string[]) =>
    [...new Set(xs)].sort((a, b) => toMin(a) - toMin(b));

// ---------- Form (new + edit) ----------

export function BookingForm({
    mode,
    bookingId,
    draft,
    onChange,
    onClose,
    onSaved,
    autoFocus = true,
}: {
    mode: 'new' | 'edit';
    bookingId?: string;
    draft: Draft;
    onChange: (patch: Partial<Draft>) => void;
    onClose: () => void;
    onSaved: (ids: string[]) => void;
    autoFocus?: boolean;
}) {
    const s = useStore();
    const now = useNow();
    const uid = useId();
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [conflict, setConflict] = useState<{
        hits: Booking[];
        times: Suggestion[];
        rooms: Suggestion[];
    } | null>(null);
    const [applied, setApplied] = useState<string | null>(null);
    const appliedRef = useRef<string | null>(null);
    const agendaRef = useRef<HTMLInputElement>(null);
    const conflictRef = useRef<HTMLDivElement>(null);

    const booking = bookingId
        ? s.bookings.find((b) => b.id === bookingId)
        : undefined;
    const owner = booking ? s.userOf(booking.userId) : s.me;
    const ownerDept = booking ? booking.dept : s.me.dept;
    const activeRooms = s.rooms.filter(
        (r) => r.active || r.id === draft.roomId,
    );
    const slots = s.ops.slots;

    // Any change to where/when invalidates the last conflict check.
    const key = `${draft.roomId}|${draft.date}|${draft.start}|${draft.end}|${draft.repeat}|${draft.until}`;
    useEffect(() => {
        setConflict(null);
        setErrors((e): Record<string, string> =>
            e.agenda ? { agenda: e.agenda } : {},
        );
        setApplied(appliedRef.current);
        appliedRef.current = null;
    }, [key]);

    useEffect(() => {
        if (autoFocus) agendaRef.current?.focus({ preventScroll: true });
    }, [autoFocus]);

    useEffect(() => {
        if (conflict)
            conflictRef.current?.scrollIntoView({
                block: 'nearest',
                behavior: 'smooth',
            });
    }, [conflict]);

    const startOpts = uniqSorted([...slots.map((x) => x.start), draft.start]);
    const endOpts = uniqSorted([...slots.map((x) => x.end), draft.end]).filter(
        (e) => toMin(e) > toMin(draft.start),
    );

    const occurrences = useMemo(() => {
        if (mode === 'edit' || !draft.repeat || !draft.until)
            return [draft.date];
        const out: string[] = [];
        for (
            let d = draft.date;
            d <= draft.until && out.length < 53;
            d = addDays(d, 7)
        )
            out.push(d);
        return out;
    }, [mode, draft.repeat, draft.until, draft.date]);

    const duration = toMin(draft.end) - toMin(draft.start);

    function setStart(start: string) {
        const end =
            toMin(draft.end) > toMin(start)
                ? draft.end
                : (slots.find((x) => x.start === start)?.end ??
                  endOpts[0] ??
                  draft.end);
        onChange({ start, end });
    }

    function applySuggestion(sg: Suggestion) {
        const label = `${fmtRange(sg.start, sg.end)} di ${s.roomName(sg.roomId)}`;
        appliedRef.current = label;
        onChange({ roomId: sg.roomId, start: sg.start, end: sg.end });
    }

    function save() {
        const e: Record<string, string> = {};
        const room = s.rooms.find((r) => r.id === draft.roomId);
        if (!draft.agenda.trim()) e.agenda = 'Agenda wajib diisi.';
        if (!room || !room.active)
            e.room = 'Ruangan ini tidak aktif. Pilih ruangan lain.';
        if (!draft.date) e.date = 'Tanggal wajib diisi.';
        else if (draft.date < now.date)
            e.date = 'Tanggal sudah lewat. Pilih hari ini atau setelahnya.';
        else if (!isOperationalDay(s.ops, draft.date))
            e.date = `Hari ${DAY_NAMES[weekdayOf(draft.date)]} bukan hari operasional.`;
        if (duration <= 0) e.time = 'Jam selesai harus setelah jam mulai.';
        else if (draft.date === now.date && toMin(draft.end) <= now.min)
            e.time = 'Jam ini sudah lewat. Pilih jam lain.';
        if (
            mode === 'new' &&
            draft.repeat &&
            (!draft.until || draft.until < addDays(draft.date, 7))
        )
            e.until =
                'Pilih tanggal minimal satu minggu setelah tanggal pesanan.';
        setErrors(e);
        if (Object.keys(e).length) {
            if (e.agenda && Object.keys(e).length === 1)
                agendaRef.current?.focus();
            return;
        }
        const exclude = bookingId ? [bookingId] : [];
        const hits = occurrences.flatMap((d) =>
            conflictsFor(
                s.bookings,
                draft.roomId,
                d,
                draft.start,
                draft.end,
                exclude,
            ),
        );
        if (hits.length) {
            setConflict({
                hits,
                ...suggestAlternatives(s, draft, occurrences, exclude, now),
            });
            return;
        }
        const base = {
            roomId: draft.roomId,
            start: draft.start,
            end: draft.end,
            agenda: draft.agenda.trim(),
            note: draft.note.trim(),
        };
        const where = `${room!.name} · ${fmtDayMed(draft.date)} · ${fmtRange(draft.start, draft.end)}`;
        if (mode === 'new') {
            const ids = s.createBookings(
                occurrences.map((date) => ({ ...base, date })),
            );
            s.toast(
                'ok',
                'Ruangan dipesan',
                occurrences.length > 1
                    ? `${where} · ${occurrences.length} jadwal mingguan`
                    : where,
            );
            onSaved(ids);
        } else if (bookingId) {
            s.updateBooking(bookingId, { ...base, date: draft.date });
            s.toast('ok', 'Perubahan disimpan', where);
            onSaved([bookingId]);
        }
    }

    const id = (n: string) => `${uid}-${n}`;

    return (
        <PanelFrame
            title={mode === 'new' ? 'Pesan ruangan' : 'Ubah pesanan'}
            desc={
                mode === 'new'
                    ? 'Cukup isi agenda, lalu simpan.'
                    : 'Perubahan berlaku untuk tanggal ini saja.'
            }
            onClose={onClose}
            footer={
                <>
                    <Button variant="primary" className="flex-1" onClick={save}>
                        {mode === 'new' ? 'Simpan pesanan' : 'Simpan perubahan'}
                    </Button>
                    <Button onClick={onClose}>Batal</Button>
                </>
            }
        >
            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    save();
                }}
            >
                <Field label="Ruangan" htmlFor={id('room')} error={errors.room}>
                    <Select
                        id={id('room')}
                        value={draft.roomId}
                        invalid={!!errors.room}
                        onChange={(e) => onChange({ roomId: e.target.value })}
                    >
                        {activeRooms.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.name}
                                {r.active ? '' : ' (nonaktif)'}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field
                    label="Tanggal"
                    htmlFor={id('date')}
                    error={errors.date}
                    hint={draft.date ? fmtLong(draft.date) : undefined}
                >
                    <Input
                        id={id('date')}
                        type="date"
                        min={now.date}
                        value={draft.date}
                        invalid={!!errors.date}
                        onChange={(e) =>
                            e.target.value && onChange({ date: e.target.value })
                        }
                    />
                </Field>
                <div>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Jam mulai" htmlFor={id('start')}>
                            <Select
                                id={id('start')}
                                value={draft.start}
                                invalid={!!errors.time}
                                onChange={(e) => setStart(e.target.value)}
                            >
                                {startOpts.map((t) => (
                                    <option key={t} value={t}>
                                        {fmtT(t)}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        <Field label="Jam selesai" htmlFor={id('end')}>
                            <Select
                                id={id('end')}
                                value={draft.end}
                                invalid={!!errors.time}
                                onChange={(e) =>
                                    onChange({ end: e.target.value })
                                }
                            >
                                {endOpts.map((t) => (
                                    <option key={t} value={t}>
                                        {fmtT(t)}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    </div>
                    {errors.time ? (
                        <p
                            className="text-cap text-err mt-1 flex items-start gap-1"
                            role="alert"
                        >
                            <CircleAlert
                                size={14}
                                className="mt-0.5 shrink-0"
                                aria-hidden
                            />
                            {errors.time}
                        </p>
                    ) : (
                        duration > 0 && (
                            <p className="text-cap text-abu mt-1">
                                Durasi {fmtDuration(duration)}
                            </p>
                        )
                    )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Nama" htmlFor={id('name')}>
                        <Input
                            id={id('name')}
                            readOnly
                            value={owner?.name ?? ''}
                        />
                    </Field>
                    <Field label="Bagian" htmlFor={id('dept')}>
                        <Input id={id('dept')} readOnly value={ownerDept} />
                    </Field>
                </div>
                <Field
                    label="Agenda"
                    htmlFor={id('agenda')}
                    required
                    error={errors.agenda}
                >
                    <Input
                        id={id('agenda')}
                        ref={agendaRef}
                        value={draft.agenda}
                        invalid={!!errors.agenda}
                        maxLength={80}
                        placeholder="Contoh: Weekly meeting PPIC"
                        onChange={(e) => {
                            onChange({ agenda: e.target.value });
                            if (errors.agenda && e.target.value.trim())
                                setErrors(({ agenda: _a, ...rest }) => rest);
                        }}
                    />
                </Field>
                <Field label="Catatan" htmlFor={id('note')} optional>
                    <Textarea
                        id={id('note')}
                        rows={2}
                        value={draft.note}
                        maxLength={240}
                        placeholder="Contoh: jumlah peserta, perlu proyektor"
                        onChange={(e) => onChange({ note: e.target.value })}
                    />
                </Field>
                {mode === 'new' && (
                    <div className="rounded-btn border-garis border px-3 py-1">
                        <Checkbox
                            checked={draft.repeat}
                            onChange={(v) =>
                                onChange({
                                    repeat: v,
                                    until:
                                        draft.until || addDays(draft.date, 28),
                                })
                            }
                            label="Ulangi tiap minggu"
                            desc={`Opsional. Setiap ${DAY_NAMES[weekdayOf(draft.date)]} pada jam yang sama.`}
                        />
                        {draft.repeat && (
                            <div className="pb-3">
                                <Field
                                    label="Sampai tanggal"
                                    htmlFor={id('until')}
                                    error={errors.until}
                                    hint={
                                        occurrences.length > 1
                                            ? `${occurrences.length} jadwal: ${fmtMed(occurrences[0])} sampai ${fmtMed(occurrences[occurrences.length - 1])}`
                                            : undefined
                                    }
                                >
                                    <Input
                                        id={id('until')}
                                        type="date"
                                        min={addDays(draft.date, 7)}
                                        value={draft.until}
                                        invalid={!!errors.until}
                                        onChange={(e) =>
                                            onChange({ until: e.target.value })
                                        }
                                    />
                                </Field>
                            </div>
                        )}
                    </div>
                )}

                {applied && !conflict && (
                    <Message tone="neutral" title="Saran dipakai">
                        Jam diganti ke {applied}. Periksa isian lalu klik{' '}
                        {mode === 'new' ? 'Simpan pesanan' : 'Simpan perubahan'}
                        .
                    </Message>
                )}

                {conflict && (
                    <div ref={conflictRef} className="flex flex-col gap-3">
                        <Message tone="err" title="Jam ini sudah terisi">
                            <ul className="mt-1 flex flex-col gap-1">
                                {conflict.hits.slice(0, 4).map((h) => (
                                    <li key={h.id}>
                                        {occurrences.length > 1 && (
                                            <span className="font-semibold">
                                                {fmtDayMed(h.date)}:{' '}
                                            </span>
                                        )}
                                        {h.agenda} ({fmtRange(h.start, h.end)},{' '}
                                        {h.dept})
                                    </li>
                                ))}
                                {conflict.hits.length > 4 && (
                                    <li>
                                        dan {conflict.hits.length - 4} jadwal
                                        lain
                                    </li>
                                )}
                            </ul>
                            <p className="mt-2">
                                Isian Anda tetap tersimpan. Pilih saran di bawah
                                atau ubah jamnya.
                            </p>
                        </Message>
                        {conflict.times.length + conflict.rooms.length > 0 ? (
                            <div className="flex flex-col gap-2">
                                <p className="text-cap font-semibold">
                                    Saran jam lain
                                </p>
                                {[...conflict.times, ...conflict.rooms].map(
                                    (sg) => (
                                        <button
                                            key={`${sg.roomId}-${sg.start}`}
                                            type="button"
                                            onClick={() => applySuggestion(sg)}
                                            className="group rounded-btn border-garis hover:border-navy flex min-h-11 items-center justify-between gap-3 border bg-white px-3 py-2 text-left transition-colors"
                                        >
                                            <span className="min-w-0">
                                                <span className="font-semibold tabular-nums">
                                                    {fmtRange(sg.start, sg.end)}
                                                </span>
                                                <span className="text-abu">
                                                    {' '}
                                                    · {s.roomName(sg.roomId)}
                                                </span>
                                            </span>
                                            <span className="text-cap text-abu group-hover:text-navy flex shrink-0 items-center gap-1 font-semibold">
                                                Pakai{' '}
                                                <ArrowRight
                                                    size={14}
                                                    aria-hidden
                                                />
                                            </span>
                                        </button>
                                    ),
                                )}
                            </div>
                        ) : (
                            <p className="text-cap text-abu">
                                Tidak ada jam kosong dengan durasi yang sama
                                pada hari ini. Coba tanggal atau ruangan lain.
                            </p>
                        )}
                    </div>
                )}
                <button
                    type="submit"
                    className="hidden"
                    aria-hidden
                    tabIndex={-1}
                />
            </form>
        </PanelFrame>
    );
}

// ---------- Detail + cancel ----------

function Row({
    icon: Icon,
    label,
    children,
    sub,
}: {
    icon: LucideIcon;
    label: string;
    children: ReactNode;
    sub?: ReactNode;
}) {
    return (
        <div className="grid grid-cols-[20px_1fr] gap-3">
            <Icon size={18} className="text-abu mt-0.5" aria-hidden />
            <div className="min-w-0">
                <dt className="text-cap text-abu">{label}</dt>
                <dd className="break-words">{children}</dd>
                {sub && <dd className="text-cap text-abu">{sub}</dd>}
            </div>
        </div>
    );
}

export function BookingDetail({
    bookingId,
    adminMode,
    onEdit,
    onClose,
    onCancelled,
}: {
    bookingId: string;
    adminMode?: boolean;
    onEdit: (b: Booking) => void;
    onClose: () => void;
    onCancelled: () => void;
}) {
    const s = useStore();
    const now = useNow();
    const uid = useId();
    const [confirming, setConfirming] = useState(false);
    const [scope, setScope] = useState<'one' | 'series'>('one');
    const [reason, setReason] = useState('');
    const [reasonErr, setReasonErr] = useState('');
    const reasonRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        setConfirming(false);
        setScope('one');
        setReason('');
        setReasonErr('');
    }, [bookingId]);

    const b = s.bookings.find((x) => x.id === bookingId);
    if (!b)
        return (
            <PanelFrame title="Detail pesanan" onClose={onClose}>
                <EmptyState
                    icon={SearchX}
                    title="Pesanan tidak ditemukan"
                    desc="Pesanan ini mungkin sudah dihapus."
                />
            </PanelFrame>
        );

    const room = s.rooms.find((r) => r.id === b.roomId);
    const owner = s.userOf(b.userId);
    const isOwn = b.userId === s.me.id;
    const ended = isEnded(b, now);
    const canManage =
        b.status === 'terjadwal' && !ended && (isOwn || s.role === 'ga');
    const needReason = adminMode || !isOwn;
    const seriesAll = b.seriesId
        ? s.bookings.filter(
              (x) => x.seriesId === b.seriesId && x.status === 'terjadwal',
          )
        : [];
    const seriesRest = seriesAll.filter((x) => x.date >= b.date);
    const seriesEnd = seriesAll.reduce(
        (m, x) => (x.date > m ? x.date : m),
        b.date,
    );
    const history = s.history
        .filter(
            (h) =>
                h.bookingId === b.id ||
                (b.seriesId &&
                    h.seriesId === b.seriesId &&
                    h.action === 'dibuat'),
        )
        .sort((x, y) => y.at - x.at);
    const canceller = b.cancelledBy ? s.userOf(b.cancelledBy) : undefined;

    function confirmCancel() {
        if (needReason && !reason.trim()) {
            setReasonErr('Alasan pembatalan wajib diisi.');
            reasonRef.current?.focus();
            return;
        }
        const ids = scope === 'series' ? seriesRest.map((x) => x.id) : [b!.id];
        s.cancelBookings(ids, reason);
        setConfirming(false);
        setReason('');
        s.toast(
            'ok',
            'Pesanan dibatalkan',
            ids.length > 1
                ? `${ids.length} jadwal dibatalkan. Slot kembali kosong.`
                : 'Slot kembali kosong dan tercatat di riwayat perubahan.',
        );
        onCancelled();
    }

    return (
        <PanelFrame
            title="Detail pesanan"
            onClose={onClose}
            footer={
                canManage ? (
                    confirming ? (
                        <>
                            <Button
                                variant="primary"
                                className="flex-1"
                                onClick={confirmCancel}
                            >
                                Ya, batalkan pesanan
                            </Button>
                            <Button onClick={() => setConfirming(false)}>
                                Kembali
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                icon={Pencil}
                                className="flex-1"
                                onClick={() => onEdit(b)}
                            >
                                Ubah pesanan
                            </Button>
                            <Button
                                icon={Ban}
                                className="flex-1"
                                onClick={() => setConfirming(true)}
                            >
                                Batalkan pesanan
                            </Button>
                        </>
                    )
                ) : undefined
            }
        >
            <div className="flex flex-col gap-5">
                <div>
                    <p className="text-panel font-semibold break-words">
                        {b.agenda}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {b.status === 'batal' ? (
                            <StatusLabel tone="err">Batal</StatusLabel>
                        ) : ended ? (
                            <StatusLabel tone="neutral">Selesai</StatusLabel>
                        ) : (
                            <StatusLabel tone="ok">Terjadwal</StatusLabel>
                        )}
                        {isOwn && (
                            <StatusLabel tone="neutral">
                                Pesanan Anda
                            </StatusLabel>
                        )}
                    </div>
                </div>

                <dl className="flex flex-col gap-3">
                    <Row icon={DoorOpen} label="Ruangan" sub={room?.location}>
                        {room?.name ?? 'Ruangan dihapus'}
                        {room && !room.active && (
                            <span className="text-abu"> (nonaktif)</span>
                        )}
                    </Row>
                    <Row icon={CalendarDays} label="Tanggal">
                        {fmtLong(b.date)}
                    </Row>
                    <Row
                        icon={Clock}
                        label="Waktu"
                        sub={fmtDuration(toMin(b.end) - toMin(b.start))}
                    >
                        <span className="tabular-nums">
                            {fmtRange(b.start, b.end)}
                        </span>
                    </Row>
                    <Row icon={User} label="Pemesan">
                        {owner?.name ?? 'Pengguna dihapus'}
                        {isOwn && <span className="text-abu"> (Anda)</span>}
                    </Row>
                    <Row icon={Users} label="Bagian">
                        {b.dept}
                    </Row>
                    {b.note && (
                        <Row icon={NotebookText} label="Catatan">
                            {b.note}
                        </Row>
                    )}
                    {b.seriesId && seriesAll.length > 1 && (
                        <Row icon={Repeat} label="Rapat rutin">
                            Setiap {DAY_NAMES[weekdayOf(b.date)]} sampai{' '}
                            {fmtMed(seriesEnd)}
                        </Row>
                    )}
                </dl>

                {b.status === 'batal' && (
                    <Message tone="err" title="Pesanan dibatalkan">
                        {canceller
                            ? `Oleh ${canceller.name} (${canceller.dept})`
                            : 'Dibatalkan'}
                        {b.cancelledAt ? ` · ${fmtStamp(b.cancelledAt)}` : ''}
                        {b.cancelReason && (
                            <p className="mt-1">Alasan: {b.cancelReason}</p>
                        )}
                    </Message>
                )}

                {!canManage && b.status === 'terjadwal' && !ended && (
                    <Message tone="neutral">
                        Pesanan ini milik {owner?.name ?? 'pengguna lain'} (
                        {b.dept}). Hanya pemesan yang dapat mengubah atau
                        membatalkannya.
                    </Message>
                )}

                {confirming && (
                    <div
                        className="rounded-btn border-err/25 bg-err-bg text-err flex flex-col gap-3 border p-4"
                        role="alert"
                    >
                        <div>
                            <p className="font-semibold">
                                Batalkan pesanan ini?
                            </p>
                            <p className="text-cap">
                                Slot akan kembali kosong dan pembatalan dicatat
                                di riwayat perubahan.
                            </p>
                        </div>
                        {seriesRest.length > 1 && (
                            <fieldset className="text-navy flex flex-col">
                                <legend className="text-cap text-err mb-1 font-semibold">
                                    Rapat rutin
                                </legend>
                                {(
                                    [
                                        ['one', `Hanya ${fmtDayMed(b.date)}`],
                                        [
                                            'series',
                                            `Tanggal ini dan seterusnya (${seriesRest.length} jadwal)`,
                                        ],
                                    ] as const
                                ).map(([v, label]) => (
                                    <label
                                        key={v}
                                        className="flex min-h-11 cursor-pointer items-center gap-3"
                                    >
                                        <input
                                            type="radio"
                                            name={`${uid}-scope`}
                                            checked={scope === v}
                                            onChange={() => setScope(v)}
                                            className="accent-navy size-5"
                                        />
                                        <span>{label}</span>
                                    </label>
                                ))}
                            </fieldset>
                        )}
                        <div className="text-navy">
                            <Field
                                label="Alasan pembatalan"
                                htmlFor={`${uid}-reason`}
                                required={needReason}
                                optional={!needReason}
                                error={reasonErr}
                            >
                                <Textarea
                                    id={`${uid}-reason`}
                                    ref={reasonRef}
                                    rows={2}
                                    value={reason}
                                    invalid={!!reasonErr}
                                    placeholder={
                                        needReason
                                            ? 'Contoh: ruangan dipakai untuk audit customer'
                                            : 'Contoh: rapat diundur'
                                    }
                                    onChange={(e) => {
                                        setReason(e.target.value);
                                        if (e.target.value.trim())
                                            setReasonErr('');
                                    }}
                                />
                            </Field>
                        </div>
                    </div>
                )}

                {history.length > 0 && (
                    <div>
                        <p className="text-cap mb-2 font-semibold">Riwayat</p>
                        <ol className="border-garis flex flex-col gap-3 border-l pl-4">
                            {history.map((h) => {
                                const actor = s.userOf(h.actorId);
                                const changes = h.prev
                                    ? describeChange(h.prev, h.snap, s.roomName)
                                    : [];
                                return (
                                    <li key={h.id} className="text-cap">
                                        <p>
                                            <span className="font-semibold">
                                                {h.action === 'dibuat'
                                                    ? 'Dibuat'
                                                    : h.action === 'diubah'
                                                      ? 'Diubah'
                                                      : 'Dibatalkan'}
                                            </span>{' '}
                                            oleh {actor?.name ?? 'pengguna'} (
                                            {actor?.dept ?? '-'})
                                            {h.action === 'dibuat' &&
                                                (h.count ?? 1) > 1 &&
                                                ` · ${h.count} jadwal mingguan`}
                                        </p>
                                        {changes.map((c) => (
                                            <p
                                                key={c.label}
                                                className="text-abu"
                                            >
                                                {c.label}:{' '}
                                                <span className="line-through">
                                                    {c.from}
                                                </span>{' '}
                                                → {c.to}
                                            </p>
                                        ))}
                                        {h.reason && (
                                            <p className="text-abu">
                                                Alasan: {h.reason}
                                            </p>
                                        )}
                                        <p className="text-abu">
                                            {fmtStamp(h.at)}
                                        </p>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                )}

                {ended && b.status === 'terjadwal' && (
                    <p className="text-cap text-abu flex items-center gap-2">
                        <Info size={14} aria-hidden /> Pesanan sudah selesai
                        sehingga tidak dapat diubah.
                    </p>
                )}
            </div>
        </PanelFrame>
    );
}
