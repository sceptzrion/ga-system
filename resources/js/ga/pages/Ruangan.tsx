import { useState } from 'react';
import {
    Ban,
    DoorOpen,
    Pencil,
    Plus,
    Power,
    Search,
    SearchX,
    Trash2,
} from 'lucide-react';
import { Dialog, Drawer, PanelFrame, Sheet } from '../components/Panels';
import {
    Button,
    Card,
    Checkbox,
    cx,
    EmptyState,
    Field,
    Input,
    Message,
    muted,
    PageHeader,
    RowMenu,
    Segmented,
    StatusLabel,
    td,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { FACILITIES, isEnded, useStore, type Room } from '../lib/store';
import { fmtDayShort, fmtRange } from '../lib/time';

interface RoomForm {
    id?: string;
    name: string;
    location: string;
    plant: string;
    capacity: string;
    facilities: string[];
}

const emptyForm: RoomForm = {
    name: '',
    location: '',
    plant: '',
    capacity: '',
    facilities: [],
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

    const query = q.trim().toLowerCase();
    const list = s.rooms.filter(
        (r) =>
            (fs === 'all' || (fs === 'aktif' ? r.active : !r.active)) &&
            (!query ||
                [r.name, r.location, r.plant].some((v) =>
                    v.toLowerCase().includes(query),
                )),
    );
    const usage = (id: string) =>
        s.bookings.filter((b) => b.roomId === id).length;
    const upcoming = (id: string) =>
        s.bookings
            .filter(
                (b) =>
                    b.roomId === id &&
                    b.status === 'terjadwal' &&
                    !isEnded(b, now),
            )
            .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

    const openForm = (r?: Room) => {
        setErrors({});
        setForm(
            r
                ? {
                      id: r.id,
                      name: r.name,
                      location: r.location,
                      plant: r.plant,
                      capacity: r.capacity ? String(r.capacity) : '',
                      facilities: r.facilities,
                  }
                : emptyForm,
        );
    };

    function save() {
        if (!form) return;
        const e: Record<string, string> = {};
        const name = form.name.trim().replace(/\s+/g, ' ');
        if (!name) e.name = 'Nama ruangan wajib diisi.';
        else if (
            s.rooms.some(
                (r) =>
                    r.id !== form.id &&
                    r.name.trim().toLowerCase() === name.toLowerCase(),
            )
        )
            e.name = `Nama "${name}" sudah dipakai ruangan lain. Gunakan nama yang berbeda.`;
        if (!form.location.trim()) e.location = 'Lokasi wajib diisi.';
        let capacity: number | null = null;
        if (form.capacity.trim()) {
            const n = Number(form.capacity);
            if (!Number.isInteger(n) || n < 1 || n > 500)
                e.capacity = 'Isi dengan angka bulat 1 sampai 500.';
            else capacity = n;
        }
        setErrors(e);
        if (Object.keys(e).length) return;
        s.saveRoom({
            id: form.id,
            name,
            location: form.location.trim(),
            plant: form.plant.trim(),
            capacity,
            facilities: form.facilities,
        });
        s.toast(
            'ok',
            form.id ? 'Perubahan ruangan disimpan' : 'Ruangan ditambahkan',
            `${name} langsung terlihat di tab jadwal ruang rapat.`,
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
                          onClick: () =>
                              setConfirm({ kind: 'deactivate', id: r.id }),
                      }
                    : {
                          label: 'Aktifkan kembali',
                          icon: Power,
                          onClick: () => {
                              s.setRoomActive(r.id, true);
                              s.toast(
                                  'ok',
                                  'Ruangan diaktifkan kembali',
                                  `${r.name} bisa dipesan lagi.`,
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
    const facilities = (r: Room) => muted(r.facilities.join(', '));

    const formPanel = form && (
        <PanelFrame
            title={form.id ? 'Ubah ruangan' : 'Tambah ruangan'}
            desc="Nama dan lokasi wajib diisi."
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
                        placeholder="Contoh: Meeting Lantai 2"
                        onChange={(e) =>
                            setForm({ ...form, name: e.target.value })
                        }
                    />
                </Field>
                <Field
                    label="Lokasi"
                    htmlFor="rf-loc"
                    required
                    error={errors.location}
                >
                    <Input
                        id="rf-loc"
                        value={form.location}
                        invalid={!!errors.location}
                        placeholder="Contoh: Office depan"
                        onChange={(e) =>
                            setForm({ ...form, location: e.target.value })
                        }
                    />
                </Field>
                <Field label="Plant" htmlFor="rf-plant" optional>
                    <Input
                        id="rf-plant"
                        value={form.plant}
                        placeholder="Contoh: Plant KIIC"
                        onChange={(e) =>
                            setForm({ ...form, plant: e.target.value })
                        }
                    />
                </Field>
                <Field
                    label="Kapasitas"
                    htmlFor="rf-cap"
                    optional
                    error={errors.capacity}
                    hint="Jumlah orang"
                >
                    <Input
                        id="rf-cap"
                        inputMode="numeric"
                        value={form.capacity}
                        invalid={!!errors.capacity}
                        placeholder="Contoh: 12"
                        onChange={(e) =>
                            setForm({
                                ...form,
                                capacity: e.target.value.replace(/[^\d]/g, ''),
                            })
                        }
                    />
                </Field>
                <fieldset>
                    <legend className="text-cap mb-1 font-semibold">
                        Fasilitas{' '}
                        <span className="text-abu font-normal">· opsional</span>
                    </legend>
                    <div className="grid grid-cols-2 gap-x-3">
                        {FACILITIES.map((f) => (
                            <Checkbox
                                key={f}
                                label={f}
                                checked={form.facilities.includes(f)}
                                onChange={(v) =>
                                    setForm({
                                        ...form,
                                        facilities: v
                                            ? FACILITIES.filter(
                                                  (x) =>
                                                      x === f ||
                                                      form.facilities.includes(
                                                          x,
                                                      ),
                                              )
                                            : form.facilities.filter(
                                                  (x) => x !== f,
                                              ),
                                    })
                                }
                            />
                        ))}
                    </div>
                </fieldset>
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
        s.setRoomActive(target.id, false);
        s.toast(
            'ok',
            'Ruangan dinonaktifkan',
            `${target.name} tidak bisa dipesan lagi. Riwayatnya tetap tersimpan.`,
        );
        setConfirm(null);
    }

    return (
        <div>
            <PageHeader
                title="Ruangan"
                desc="Data master ruang rapat. Perubahan langsung terlihat di halaman jadwal."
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
                        placeholder="Cari nama, lokasi, atau plant"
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
                            desc="Tambahkan ruangan agar karyawan bisa memesan."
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
                                <th className={th}>Plant</th>
                                <th className={th}>Kapasitas</th>
                                <th className={th}>Fasilitas</th>
                                <th className={th}>Status</th>
                                <th className={cx(th, 'text-right')}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-garis divide-y">
                            {list.map((r) => (
                                <tr
                                    key={r.id}
                                    className={cx(!r.active && 'text-abu')}
                                >
                                    <td className={cx(td, 'font-semibold')}>
                                        {r.name}
                                    </td>
                                    <td className={td}>{r.location}</td>
                                    <td className={td}>{muted(r.plant)}</td>
                                    <td className={td}>
                                        {muted(
                                            r.capacity
                                                ? `${r.capacity} orang`
                                                : '',
                                        )}
                                    </td>
                                    <td className={td}>{facilities(r)}</td>
                                    <td className={td}>{statusLabel(r)}</td>
                                    <td
                                        className={cx(
                                            td,
                                            'py-1 text-right whitespace-nowrap',
                                        )}
                                    >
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
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <ul className="divide-garis divide-y">
                        {list.map((r) => (
                            <li key={r.id} className="px-4 py-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-semibold">
                                            {r.name}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {r.location} ·{' '}
                                            {r.plant || 'Plant belum diisi'}
                                        </p>
                                    </div>
                                    {statusLabel(r)}
                                </div>
                                <p className="text-cap mt-1">
                                    <span className="text-abu">Kapasitas:</span>{' '}
                                    {muted(
                                        r.capacity ? `${r.capacity} orang` : '',
                                    )}{' '}
                                    ·{' '}
                                    <span className="text-abu">Fasilitas:</span>{' '}
                                    {facilities(r)}
                                </p>
                                <div className="mt-2 flex items-center justify-end gap-1">
                                    <Button
                                        icon={Pencil}
                                        onClick={() => openForm(r)}
                                    >
                                        Ubah
                                    </Button>
                                    {menu(r)}
                                </div>
                            </li>
                        ))}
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
                    wide={targetUp.length > 0}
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
                        Ruangan tidak bisa dipesan lagi dan tidak tampil di tab
                        jadwal. Riwayat pemesanannya tetap tersimpan.
                    </p>
                    {targetUp.length > 0 ? (
                        <div className="mt-4">
                            <Message
                                tone="wait"
                                title={`Masih ada ${targetUp.length} jadwal mendatang`}
                            >
                                Jadwal berikut tidak dibatalkan otomatis. Ubah
                                atau batalkan lewat Ruang Rapat &gt; Kelola
                                Pemesanan bila perlu.
                            </Message>
                            <ul className="divide-garis rounded-btn border-garis mt-3 max-h-[240px] divide-y overflow-y-auto border">
                                {targetUp.map((b) => (
                                    <li
                                        key={b.id}
                                        className="flex items-start justify-between gap-3 px-3 py-2"
                                    >
                                        <span className="min-w-0">
                                            <span className="block font-semibold break-words">
                                                {b.agenda}
                                            </span>
                                            <span className="text-cap text-abu block">
                                                {s.userOf(b.userId)?.name ??
                                                    '-'}{' '}
                                                · {b.dept}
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
                                        onClick={() =>
                                            setConfirm({
                                                kind: 'deactivate',
                                                id: target.id,
                                            })
                                        }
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
                            Tercatat {targetUsage} pemesanan. Agar riwayat tetap
                            utuh, ruangan yang sudah dipakai tidak bisa dihapus.
                            {target.active
                                ? ' Nonaktifkan saja supaya tidak bisa dipesan lagi.'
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
                                            `${target.name} sudah dihapus dari data master.`,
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
                            permanen. Tindakan ini tidak dapat dibatalkan.
                        </p>
                    </Dialog>
                ))}
        </div>
    );
}
