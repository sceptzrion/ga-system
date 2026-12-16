import { useState } from 'react';
import {
    Ban,
    Building2,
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
    th,
} from '../components/ui';
import { useIsDesktop } from '../lib/hooks';
import { useStore, type Department } from '../lib/store';

interface DeptForm {
    id?: string;
    name: string;
}

export default function DivisiPage() {
    const s = useStore();
    const isDesktop = useIsDesktop();
    const [q, setQ] = useState('');
    const [fs, setFs] = useState<'all' | 'aktif' | 'nonaktif'>('all');
    const [form, setForm] = useState<DeptForm | null>(null);
    const [error, setError] = useState('');
    const [confirm, setConfirm] = useState<{
        kind: 'deactivate' | 'delete';
        id: string;
    } | null>(null);

    const query = q.trim().toLowerCase();
    const list = s.departments
        .filter(
            (d) =>
                (fs === 'all' || (fs === 'aktif' ? d.active : !d.active)) &&
                (!query || d.name.toLowerCase().includes(query)),
        )
        .sort((a, b) => a.name.localeCompare(b.name));

    const bookingCount = (name: string) =>
        s.bookings.filter((b) => b.dept === name).length;
    const userCount = (name: string) =>
        s.users.filter((u) => u.dept === name).length;

    const openForm = (d?: Department) => {
        setError('');
        setForm(d ? { id: d.id, name: d.name } : { name: '' });
    };

    function save() {
        if (!form) return;
        const name = form.name.trim().replace(/\s+/g, ' ');
        if (!name) {
            setError('Nama divisi wajib diisi.');
            return;
        }
        const dup = s.departments.some(
            (d) =>
                d.id !== form.id &&
                d.name.trim().toLowerCase() === name.toLowerCase(),
        );
        if (dup) {
            setError('Divisi dengan nama ini sudah ada.');
            return;
        }
        s.saveDepartment(name, form.id);
        s.toast(
            'ok',
            form.id ? 'Nama divisi diperbarui' : 'Divisi ditambahkan',
            name,
        );
        setForm(null);
    }

    const menu = (d: Department) => (
        <RowMenu
            label={`Aksi lain untuk ${d.name}`}
            items={[
                d.active
                    ? {
                          label: 'Nonaktifkan',
                          icon: Ban,
                          onClick: () =>
                              setConfirm({ kind: 'deactivate', id: d.id }),
                      }
                    : {
                          label: 'Aktifkan kembali',
                          icon: Power,
                          onClick: () => {
                              s.setDepartmentActive(d.id, true);
                              s.toast(
                                  'ok',
                                  'Divisi diaktifkan kembali',
                                  d.name,
                              );
                          },
                      },
                {
                    label: 'Hapus',
                    icon: Trash2,
                    onClick: () => setConfirm({ kind: 'delete', id: d.id }),
                },
            ]}
        />
    );

    const statusLabel = (d: Department) =>
        d.active ? (
            <StatusLabel tone="ok">Aktif</StatusLabel>
        ) : (
            <StatusLabel tone="neutral">Nonaktif</StatusLabel>
        );

    const formPanel = form && (
        <PanelFrame
            title={form.id ? 'Ubah divisi' : 'Tambah divisi'}
            desc="Divisi aktif tampil sebagai pilihan pada form penjadwalan ruang."
            onClose={() => setForm(null)}
            footer={
                <>
                    <Button variant="primary" className="flex-1" onClick={save}>
                        {form.id ? 'Simpan perubahan' : 'Simpan divisi'}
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
                    label="Nama divisi / bagian"
                    htmlFor="df-name"
                    required
                    error={error}
                    hint={
                        form.id
                            ? 'Mengubah nama akan memperbarui nama divisi pada jadwal dan akun terkait.'
                            : 'Contoh: HRGA, PPIC, PUD, Produksi'
                    }
                >
                    <Input
                        id="df-name"
                        autoFocus={isDesktop}
                        value={form.name}
                        invalid={!!error}
                        maxLength={40}
                        placeholder="Nama divisi"
                        onChange={(e) => {
                            setForm({ ...form, name: e.target.value });
                            if (error) setError('');
                        }}
                    />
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
        ? s.departments.find((d) => d.id === confirm.id)
        : undefined;
    const targetUsed = target
        ? bookingCount(target.name) + userCount(target.name)
        : 0;

    return (
        <div>
            <PageHeader
                title="Divisi"
                desc="Daftar divisi atau bagian yang tampil sebagai pilihan saat menjadwalkan ruang rapat agar laporan tetap rapi."
                actions={
                    <Button
                        variant="primary"
                        icon={Plus}
                        onClick={() => openForm()}
                    >
                        Tambah divisi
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
                        aria-label="Cari divisi"
                        placeholder="Cari nama divisi"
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
                {s.departments.length === 0 ? (
                    <EmptyState
                        icon={Building2}
                        title="Belum ada divisi"
                        desc="Tambahkan daftar divisi perusahaan agar karyawan bisa memilihnya saat menjadwalkan ruang rapat."
                        action={
                            <Button
                                variant="primary"
                                icon={Plus}
                                onClick={() => openForm()}
                            >
                                Tambah divisi
                            </Button>
                        }
                    />
                ) : list.length === 0 ? (
                    <EmptyState
                        icon={SearchX}
                        title="Divisi tidak ditemukan"
                        desc="Coba kata kunci lain atau ubah filter status."
                    />
                ) : isDesktop ? (
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-garis border-b">
                                <th className={th}>Divisi</th>
                                <th className={th}>Jadwal</th>
                                <th className={th}>Akun</th>
                                <th className={th}>Status</th>
                                <th className={cx(th, 'text-right')}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-garis divide-y">
                            {list.map((d) => (
                                <tr
                                    key={d.id}
                                    className={cx(!d.active && 'text-abu')}
                                >
                                    <td className={cx(td, 'font-semibold')}>
                                        {d.name}
                                    </td>
                                    <td className={cx(td, 'tabular-nums')}>
                                        {bookingCount(d.name)}
                                    </td>
                                    <td className={cx(td, 'tabular-nums')}>
                                        {userCount(d.name)}
                                    </td>
                                    <td className={td}>{statusLabel(d)}</td>
                                    <td
                                        className={cx(
                                            td,
                                            'py-1 text-right whitespace-nowrap',
                                        )}
                                    >
                                        <Button
                                            variant="ghost"
                                            icon={Pencil}
                                            onClick={() => openForm(d)}
                                            className="px-3"
                                        >
                                            Ubah
                                        </Button>
                                        {menu(d)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <ul className="divide-garis divide-y">
                        {list.map((d) => (
                            <li
                                key={d.id}
                                className="flex items-center gap-3 px-4 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold">{d.name}</p>
                                    <p className="text-cap text-abu tabular-nums">
                                        {bookingCount(d.name)} jadwal ·{' '}
                                        {userCount(d.name)} akun
                                    </p>
                                    <div className="mt-1">{statusLabel(d)}</div>
                                </div>
                                <Button
                                    iconOnly
                                    variant="ghost"
                                    icon={Pencil}
                                    aria-label={`Ubah ${d.name}`}
                                    onClick={() => openForm(d)}
                                />
                                {menu(d)}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {formPanel &&
                (isDesktop ? (
                    <Drawer label="Form divisi" onClose={() => setForm(null)}>
                        {formPanel}
                    </Drawer>
                ) : (
                    <Sheet label="Form divisi" onClose={() => setForm(null)}>
                        {formPanel}
                    </Sheet>
                ))}

            {confirm?.kind === 'deactivate' && target && (
                <Dialog
                    title={`Nonaktifkan divisi ${target.name}?`}
                    onClose={() => setConfirm(null)}
                    footer={
                        <>
                            <Button onClick={() => setConfirm(null)}>
                                Batal
                            </Button>
                            <Button
                                variant="primary"
                                onClick={() => {
                                    s.setDepartmentActive(target.id, false);
                                    s.toast(
                                        'ok',
                                        'Divisi dinonaktifkan',
                                        `${target.name} tidak tampil di pilihan penjadwalan baru.`,
                                    );
                                    setConfirm(null);
                                }}
                            >
                                Nonaktifkan
                            </Button>
                        </>
                    }
                >
                    <p>
                        Divisi tidak akan muncul lagi pada pilihan form
                        penjadwalan baru. Data jadwal dan laporan lama tetap
                        tersimpan.
                    </p>
                </Dialog>
            )}

            {confirm?.kind === 'delete' && target && (
                <Dialog
                    title={`Hapus divisi ${target.name}?`}
                    onClose={() => setConfirm(null)}
                    footer={
                        targetUsed > 0 ? (
                            <Button
                                variant="primary"
                                onClick={() => setConfirm(null)}
                            >
                                Mengerti
                            </Button>
                        ) : (
                            <>
                                <Button onClick={() => setConfirm(null)}>
                                    Batal
                                </Button>
                                <Button
                                    variant="primary"
                                    onClick={() => {
                                        s.deleteDepartment(target.id);
                                        s.toast(
                                            'ok',
                                            'Divisi dihapus',
                                            target.name,
                                        );
                                        setConfirm(null);
                                    }}
                                >
                                    Hapus divisi
                                </Button>
                            </>
                        )
                    }
                >
                    {targetUsed > 0 ? (
                        <Message
                            tone="wait"
                            title="Divisi masih dipakai di riwayat atau akun"
                        >
                            Divisi ini terhubung ke {bookingCount(target.name)}{' '}
                            jadwal dan {userCount(target.name)} akun.
                            Nonaktifkan saja bila tidak ingin dipakai untuk
                            penjadwalan baru.
                        </Message>
                    ) : (
                        <p>
                            Divisi ini belum pernah dipakai dan akan dihapus
                            dari daftar master.
                        </p>
                    )}
                </Dialog>
            )}
        </div>
    );
}
