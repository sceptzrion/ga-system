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
    ChevronDown,
    CircleAlert,
    Clock,
    DoorOpen,
    Info,
    NotebookText,
    Pencil,
    Repeat,
    SearchX,
    Tag,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { useNow } from '../lib/hooks';
import { canRoleOverride, categoryName, sortByRankAsc } from '../lib/priority';
import {
    describeChange,
    groupRoomsByLocation,
    isEnded,
    isOperationalDay,
    maxAdvanceDate,
    suggestAlternatives,
    useStore,
    type Actor,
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
    actorName: string;
    actorDept: string;
    actorEmail: string;
    categoryId: string;
    repeat: boolean;
    until: string;
}

export type PanelState =
    | { mode: 'new'; draft: Draft }
    | { mode: 'edit'; bookingId: string; draft: Draft }
    | { mode: 'detail'; bookingId: string }
    | null;

export const draftFromBooking = (b: Booking, me?: Actor | null): Draft => ({
    roomId: b.roomId,
    date: b.date,
    start: b.start,
    end: b.end,
    agenda: b.agenda,
    note: b.note,
    actorName: me?.name ?? '',
    actorDept: me?.dept ?? '',
    actorEmail: b.bookerEmail ?? '',
    categoryId: b.categoryId,
    repeat: false,
    until: addDays(b.date, 28),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const formatRecipients = (items: Booking[]) => {
    const names = [...new Set(items.map((x) => `${x.bookerName} (${x.dept})`))];
    if (names.length <= 2) return names.join(' dan ');
    return `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`;
};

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
    allowedLocation,
}: {
    mode: 'new' | 'edit';
    bookingId?: string;
    draft: Draft;
    onChange: (patch: Partial<Draft>) => void;
    onClose: () => void;
    onSaved: (ids: string[]) => void;
    autoFocus?: boolean;
    /** Bila diisi (mode QR), pilihan ruangan & saran alternatif dibatasi ke lokasi ini. */
    allowedLocation?: string;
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
    const [pendingOverrides, setPendingOverrides] = useState<Booking[] | null>(
        null,
    );
    const [applied, setApplied] = useState<string | null>(null);
    const appliedRef = useRef<string | null>(null);
    const agendaRef = useRef<HTMLInputElement>(null);
    const actorNameRef = useRef<HTMLInputElement>(null);
    const conflictRef = useRef<HTMLDivElement>(null);

    const booking = bookingId
        ? s.bookings.find((b) => b.id === bookingId)
        : undefined;
    const activeRooms = s.rooms.filter(
        (r) =>
            (r.active || r.id === draft.roomId) &&
            (!allowedLocation ||
                r.location.trim().toLowerCase() ===
                    allowedLocation.trim().toLowerCase()),
    );
    const roomGroups = useMemo(
        () => groupRoomsByLocation(activeRooms),
        [activeRooms],
    );
    const deptOptions = useMemo(
        () => [
            ...new Set([
                ...s.deptNames,
                ...(draft.actorDept ? [draft.actorDept] : []),
            ]),
        ],
        [s.deptNames, draft.actorDept],
    );
    const slots = s.ops.slots;
    const maxDate = maxAdvanceDate(s.ops, now.date);
    const categories = useMemo(
        () => sortByRankAsc(s.ops.priority.categories),
        [s.ops.priority.categories],
    );
    const mayOverride = canRoleOverride(s.ops.priority, s.role);

    // Any change to where/when/category invalidates the last conflict check.
    const key = `${draft.roomId}|${draft.date}|${draft.start}|${draft.end}|${draft.repeat}|${draft.until}|${draft.categoryId}`;
    useEffect(() => {
        setConflict(null);
        setPendingOverrides(null);
        setErrors((e): Record<string, string> => {
            const keep: Record<string, string> = {};
            if (e.agenda) keep.agenda = e.agenda;
            if (e.actorName) keep.actorName = e.actorName;
            if (e.actorDept) keep.actorDept = e.actorDept;
            if (e.actorEmail) keep.actorEmail = e.actorEmail;
            return keep;
        });
        setApplied(appliedRef.current);
        appliedRef.current = null;
    }, [key]);

    useEffect(() => {
        if (autoFocus) agendaRef.current?.focus({ preventScroll: true });
    }, [autoFocus]);

    useEffect(() => {
        if (conflict || pendingOverrides)
            conflictRef.current?.scrollIntoView({
                block: 'nearest',
                behavior: 'smooth',
            });
    }, [conflict, pendingOverrides]);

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

    function save(confirmOverride = false) {
        const e: Record<string, string> = {};
        const room = s.rooms.find((r) => r.id === draft.roomId);
        if (!draft.agenda.trim()) e.agenda = 'Agenda wajib diisi.';
        if (!draft.actorName.trim())
            e.actorName =
                mode === 'new'
                    ? 'Nama pencatat wajib diisi.'
                    : 'Nama pengubah wajib diisi.';
        if (!draft.actorDept)
            e.actorDept =
                mode === 'new'
                    ? 'Pilih divisi pencatat.'
                    : 'Pilih divisi pengubah.';
        if (
            mode === 'new' &&
            draft.actorEmail.trim() &&
            !EMAIL_RE.test(draft.actorEmail.trim())
        )
            e.actorEmail = 'Format email belum valid.';
        if (!room || !room.active)
            e.room = 'Ruangan ini tidak aktif. Pilih ruangan lain.';
        if (!draft.date) e.date = 'Tanggal wajib diisi.';
        else if (draft.date < now.date)
            e.date = 'Tanggal sudah lewat. Pilih hari ini atau setelahnya.';
        else if (maxDate && draft.date > maxDate)
            e.date = `Maksimal ${s.ops.maxAdvanceMonths} bulan sejak pekan ini (s.d. ${fmtMed(maxDate)}).`;
        else if (!isOperationalDay(s.ops, draft.date))
            e.date = `Hari ${DAY_NAMES[weekdayOf(draft.date)]} bukan hari operasional.`;
        if (duration <= 0) e.time = 'Jam selesai harus setelah jam mulai.';
        else if (draft.date === now.date && toMin(draft.end) <= now.min)
            e.time = 'Jam ini sudah lewat. Pilih jam lain.';
        if (mode === 'new' && draft.repeat) {
            if (!draft.until || draft.until < addDays(draft.date, 7))
                e.until =
                    'Pilih tanggal minimal satu minggu setelah tanggal awal.';
            else if (maxDate && draft.until > maxDate)
                e.until = `Batas pengulangan maksimal s.d. ${fmtMed(maxDate)}.`;
        }
        setErrors(e);
        if (Object.keys(e).length) {
            if (e.agenda) agendaRef.current?.focus();
            else if (e.actorName) actorNameRef.current?.focus();
            return;
        }

        const exclude = bookingId ? [bookingId] : [];
        const decisions = occurrences.map((d) =>
            s.decide(
                {
                    roomId: draft.roomId,
                    date: d,
                    start: draft.start,
                    end: draft.end,
                    categoryId: draft.categoryId,
                },
                exclude,
            ),
        );
        const blockedBy = decisions.flatMap((d) => d.blockedBy);
        if (blockedBy.length) {
            setPendingOverrides(null);
            const alts = suggestAlternatives(
                allowedLocation ? { ...s, rooms: activeRooms } : s,
                draft,
                occurrences,
                exclude,
                now,
            );
            setConflict({
                hits: blockedBy,
                ...alts,
            });
            return;
        }
        const overrides = decisions.flatMap((d) => d.overrides);
        if (overrides.length && !confirmOverride) {
            setConflict(null);
            setPendingOverrides(overrides);
            return;
        }

        const actor: Actor = {
            name: draft.actorName.trim(),
            dept: draft.actorDept,
        };
        const base = {
            roomId: draft.roomId,
            start: draft.start,
            end: draft.end,
            agenda: draft.agenda.trim(),
            note: draft.note.trim(),
            categoryId: draft.categoryId,
            ...(mode === 'new'
                ? { bookerEmail: draft.actorEmail.trim() || undefined }
                : {}),
        };
        const where = `${room!.name} · ${fmtDayMed(draft.date)} · ${fmtRange(draft.start, draft.end)}`;
        const notifDesc = overrides.length
            ? `Notifikasi perubahan dikirim ke ${formatRecipients(overrides)}.`
            : undefined;
        if (mode === 'new') {
            const ids = s.createBookings(
                occurrences.map((date) => ({ ...base, date })),
                actor,
            );
            if (!ids.length) return;
            s.toast(
                'ok',
                overrides.length
                    ? 'Jadwal disimpan (memindahkan jadwal lain)'
                    : 'Jadwal disimpan',
                notifDesc ??
                    (occurrences.length > 1
                        ? `${where} · ${occurrences.length} jadwal mingguan`
                        : where),
            );
            onSaved(ids);
        } else if (bookingId) {
            const ok = s.updateBooking(
                bookingId,
                { ...base, date: draft.date },
                actor,
            );
            if (!ok) return;
            s.toast('ok', 'Perubahan disimpan', notifDesc ?? where);
            onSaved([bookingId]);
        }
    }

    const id = (n: string) => `${uid}-${n}`;

    return (
        <PanelFrame
            title={mode === 'new' ? 'Jadwalkan ruang' : 'Ubah jadwal'}
            desc={
                mode === 'new'
                    ? 'Isi agenda, nama, dan divisi. Tidak perlu login.'
                    : 'Perubahan berlaku untuk tanggal ini saja dan dicatat di riwayat.'
            }
            onClose={onClose}
            footer={
                pendingOverrides ? (
                    <>
                        <Button
                            variant="primary"
                            className="flex-1"
                            onClick={() => save(true)}
                        >
                            Ya, pindahkan & simpan
                        </Button>
                        <Button onClick={() => setPendingOverrides(null)}>
                            Kembali
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            variant="primary"
                            className="flex-1"
                            onClick={() => save(false)}
                        >
                            {mode === 'new'
                                ? 'Simpan jadwal'
                                : 'Simpan perubahan'}
                        </Button>
                        <Button onClick={onClose}>Batal</Button>
                    </>
                )
            }
        >
            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    save(false);
                }}
            >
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

                <Field
                    label="Jenis rapat"
                    htmlFor={id('category')}
                    hint={
                        mayOverride
                            ? 'Dipakai sebagai acuan prioritas bila terjadi bentrok.'
                            : undefined
                    }
                >
                    <Select
                        id={id('category')}
                        value={draft.categoryId}
                        onChange={(e) =>
                            onChange({ categoryId: e.target.value })
                        }
                    >
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                    <Field
                        label={
                            mode === 'new' ? 'Nama pencatat' : 'Nama pengubah'
                        }
                        htmlFor={id('name')}
                        required
                        error={errors.actorName}
                    >
                        <Input
                            id={id('name')}
                            ref={actorNameRef}
                            value={draft.actorName}
                            invalid={!!errors.actorName}
                            maxLength={60}
                            placeholder="Ketik nama Anda"
                            onChange={(e) => {
                                onChange({ actorName: e.target.value });
                                if (errors.actorName && e.target.value.trim())
                                    setErrors(
                                        ({ actorName: _n, ...rest }) => rest,
                                    );
                            }}
                        />
                    </Field>
                    <Field
                        label="Divisi"
                        htmlFor={id('dept')}
                        required
                        error={errors.actorDept}
                    >
                        <Select
                            id={id('dept')}
                            value={draft.actorDept}
                            invalid={!!errors.actorDept}
                            onChange={(e) => {
                                onChange({ actorDept: e.target.value });
                                if (errors.actorDept && e.target.value)
                                    setErrors(
                                        ({ actorDept: _d, ...rest }) => rest,
                                    );
                            }}
                        >
                            <option value="">Pilih divisi</option>
                            {deptOptions.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </Select>
                    </Field>
                </div>

                {mode === 'new' && (
                    <Field
                        label="Email"
                        htmlFor={id('email')}
                        optional
                        error={errors.actorEmail}
                        hint="Untuk notifikasi bila jadwal diubah atau dipindahkan."
                    >
                        <Input
                            id={id('email')}
                            type="email"
                            value={draft.actorEmail}
                            invalid={!!errors.actorEmail}
                            maxLength={100}
                            placeholder="nama@fujiseat.co.id"
                            onChange={(e) => {
                                onChange({ actorEmail: e.target.value });
                                if (errors.actorEmail)
                                    setErrors(
                                        ({ actorEmail: _e, ...rest }) => rest,
                                    );
                            }}
                        />
                    </Field>
                )}

                {mode === 'edit' && booking && (
                    <p className="text-cap text-abu -mt-2">
                        Dicatat awal oleh {booking.bookerName} ({booking.dept}).
                    </p>
                )}

                <Field label="Ruangan" htmlFor={id('room')} error={errors.room}>
                    <Select
                        id={id('room')}
                        value={draft.roomId}
                        invalid={!!errors.room}
                        onChange={(e) => onChange({ roomId: e.target.value })}
                    >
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
                <Field
                    label="Tanggal"
                    htmlFor={id('date')}
                    error={errors.date}
                    hint={
                        draft.date
                            ? maxDate
                                ? `${fmtLong(draft.date)} · Maks. s.d. ${fmtMed(maxDate)}`
                                : fmtLong(draft.date)
                            : undefined
                    }
                >
                    <Input
                        id={id('date')}
                        type="date"
                        min={now.date}
                        max={maxDate ?? undefined}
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

                <Field label="Catatan" htmlFor={id('note')} optional>
                    <Textarea
                        id={id('note')}
                        rows={2}
                        value={draft.note}
                        maxLength={240}
                        placeholder="Contoh: jumlah peserta, tamu, perlu proyektor"
                        onChange={(e) => onChange({ note: e.target.value })}
                    />
                </Field>

                {mode === 'new' && (
                    <div className="border-garis border-t pt-2">
                        <button
                            type="button"
                            aria-expanded={draft.repeat}
                            onClick={() => {
                                const defUntil = addDays(draft.date, 28);
                                const clamped =
                                    maxDate && defUntil > maxDate
                                        ? maxDate
                                        : defUntil;
                                onChange({
                                    repeat: !draft.repeat,
                                    until:
                                        draft.until &&
                                        (!maxDate || draft.until <= maxDate)
                                            ? draft.until
                                            : clamped,
                                });
                            }}
                            className="text-cap text-abu hover:text-navy rounded-btn flex min-h-11 w-full items-center justify-between gap-2 px-1 font-semibold transition-colors"
                        >
                            <span className="flex items-center gap-2">
                                <Repeat size={15} aria-hidden />
                                {draft.repeat
                                    ? `Ulangi tiap ${DAY_NAMES[weekdayOf(draft.date)]}`
                                    : 'Ulangi tiap minggu (opsional)'}
                            </span>
                            <ChevronDown
                                size={16}
                                aria-hidden
                                className={
                                    draft.repeat
                                        ? 'rotate-180 transition-transform'
                                        : 'transition-transform'
                                }
                            />
                        </button>
                        {draft.repeat && (
                            <div className="mt-2 pb-1">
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
                                        max={maxDate ?? undefined}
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
                        {mode === 'new' ? 'Simpan jadwal' : 'Simpan perubahan'}.
                    </Message>
                )}

                {pendingOverrides && (
                    <div ref={conflictRef}>
                        <Message
                            tone="wait"
                            title="Jadwal ini akan memindahkan jadwal lain"
                        >
                            <ul className="mt-1 flex flex-col gap-1">
                                {pendingOverrides.slice(0, 4).map((h) => (
                                    <li key={h.id}>
                                        <span className="font-semibold">
                                            {h.agenda}
                                        </span>{' '}
                                        ({fmtRange(h.start, h.end)} ·{' '}
                                        {categoryName(
                                            s.ops.priority.categories,
                                            h.categoryId,
                                        )}
                                        )
                                    </li>
                                ))}
                            </ul>
                            <p className="mt-2">
                                Prioritas jenis rapat ini lebih tinggi. Jadwal
                                lama akan dipindahkan dari slot ini, dicatat di
                                riwayat, dan{' '}
                                <span className="font-semibold">
                                    notifikasi akan dikirim ke{' '}
                                    {formatRecipients(pendingOverrides)}
                                </span>
                                .
                            </p>
                        </Message>
                    </div>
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
                                        {h.agenda} ({fmtRange(h.start, h.end)} ·{' '}
                                        {categoryName(
                                            s.ops.priority.categories,
                                            h.categoryId,
                                        )}
                                        , {h.dept})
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
                                {mayOverride
                                    ? 'Prioritas jenis rapat belum lebih tinggi dari jadwal di atas. Pilih saran jam lain atau ubah jenis rapat bila sesuai.'
                                    : 'Isian Anda tetap tersimpan. Pilih saran di bawah atau ubah jamnya.'}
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
                <dd className="wrap-break-word">{children}</dd>
                {sub && <dd className="text-cap text-abu">{sub}</dd>}
            </div>
        </div>
    );
}

export function BookingDetail({
    bookingId,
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
    const [cancelName, setCancelName] = useState(s.me?.name ?? '');
    const [cancelDept, setCancelDept] = useState(s.me?.dept ?? '');
    const [reason, setReason] = useState('');
    const [cancelErrs, setCancelErrs] = useState<Record<string, string>>({});
    const cancelNameRef = useRef<HTMLInputElement>(null);
    const reasonRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        setConfirming(false);
        setScope('one');
        setCancelName(s.me?.name ?? '');
        setCancelDept(s.me?.dept ?? '');
        setReason('');
        setCancelErrs({});
    }, [bookingId, s.me?.name, s.me?.dept]);

    const b = s.bookings.find((x) => x.id === bookingId);
    if (!b)
        return (
            <PanelFrame title="Detail jadwal" onClose={onClose}>
                <EmptyState
                    icon={SearchX}
                    title="Jadwal tidak ditemukan"
                    desc="Jadwal ini mungkin sudah dihapus."
                />
            </PanelFrame>
        );

    const room = s.rooms.find((r) => r.id === b.roomId);
    const ended = isEnded(b, now);
    // Siapa saja boleh mengubah atau membatalkan jadwal yang belum selesai, dengan mencatat nama & divisi.
    const canManage = b.status === 'terjadwal' && !ended;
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

    const deptOptions = [
        ...new Set([...s.deptNames, ...(cancelDept ? [cancelDept] : [])]),
    ];

    function confirmCancel() {
        const e: Record<string, string> = {};
        if (!cancelName.trim()) e.name = 'Nama pembatal wajib diisi.';
        if (!cancelDept) e.dept = 'Pilih divisi pembatal.';
        if (!reason.trim()) e.reason = 'Alasan pembatalan wajib diisi.';
        setCancelErrs(e);
        if (Object.keys(e).length) {
            if (e.name) cancelNameRef.current?.focus();
            else if (e.reason) reasonRef.current?.focus();
            return;
        }
        const ids = scope === 'series' ? seriesRest.map((x) => x.id) : [b!.id];
        s.cancelBookings(
            ids,
            { name: cancelName.trim(), dept: cancelDept },
            reason,
        );
        setConfirming(false);
        setReason('');
        setCancelErrs({});
        s.toast(
            'ok',
            'Jadwal dibatalkan',
            ids.length > 1
                ? `${ids.length} jadwal dibatalkan. Slot kembali kosong.`
                : 'Slot kembali kosong dan tercatat di riwayat perubahan.',
        );
        onCancelled();
    }

    return (
        <PanelFrame
            title="Detail jadwal"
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
                                Ya, batalkan jadwal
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
                                Ubah jadwal
                            </Button>
                            <Button
                                icon={Ban}
                                className="flex-1"
                                onClick={() => setConfirming(true)}
                            >
                                Batalkan jadwal
                            </Button>
                        </>
                    )
                ) : undefined
            }
        >
            <div className="flex flex-col gap-5">
                <div>
                    <p className="text-panel font-semibold wrap-break-word">
                        {b.agenda}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {b.status === 'batal' ? (
                            b.overriddenBy ? (
                                <StatusLabel tone="wait">
                                    Dipindahkan
                                </StatusLabel>
                            ) : (
                                <StatusLabel tone="err">Batal</StatusLabel>
                            )
                        ) : ended ? (
                            <StatusLabel tone="neutral">Selesai</StatusLabel>
                        ) : (
                            <StatusLabel tone="ok">Terjadwal</StatusLabel>
                        )}
                    </div>
                </div>

                <dl className="flex flex-col gap-3">
                    <Row icon={Tag} label="Jenis rapat">
                        {categoryName(s.ops.priority.categories, b.categoryId)}
                    </Row>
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
                    <Row
                        icon={User}
                        label="Dicatat oleh"
                        sub={`Dicatat ${fmtStamp(b.createdAt)}`}
                    >
                        {b.bookerName}
                    </Row>
                    <Row icon={Users} label="Divisi">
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
                    <Message
                        tone={b.overriddenBy ? 'wait' : 'err'}
                        title={
                            b.overriddenBy
                                ? 'Jadwal dipindahkan'
                                : 'Jadwal dibatalkan'
                        }
                    >
                        {b.cancelledBy
                            ? `Oleh ${b.cancelledBy.name} (${b.cancelledBy.dept})`
                            : 'Dibatalkan'}
                        {b.cancelledAt ? ` · ${fmtStamp(b.cancelledAt)}` : ''}
                        {b.cancelReason && (
                            <p className="mt-1">Alasan: {b.cancelReason}</p>
                        )}
                    </Message>
                )}

                {confirming && (
                    <div
                        className="rounded-btn border-err/25 bg-err-bg text-err flex flex-col gap-3 border p-4"
                        role="alert"
                    >
                        <div>
                            <p className="font-semibold">
                                Batalkan jadwal ini?
                            </p>
                            <p className="text-cap">
                                Slot akan kembali kosong. Nama, divisi, dan
                                alasan pembatal dicatat di riwayat.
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
                        <div className="text-navy flex flex-col gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <Field
                                    label="Nama pembatal"
                                    htmlFor={`${uid}-cname`}
                                    required
                                    error={cancelErrs.name}
                                >
                                    <Input
                                        id={`${uid}-cname`}
                                        ref={cancelNameRef}
                                        value={cancelName}
                                        invalid={!!cancelErrs.name}
                                        maxLength={60}
                                        placeholder="Nama Anda"
                                        onChange={(e) => {
                                            setCancelName(e.target.value);
                                            if (
                                                cancelErrs.name &&
                                                e.target.value.trim()
                                            )
                                                setCancelErrs(
                                                    ({ name: _n, ...r }) => r,
                                                );
                                        }}
                                    />
                                </Field>
                                <Field
                                    label="Divisi"
                                    htmlFor={`${uid}-cdept`}
                                    required
                                    error={cancelErrs.dept}
                                >
                                    <Select
                                        id={`${uid}-cdept`}
                                        value={cancelDept}
                                        invalid={!!cancelErrs.dept}
                                        onChange={(e) => {
                                            setCancelDept(e.target.value);
                                            if (
                                                cancelErrs.dept &&
                                                e.target.value
                                            )
                                                setCancelErrs(
                                                    ({ dept: _d, ...r }) => r,
                                                );
                                        }}
                                    >
                                        <option value="">Pilih divisi</option>
                                        {deptOptions.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            </div>
                            <Field
                                label="Alasan pembatalan"
                                htmlFor={`${uid}-reason`}
                                required
                                error={cancelErrs.reason}
                            >
                                <Textarea
                                    id={`${uid}-reason`}
                                    ref={reasonRef}
                                    rows={2}
                                    value={reason}
                                    invalid={!!cancelErrs.reason}
                                    placeholder="Contoh: rapat diundur / pindah ruangan"
                                    onChange={(e) => {
                                        setReason(e.target.value);
                                        if (
                                            cancelErrs.reason &&
                                            e.target.value.trim()
                                        )
                                            setCancelErrs(
                                                ({ reason: _r, ...rest }) =>
                                                    rest,
                                            );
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
                                const changes = h.prev
                                    ? describeChange(h.prev, h.snap, s.roomName)
                                    : [];
                                const actionText =
                                    h.action === 'dibuat'
                                        ? 'Dibuat'
                                        : h.action === 'diubah'
                                          ? 'Diubah'
                                          : h.action === 'ditimpa'
                                            ? 'Dipindahkan'
                                            : 'Dibatalkan';
                                return (
                                    <li key={h.id} className="text-cap">
                                        <p>
                                            <span className="font-semibold">
                                                {actionText}
                                            </span>{' '}
                                            oleh {h.actor.name} ({h.actor.dept})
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
                        <Info size={14} aria-hidden /> Jadwal sudah selesai
                        sehingga tidak dapat diubah.
                    </p>
                )}
            </div>
        </PanelFrame>
    );
}
