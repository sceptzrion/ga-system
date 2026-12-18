import { useMemo, useState } from 'react';
import {
    Ban,
    DoorOpen,
    Pencil,
    Plus,
    Power,
    QrCode,
    Search,
    SearchX,
    Trash2,
} from 'lucide-react';
import { Dialog, Drawer, PanelFrame, Sheet } from '../components/Panels';
import { RoomQrModal } from '../components/RoomQrModal';
import {
    Button,
    Card,
    cx,
    EmptyState,
    Field,
    Input,
    Message,
    PageHeader,
    RowMenu,
    Segmented,
    StatusLabel,
    td,
    Textarea,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { isEnded, useStore, type Room } from '../lib/store';
import { fmtDayShort, fmtRange } from '../lib/time';

interface RoomForm {
    id?: string;
    name: string;
    location: string;
}

const emptyForm: RoomForm = {
    name: '',
    location: '',
};

export default function RuanganPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const [q, setQ] = useState('');
    const [fs, setFs] = useState<'all' | 'aktif' | 'nonaktif'>('all');
    const [form, setForm] = useState<RoomForm | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [confirm, setConfirm] = useState<{
        kind: 'deactivate' | 'delete';
        id: string;
    } | null>(null);
    const [deactReason, setDeactReason] = useState('');
    const [deactErr, setDeactErr] = useState('');
    const [qrRoomId, setQrRoomId] = useState<string | null>(null);

    const existingLocations = useMemo(
        () => [
            ...new Set(s.rooms.map((r) => r.location.trim()).filter(Boolean)),
        ],
        [s.rooms],
    );

    const query = q.trim().toLowerCase();
    const list = s.rooms
        .filter(
            (r) =>
                (fs === 'all' || (fs === 'aktif' ? r.active : !r.active)) &&
                (!query ||
                    r.name.toLowerCase().includes(query) ||
                    r.location.toLowerCase().includes(query)),
        )
        .sort(
            (a, b) =>
                a.location.localeCompare(b.location) ||
                a.name.localeCompare(b.name),
        );

    const upcoming = (id: string) =>
        s.bookings
            .filter(
                (b) =>
                    b.roomId === id &&
                    b.status === 'terjadwal' &&
                    !isEnded(b, now),
            )
            .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const usage = (id: string) =>
        s.bookings.filter((b) => b.roomId === id).length;

    const openForm = (r?: Room) => {
        setErrors({});
        setForm(
            r
                ? { id: r.id, name: r.name, location: r.location }
                : { ...emptyForm },
        );
    };

    function save() {
        if (!form) return;
        const e: Record<string, string> = {};
        const name = form.name.trim().replace(/\s+/g, ' ');
        const location = form.location.trim().replace(/\s+/g, ' ');
        if (!name) e.name = 'Nama ruangan wajib diisi.';
        else if (
            s.rooms.some(
                (r) =>
                    r.id !== form.id &&
                    r.name.trim().toLowerCase() === name.toLowerCase(),
            )
        )
            e.name = 'Nama ruangan ini sudah ada.';
        if (!location) e.location = 'Lokasi wajib diisi.';
        setErrors(e);
        if (Object.keys(e).length) return;
        s.saveRoom({ id: form.id, name, location });
        s.toast(
            'ok',
            form.id ? 'Data ruangan diperbarui' : 'Ruangan ditambahkan',
            `${name} · ${location}`,
        );
        setForm(null);
    }

    const statusLabel = (r: Room) =>
        r.active ? (
            <StatusLabel tone="ok">Aktif</StatusLabel>
        ) : (
            <StatusLabel tone="neutral">Nonaktif</StatusLabel>
        );
    const menu = (r: Room) => (
        <RowMenu
            label={`Aksi lain untuk ${r.name}`}
            items={[
                r.active
                    ? {
                          label: 'Nonaktifkan',
                          icon: Ban,
                          onClick: () => {
                              setDeactReason('');
                              setDeactErr('');
                              setConfirm({ kind: 'deactivate', id: r.id });
                          },
                      }
                    : {
                          label: 'Aktifkan kembali',
                          icon: Power,
                          onClick: () => {
                              s.setRoomActive(r.id, true);
                              s.toast(
                                  'ok',
                                  'Ruangan diaktifkan kembali',
                                  `${r.name} bisa dijadwalkan lagi.`,
                              );
                          },
                      },
                {
                    label: 'Hapus',
                    icon: Trash2,
                    onClick: () => setConfirm({ kind: 'delete', id: r.id }),
                },
            ]}
        />
    );

    const formPanel = form && (
        <PanelFrame
            title={form.id ? 'Ubah ruangan' : 'Tambah ruangan'}
            desc="Lokasi dipakai untuk mengelompokkan ruangan pada halaman jadwal dan dashboard."
            onClose={() => setForm(null)}
            footer={
                <>
                    <Button variant="primary" className="flex-1" onClick={save}>
                        {form.id ? 'Simpan perubahan' : 'Simpan ruangan'}
                    </Button>
                    <Button onClick={() => setForm(null)}>Batal</Button>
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
                <Field
                    label="Nama ruangan"
                    htmlFor="rf-name"
                    required
                    error={errors.name}
                >
                    <Input
                        id="rf-name"
                        autoFocus={isDesktop}
                        value={form.name}
                        invalid={!!errors.name}
                        placeholder="Contoh: Meeting Besar"
                        onChange={(e) => {
                            setForm({ ...form, name: e.target.value });
                            if (errors.name)
                                setErrors(({ name: _n, ...rest }) => rest);
                        }}
                    />
                </Field>
                <Field
                    label="Lokasi / area"
                    htmlFor="rf-loc"
                    required
                    error={errors.location}
                    hint="Ruangan dengan lokasi sama akan dikelompokkan bersama."
                >
                    <Input
                        id="rf-loc"
                        value={form.location}
                        invalid={!!errors.location}
                        placeholder="Contoh: Office 1, Office 2, Quality"
                        onChange={(e) => {
                            setForm({ ...form, location: e.target.value });
                            if (errors.location)
                                setErrors(({ location: _l, ...rest }) => rest);
                        }}
                    />
                    {existingLocations.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {existingLocations.map((loc) => {
                                const picked =
                                    form.location.trim().toLowerCase() ===
                                    loc.toLowerCase();
                                return (
                                    <button
                                        key={loc}
                                        type="button"
                                        onClick={() => {
                                            setForm({ ...form, location: loc });
                                            if (errors.location)
                                                setErrors(
                                                    ({ location: _l, ...r }) =>
                                                        r,
                                                );
                                        }}
                                        className={cx(
                                            'rounded-block border px-2.5 py-1 text-cap font-semibold transition-colors',
                                            picked
                                                ? 'border-navy bg-navy text-white'
                                                : 'border-garis bg-white text-abu hover:border-abu/60 hover:text-navy',
                                        )}
                                    >
                                        {loc}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </Field>
                <button
                    type="submit"
                    className="hidden"
                    tabIndex={-1}
                    aria-hidden
                />
            </form>
        </PanelFrame>
    );

    const target = confirm
        ? s.rooms.find((r) => r.id === confirm.id)
        : undefined;
    const targetUp = target ? upcoming(target.id) : [];
    const targetUsage = target ? usage(target.id) : 0;

    function deactivate() {
        if (!target) return;
        const clean = deactReason.trim().replace(/\s+/g, ' ');
        if (!clean) {
            setDeactErr('Isi alasan penonaktifan ruangan.');
            return;
        }
        s.setRoomActive(target.id, false, clean);
        s.toast(
            'ok',
            'Ruangan dinonaktifkan',
            `${target.name} · Alasan: ${clean}`,
        );
        setDeactReason('');
        setDeactErr('');
        setConfirm(null);
    }

    return (
        <div>
            <PageHeader
                title="Data Ruangan"
                desc="Daftar ruang rapat dan pengelompokan lokasinya. Perubahan langsung tampil di halaman jadwal."
                actions={
                    <Button
                        variant="primary"
                        icon={Plus}
                        onClick={() => openForm()}
                    >
                        Tambah ruangan
                    </Button>
                }
            />
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="relative min-w-0 flex-1 sm:max-w-sm">
                    <Search
                        size={18}
                        className="text-abu pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                        aria-hidden
                    />
                    <Input
                        aria-label="Cari ruangan"
                        placeholder="Cari nama atau lokasi"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        className="pl-10"
                    />
                </div>
                <Segmented
                    label="Filter status"
                    value={fs}
                    onChange={setFs}
                    className={cx(!isDesktop && 'w-full')}
                    options={[
                        { value: 'all', label: 'Semua' },
                        { value: 'aktif', label: 'Aktif' },
                        { value: 'nonaktif', label: 'Nonaktif' },
                    ]}
                />
            </div>

            <Card>
                {list.length === 0 ? (
                    s.rooms.length === 0 ? (
                        <EmptyState
                            icon={DoorOpen}
                            title="Belum ada ruangan"
                            desc="Tambahkan ruangan agar bisa dijadwalkan."
                            action={
                                <Button
                                    variant="primary"
                                    icon={Plus}
                                    onClick={() => openForm()}
                                >
                                    Tambah ruangan
                                </Button>
                            }
                        />
                    ) : (
                        <EmptyState
                            icon={SearchX}
                            title="Ruangan tidak ditemukan"
                            desc="Coba kata kunci lain atau ubah filter status."
                        />
                    )
                ) : isDesktop ? (
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-garis border-b">
                                <th className={th}>Nama ruangan</th>
                                <th className={th}>Lokasi</th>
                                <th className={th}>Jadwal mendatang</th>
                                <th className={th}>Status</th>
                                <th className={cx(th, 'text-right')}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-garis divide-y">
                            {list.map((r) => {
                                const upCount = upcoming(r.id).length;
                                return (
                                    <tr
                                        key={r.id}
                                        className={cx(!r.active && 'text-abu')}
                                    >
                                        <td className={cx(td, 'font-semibold')}>
                                            {r.name}
                                            {!r.active && r.inactiveReason && (
                                                <span className="text-cap text-abu block font-normal">
                                                    Alasan: {r.inactiveReason}
                                                </span>
                                            )}
                                        </td>
                                        <td className={td}>{r.location}</td>
                                        <td
                                            className={cx(
                                                td,
                                                'tabular-nums',
                                                upCount === 0 && 'text-abu',
                                            )}
                                        >
                                            {upCount > 0
                                                ? `${upCount} jadwal`
                                                : 'Tidak ada'}
                                        </td>
                                        <td className={td}>{statusLabel(r)}</td>
                                        <td
                                            className={cx(
                                                td,
                                                'py-1 text-right whitespace-nowrap',
                                            )}
                                        >
                                            <Button
                                                variant="ghost"
                                                icon={QrCode}
                                                onClick={() =>
                                                    setQrRoomId(r.id)
                                                }
                                                className="px-3"
                                            >
                                                QR
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                icon={Pencil}
                                                onClick={() => openForm(r)}
                                                className="px-3"
                                            >
                                                Ubah
                                            </Button>
                                            {menu(r)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                ) : (
                    <ul className="divide-garis divide-y">
                        {list.map((r) => {
                            const upCount = upcoming(r.id).length;
                            return (
                                <li
                                    key={r.id}
                                    className="flex items-center gap-3 px-4 py-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold">
                                            {r.name}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {r.location}
                                            {upCount > 0 &&
                                                ` · ${upCount} jadwal mendatang`}
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                            {statusLabel(r)}
                                            {!r.active && r.inactiveReason && (
                                                <span className="text-cap text-abu">
                                                    {r.inactiveReason}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Button
                                        iconOnly
                                        variant="ghost"
                                        icon={QrCode}
                                        aria-label={`Kode QR ${r.name}`}
                                        onClick={() => setQrRoomId(r.id)}
                                    />
                                    <Button
                                        iconOnly
                                        variant="ghost"
                                        icon={Pencil}
                                        aria-label={`Ubah ${r.name}`}
                                        onClick={() => openForm(r)}
                                    />
                                    {menu(r)}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Card>

            {formPanel &&
                (isDesktop ? (
                    <Drawer label="Form ruangan" onClose={() => setForm(null)}>
                        {formPanel}
                    </Drawer>
                ) : (
                    <Sheet label="Form ruangan" onClose={() => setForm(null)}>
                        {formPanel}
                    </Sheet>
                ))}

            {confirm?.kind === 'deactivate' && target && (
                <Dialog
                    title={`Nonaktifkan ${target.name}?`}
                    onClose={() => setConfirm(null)}
                    footer={
                        <>
                            <Button onClick={() => setConfirm(null)}>
                                Batal
                            </Button>
                            <Button variant="primary" onClick={deactivate}>
                                Nonaktifkan ruangan
                            </Button>
                        </>
                    }
                >
                    <p>
                        Ruangan tetap tampil di daftar jadwal dengan keterangan
                        tidak dapat digunakan beserta alasannya, dan tidak dapat
                        dijadwalkan sampai diaktifkan kembali.
                    </p>
                    <div className="mt-4">
                        <Field
                            label="Alasan penonaktifan"
                            htmlFor="deact-reason"
                            required
                            error={deactErr}
                            hint="Akan ditampilkan ke pengguna yang memilih ruangan ini di halaman jadwal."
                        >
                            <Textarea
                                id="deact-reason"
                                value={deactReason}
                                invalid={!!deactErr}
                                maxLength={200}
                                placeholder="Contoh: Renovasi ruangan, perbaikan AC, atau disterilkan untuk kunjungan tamu"
                                onChange={(e) => {
                                    setDeactReason(e.target.value);
                                    if (deactErr) setDeactErr('');
                                }}
                            />
                        </Field>
                    </div>
                    {targetUp.length > 0 ? (
                        <div className="mt-4">
                            <Message
                                tone="wait"
                                title={`Masih ada ${targetUp.length} jadwal mendatang`}
                            >
                                Jadwal berikut tidak dibatalkan otomatis. Ubah
                                atau batalkan lewat Ruang Rapat &gt; Kelola
                                Jadwal bila perlu.
                            </Message>
                            <ul className="divide-garis rounded-btn border-garis mt-3 max-h-60 divide-y overflow-y-auto border">
                                {targetUp.map((b) => (
                                    <li
                                        key={b.id}
                                        className="flex items-start justify-between gap-3 px-3 py-2"
                                    >
                                        <span className="min-w-0">
                                            <span className="block font-semibold wrap-break-word">
                                                {b.agenda}
                                            </span>
                                            <span className="text-cap text-abu block">
                                                {b.bookerName} · {b.dept}
                                            </span>
                                        </span>
                                        <span className="text-cap shrink-0 text-right">
                                            <span className="block">
                                                {fmtDayShort(b.date)}
                                            </span>
                                            <span className="text-abu block tabular-nums">
                                                {fmtRange(b.start, b.end)}
                                            </span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p className="text-cap text-abu mt-3">
                            Tidak ada jadwal mendatang di ruangan ini.
                        </p>
                    )}
                </Dialog>
            )}

            {confirm?.kind === 'delete' &&
                target &&
                (targetUsage > 0 ? (
                    <Dialog
                        title="Ruangan tidak dapat dihapus"
                        onClose={() => setConfirm(null)}
                        footer={
                            <>
                                <Button onClick={() => setConfirm(null)}>
                                    Tutup
                                </Button>
                                {target.active && (
                                    <Button
                                        variant="primary"
                                        onClick={() => {
                                            setDeactReason('');
                                            setDeactErr('');
                                            setConfirm({
                                                kind: 'deactivate',
                                                id: target.id,
                                            });
                                        }}
                                    >
                                        Nonaktifkan saja
                                    </Button>
                                )}
                            </>
                        }
                    >
                        <Message
                            tone="err"
                            title={`${target.name} sudah pernah dipakai`}
                        >
                            Tercatat {targetUsage} jadwal. Agar riwayat tetap
                            utuh, ruangan yang sudah dipakai tidak bisa dihapus.
                            {target.active
                                ? ' Nonaktifkan saja supaya tidak bisa dijadwalkan lagi.'
                                : ' Ruangan ini sudah nonaktif.'}
                        </Message>
                    </Dialog>
                ) : (
                    <Dialog
                        title={`Hapus ${target.name}?`}
                        onClose={() => setConfirm(null)}
                        footer={
                            <>
                                <Button onClick={() => setConfirm(null)}>
                                    Batal
                                </Button>
                                <Button
                                    variant="primary"
                                    onClick={() => {
                                        s.deleteRoom(target.id);
                                        s.toast(
                                            'ok',
                                            'Ruangan dihapus',
                                            target.name,
                                        );
                                        setConfirm(null);
                                    }}
                                >
                                    Hapus ruangan
                                </Button>
                            </>
                        }
                    >
                        <p>
                            Ruangan ini belum pernah dipakai dan akan dihapus
                            dari daftar ruangan.
                        </p>
                    </Dialog>
                ))}
            {qrRoomId &&
                (() => {
                    const qrRoom = s.rooms.find((r) => r.id === qrRoomId);
                    return qrRoom ? (
                        <RoomQrModal
                            room={qrRoom}
                            onClose={() => setQrRoomId(null)}
                        />
                    ) : null;
                })()}
        </div>
    );
}
