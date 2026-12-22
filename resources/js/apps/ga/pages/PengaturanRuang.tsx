import { useState } from 'react';
import {
    ArrowDown,
    ArrowRight,
    ArrowUp,
    Check,
    Pencil,
    Plus,
    RotateCcw,
    Trash2,
    X,
} from 'lucide-react';
import {
    Button,
    Card,
    CardHeader,
    cx,
    Field,
    Input,
    Message,
    PageHeader,
    Segmented,
    Select,
    StatusLabel,
    Switch,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import {
    sortByRankDesc,
    type MeetingCategory,
    type OverrideMode,
} from '../lib/priority';
import {
    ALL_DAYS,
    DEFAULT_OPS,
    isEnded,
    maxAdvanceDate,
    spanOf,
    uid,
    useStore,
    type MeetingRoomAccess,
    type Slot,
} from '../lib/store';
import {
    DAY_NAMES,
    fmtDuration,
    fmtLong,
    fmtRange,
    fromMin,
    toMin,
    weekdayOf,
} from '../lib/time';

type Tab = 'aturan' | 'jam' | 'akses';

const ACCESS_MODES: {
    value: MeetingRoomAccess;
    title: string;
    desc: string;
}[] = [
    {
        value: 'public',
        title: 'Tanpa login (semua ruang)',
        desc: 'Siapa saja di jaringan internal dapat melihat dan menjadwalkan seluruh ruang rapat dari menu utama maupun QR ruangan.',
    },
    {
        value: 'qr-only',
        title: 'Tanpa login khusus via QR ruangan',
        desc: 'Pengakses tanpa login hanya dapat membuka jadwal lewat kode QR di depan ruangan (terbatas pada ruangan di lokasi yang sama). Login diperlukan untuk mengakses semua ruang lintas lokasi.',
    },
    {
        value: 'login-required',
        title: 'Harus login (semua akses)',
        desc: 'Seluruh akses Ruang Rapat, termasuk melalui kode QR ruangan, mewajibkan login dengan akun User atau Admin.',
    },
];

const MONTH_OPTIONS = [1, 2, 3, 4, 6, 12];

const OVERRIDE_MODES: { value: OverrideMode; title: string; desc: string }[] = [
    {
        value: 'auto',
        title: 'Otomatis sesuai prioritas jenis rapat',
        desc: 'Jadwal dengan jenis rapat berprioritas lebih tinggi otomatis memindahkan jadwal di bawahnya dan mengirim notifikasi ke pencatat awal.',
    },
    {
        value: 'ga-only',
        title: 'Hanya Admin yang boleh memindahkan',
        desc: 'Pengguna umum tidak dapat memindahkan jadwal lain; hanya Admin yang dapat memindahkan sesuai urutan prioritas.',
    },
    {
        value: 'none',
        title: 'Tolak semua bentrok',
        desc: 'Slot yang sudah terisi tidak dapat dipindahkan oleh siapa pun.',
    },
];

function withSequentialRanks(
    orderedDesc: MeetingCategory[],
): MeetingCategory[] {
    const n = orderedDesc.length;
    return orderedDesc.map((c, i) => ({ ...c, rank: n - i }));
}

const sameOps = (
    a: { days: number[]; slots: Slot[] },
    b: { days: number[]; slots: Slot[] },
) =>
    JSON.stringify([[...a.days].sort(), a.slots]) ===
    JSON.stringify([[...b.days].sort(), b.slots]);

export default function PengaturanRuangPage() {
    const isDesktop = useIsDesktop();
    const [tab, setTab] = useState<Tab>('aturan');

    return (
        <div>
            <PageHeader
                title="Pengaturan Rapat"
                desc="Aturan khusus penjadwalan ruang rapat: jenis rapat & prioritas, batas waktu, jam operasional, dan mode akses."
            />

            <div className="mb-5">
                <Segmented
                    label="Bagian pengaturan rapat"
                    value={tab}
                    onChange={setTab}
                    className={cx(!isDesktop && 'w-full')}
                    options={[
                        { value: 'aturan', label: 'Prioritas & Batas' },
                        { value: 'jam', label: 'Jam Operasional' },
                        { value: 'akses', label: 'Akses' },
                    ]}
                />
            </div>

            {tab === 'aturan' ? (
                <AturanTab />
            ) : tab === 'jam' ? (
                <JamOperasionalTab />
            ) : (
                <AksesTab />
            )}
        </div>
    );
}

// ---------- Tab 3: Mode Akses Ruang Rapat ----------

function AksesTab() {
    const s = useStore();
    const mode = s.ops.meetingRoomAccess;

    function changeAccess(next: MeetingRoomAccess) {
        if (next === mode) return;
        s.setOps({ ...s.ops, meetingRoomAccess: next });
        const picked = ACCESS_MODES.find((m) => m.value === next);
        s.toast(
            'ok',
            'Mode akses Ruang Rapat diperbarui',
            picked?.title ?? next,
        );
    }

    return (
        <div className="flex max-w-2xl flex-col gap-5">
            <Card>
                <CardHeader
                    title="Akses Ruang Rapat"
                    desc="Mengatur mekanisme akses tanpa login, QR per ruangan, atau wajib login."
                />
                <div className="p-5">
                    <fieldset>
                        <legend className="sr-only">
                            Mode akses Ruang Rapat
                        </legend>
                        <div className="flex flex-col gap-2">
                            {ACCESS_MODES.map((m) => {
                                const active = mode === m.value;
                                return (
                                    <label
                                        key={m.value}
                                        className={cx(
                                            'flex min-h-11 cursor-pointer items-start gap-3 rounded-btn border p-3 transition-colors',
                                            active
                                                ? 'border-navy bg-latar'
                                                : 'border-garis hover:bg-latar/60',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="meeting-room-access"
                                            checked={active}
                                            onChange={() =>
                                                changeAccess(m.value)
                                            }
                                            className="accent-navy mt-0.5 size-5 shrink-0"
                                        />
                                        <span className="min-w-0">
                                            <span className="text-body block font-semibold">
                                                {m.title}
                                            </span>
                                            <span className="text-cap text-abu block">
                                                {m.desc}
                                            </span>
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>
                    <div className="border-garis mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                        <p className="text-cap text-abu">
                            Kode QR tiap ruangan dapat dilihat, diunduh, atau
                            diperbarui di Data Ruangan.
                        </p>
                        <Button
                            variant="ghost"
                            onClick={() => s.navigate('/meeting-rooms/rooms')}
                            className="h-9 px-3"
                        >
                            Kelola QR ruangan{' '}
                            <ArrowRight size={15} aria-hidden />
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}

// ---------- Tab 1: Batas waktu & Jenis rapat / Prioritas ----------

function AturanTab() {
    const s = useStore();
    const now = useNow();
    const { maxAdvanceEnabled, maxAdvanceMonths, priority } = s.ops;
    const cutoff = maxAdvanceDate(s.ops, now.date);

    const ordered = sortByRankDesc(priority.categories);
    const [newName, setNewName] = useState('');
    const [newErr, setNewErr] = useState('');
    const [editId, setEditId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');

    function toggleLimit(enabled: boolean) {
        const next = { ...s.ops, maxAdvanceEnabled: enabled };
        s.setOps(next);
        const nextCutoff = maxAdvanceDate(next, now.date);
        s.toast(
            'ok',
            enabled
                ? 'Batas penjadwalan diaktifkan'
                : 'Batas penjadwalan dinonaktifkan',
            enabled && nextCutoff
                ? `Maks. ${next.maxAdvanceMonths} bulan sejak pekan ini (s.d. ${fmtLong(nextCutoff)}).`
                : 'Penjadwalan ruang rapat tidak dibatasi waktunya.',
        );
    }

    function changeMonths(months: number) {
        const next = { ...s.ops, maxAdvanceMonths: months };
        s.setOps(next);
        const nextCutoff = maxAdvanceDate(next, now.date);
        s.toast(
            'ok',
            'Batas penjadwalan diperbarui',
            nextCutoff
                ? `Maks. ${months} bulan sejak pekan ini (s.d. ${fmtLong(nextCutoff)}).`
                : undefined,
        );
    }

    function setOverrideMode(mode: OverrideMode) {
        s.setOps({ ...s.ops, priority: { ...priority, mode } });
        const label =
            OVERRIDE_MODES.find((m) => m.value === mode)?.title ?? mode;
        s.toast('ok', 'Aturan bentrok diperbarui', label);
    }

    function saveCategories(nextDesc: MeetingCategory[], toastMsg?: string) {
        s.setOps({
            ...s.ops,
            priority: {
                ...priority,
                categories: withSequentialRanks(nextDesc),
            },
        });
        if (toastMsg) s.toast('ok', toastMsg);
    }

    function moveCategory(idx: number, delta: -1 | 1) {
        const target = idx + delta;
        if (target < 0 || target >= ordered.length) return;
        const copy = [...ordered];
        [copy[idx], copy[target]] = [copy[target], copy[idx]];
        saveCategories(copy, 'Urutan prioritas diperbarui');
    }

    function addCategory() {
        const clean = newName.trim().replace(/\s+/g, ' ');
        if (!clean) {
            setNewErr('Nama jenis rapat wajib diisi.');
            return;
        }
        if (
            ordered.some(
                (c) => c.name.trim().toLowerCase() === clean.toLowerCase(),
            )
        ) {
            setNewErr('Jenis rapat dengan nama ini sudah ada.');
            return;
        }
        setNewErr('');
        setNewName('');
        saveCategories(
            [...ordered, { id: uid('cat-'), name: clean, rank: 0 }],
            `Jenis rapat "${clean}" ditambahkan`,
        );
    }

    function saveEdit(id: string) {
        const clean = editName.trim().replace(/\s+/g, ' ');
        if (!clean) return;
        if (
            ordered.some(
                (c) =>
                    c.id !== id &&
                    c.name.trim().toLowerCase() === clean.toLowerCase(),
            )
        ) {
            s.toast('err', 'Nama jenis rapat sudah dipakai');
            return;
        }
        saveCategories(
            ordered.map((c) => (c.id === id ? { ...c, name: clean } : c)),
            'Nama jenis rapat diperbarui',
        );
        setEditId(null);
    }

    function removeCategory(c: MeetingCategory) {
        const used = s.bookings.filter((b) => b.categoryId === c.id).length;
        if (ordered.length <= 1) {
            s.toast('err', 'Minimal harus ada 1 jenis rapat');
            return;
        }
        if (used > 0) {
            s.toast(
                'err',
                'Jenis rapat masih dipakai',
                `Tercatat ${used} jadwal memakai jenis ini. Ubah namanya saja bila ingin diganti.`,
            );
            return;
        }
        saveCategories(
            ordered.filter((x) => x.id !== c.id),
            `Jenis rapat "${c.name}" dihapus`,
        );
    }

    return (
        <div className="flex max-w-2xl flex-col gap-5">
            <Card>
                <CardHeader
                    title="Jenis rapat & urutan prioritas"
                    desc="Mengatur penanganan bentrok dan tingkat prioritas antar jenis rapat."
                />
                <div className="flex flex-col gap-5 p-5">
                    <fieldset>
                        <legend className="text-cap text-navy mb-2 font-semibold">
                            Penanganan jadwal bentrok
                        </legend>
                        <div className="flex flex-col gap-2">
                            {OVERRIDE_MODES.map((m) => {
                                const active = priority.mode === m.value;
                                return (
                                    <label
                                        key={m.value}
                                        className={cx(
                                            'flex min-h-11 cursor-pointer items-start gap-3 rounded-btn border p-3 transition-colors',
                                            active
                                                ? 'border-navy bg-latar'
                                                : 'border-garis hover:bg-latar/60',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="override-mode"
                                            checked={active}
                                            onChange={() =>
                                                setOverrideMode(m.value)
                                            }
                                            className="accent-navy mt-0.5 size-5 shrink-0"
                                        />
                                        <span className="min-w-0">
                                            <span className="text-body block font-semibold">
                                                {m.title}
                                            </span>
                                            <span className="text-cap text-abu block">
                                                {m.desc}
                                            </span>
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>

                    <div className="border-garis border-t pt-5">
                        <p className="text-cap text-navy mb-1 font-semibold">
                            Urutan prioritas jenis rapat
                        </p>
                        <p className="text-cap text-abu mb-3">
                            Posisi paling atas memiliki prioritas tertinggi.
                            Gunakan panah untuk mengubah urutan.
                        </p>

                        <ul className="divide-garis rounded-btn border-garis divide-y border">
                            {ordered.map((c, idx) => {
                                const used = s.bookings.filter(
                                    (b) => b.categoryId === c.id,
                                ).length;
                                const isEditing = editId === c.id;
                                return (
                                    <li
                                        key={c.id}
                                        className="flex flex-wrap items-center gap-2 px-3 py-2.5"
                                    >
                                        <span className="bg-latar text-cap text-navy rounded-block flex size-7 shrink-0 items-center justify-center font-bold tabular-nums">
                                            {idx + 1}
                                        </span>

                                        {isEditing ? (
                                            <form
                                                className="flex min-w-0 flex-1 items-center gap-2"
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    saveEdit(c.id);
                                                }}
                                            >
                                                <Input
                                                    autoFocus
                                                    value={editName}
                                                    maxLength={60}
                                                    onChange={(e) =>
                                                        setEditName(
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9"
                                                />
                                                <Button
                                                    iconOnly
                                                    variant="primary"
                                                    icon={Check}
                                                    aria-label="Simpan nama"
                                                    type="submit"
                                                    className="h-9 w-9"
                                                />
                                                <Button
                                                    iconOnly
                                                    variant="ghost"
                                                    icon={X}
                                                    aria-label="Batal ubah"
                                                    onClick={() =>
                                                        setEditId(null)
                                                    }
                                                    className="h-9 w-9"
                                                />
                                            </form>
                                        ) : (
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-semibold">
                                                        {c.name}
                                                    </span>
                                                    {idx === 0 && (
                                                        <StatusLabel tone="wait">
                                                            Tertinggi
                                                        </StatusLabel>
                                                    )}
                                                    {idx ===
                                                        ordered.length - 1 &&
                                                        ordered.length > 1 && (
                                                            <StatusLabel tone="neutral">
                                                                Dasar
                                                            </StatusLabel>
                                                        )}
                                                </div>
                                                <p className="text-cap text-abu tabular-nums">
                                                    {used} jadwal tercatat
                                                </p>
                                            </div>
                                        )}

                                        {!isEditing && (
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    iconOnly
                                                    variant="ghost"
                                                    icon={ArrowUp}
                                                    disabled={idx === 0}
                                                    aria-label={`Naikkan prioritas ${c.name}`}
                                                    onClick={() =>
                                                        moveCategory(idx, -1)
                                                    }
                                                    className="h-9 w-9"
                                                />
                                                <Button
                                                    iconOnly
                                                    variant="ghost"
                                                    icon={ArrowDown}
                                                    disabled={
                                                        idx ===
                                                        ordered.length - 1
                                                    }
                                                    aria-label={`Turunkan prioritas ${c.name}`}
                                                    onClick={() =>
                                                        moveCategory(idx, 1)
                                                    }
                                                    className="h-9 w-9"
                                                />
                                                <Button
                                                    iconOnly
                                                    variant="ghost"
                                                    icon={Pencil}
                                                    aria-label={`Ubah ${c.name}`}
                                                    onClick={() => {
                                                        setEditId(c.id);
                                                        setEditName(c.name);
                                                    }}
                                                    className="h-9 w-9"
                                                />
                                                <Button
                                                    iconOnly
                                                    variant="ghost"
                                                    icon={Trash2}
                                                    aria-label={`Hapus ${c.name}`}
                                                    onClick={() =>
                                                        removeCategory(c)
                                                    }
                                                    className="h-9 w-9"
                                                />
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>

                        <form
                            className="mt-3 flex items-start gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                addCategory();
                            }}
                        >
                            <div className="min-w-0 flex-1">
                                <Field
                                    label="Tambah jenis rapat baru"
                                    htmlFor="new-category"
                                    error={newErr}
                                >
                                    <Input
                                        id="new-category"
                                        value={newName}
                                        invalid={!!newErr}
                                        maxLength={60}
                                        placeholder="Contoh: Audit customer / Training wajib"
                                        onChange={(e) => {
                                            setNewName(e.target.value);
                                            if (newErr) setNewErr('');
                                        }}
                                    />
                                </Field>
                            </div>
                            <Button type="submit" icon={Plus} className="mt-6">
                                Tambah
                            </Button>
                        </form>
                    </div>
                </div>
            </Card>

            <Card>
                <CardHeader
                    title="Batas waktu penjadwalan"
                    desc="Mengatur seberapa jauh ke depan jadwal ruang rapat dapat dibuat."
                />
                <div className="flex flex-col gap-5 p-5">
                    <Switch
                        checked={maxAdvanceEnabled}
                        onChange={toggleLimit}
                        label="Batasi penjadwalan ke depan"
                        desc="Jika aktif, slot yang melewati batas bulan dari pekan ini tidak dapat dijadwalkan."
                    />

                    {maxAdvanceEnabled ? (
                        <>
                            <Field
                                label="Maksimal ke depan sejak pekan ini"
                                htmlFor="set-max-months"
                                className="max-w-xs"
                            >
                                <Select
                                    id="set-max-months"
                                    value={String(maxAdvanceMonths)}
                                    onChange={(e) =>
                                        changeMonths(Number(e.target.value))
                                    }
                                >
                                    {MONTH_OPTIONS.map((m) => (
                                        <option key={m} value={m}>
                                            {m} bulan sejak pekan ini
                                        </option>
                                    ))}
                                </Select>
                            </Field>

                            {cutoff && (
                                <Message
                                    tone="neutral"
                                    title="Batas aktif saat ini"
                                >
                                    Ruang rapat dapat dijadwalkan hingga{' '}
                                    <span className="font-semibold">
                                        {fmtLong(cutoff)}
                                    </span>{' '}
                                    ({maxAdvanceMonths} bulan sejak pekan ini).
                                    Slot setelah tanggal tersebut terkunci di
                                    tabel jadwal dan form.
                                </Message>
                            )}
                        </>
                    ) : (
                        <Message tone="wait" title="Batasan sedang nonaktif">
                            Pengguna dapat menjadwalkan ruang rapat untuk
                            tanggal mendatang tanpa batas bulan.
                        </Message>
                    )}
                </div>
            </Card>
        </div>
    );
}

// ---------- Tab 2: Jam Operasional (Senin–Minggu + Slot Jam) ----------

function JamOperasionalTab() {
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
        const sortedDays = ALL_DAYS.filter((d) => days.includes(d));
        s.setOps({ ...s.ops, days: sortedDays, slots });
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
        <div className="max-w-220">
            <Card className="mb-4">
                <CardHeader
                    title="Hari aktif"
                    desc="Hanya hari aktif yang tampil di tabel jadwal dan bisa dijadwalkan."
                />
                <div className="px-5 py-4">
                    <div
                        className={cx(
                            'grid gap-2',
                            isDesktop ? 'grid-cols-7' : 'grid-cols-3',
                        )}
                    >
                        {ALL_DAYS.map((d) => {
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
                                        'h-11 rounded-btn text-body font-semibold transition-colors',
                                        on
                                            ? 'bg-navy text-white'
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
                    title={`${hidden.length} jadwal mendatang tidak akan tampil di tabel`}
                >
                    Jadwal tersebut berada di luar hari atau slot baru. Datanya
                    tetap tercatat dan bisa dikelola di Kelola Jadwal.
                </Message>
            )}

            <div
                className={cx('flex flex-wrap gap-2', !isDesktop && 'flex-col')}
            >
                <Button variant="primary" onClick={save} disabled={!dirty}>
                    Simpan jam operasional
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
