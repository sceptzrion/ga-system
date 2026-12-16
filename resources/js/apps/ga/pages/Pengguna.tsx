import { useState } from 'react';
import { Ban, Pencil, Plus, Power, Search, SearchX } from 'lucide-react';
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
    Select,
    StatusLabel,
    td,
    th,
} from '../components/ui';
import { useIsDesktop, useNow } from '../lib/hooks';
import { isEnded, useStore, type AccountRole, type User } from '../lib/store';

interface UserForm {
    id?: string;
    name: string;
    employeeId: string;
    email: string;
    dept: string;
    role: AccountRole;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const roleLabel = (r: AccountRole) => (r === 'ga' ? 'GA (admin)' : 'Karyawan');

export default function PenggunaPage() {
    const s = useStore();
    const now = useNow();
    const isDesktop = useIsDesktop();
    const [q, setQ] = useState('');
    const [fs, setFs] = useState<'all' | 'aktif' | 'nonaktif'>('all');
    const [form, setForm] = useState<UserForm | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [confirmId, setConfirmId] = useState<string | null>(null);

    const query = q.trim().toLowerCase();
    const list = s.users
        .filter(
            (u) =>
                (fs === 'all' || (fs === 'aktif' ? u.active : !u.active)) &&
                (!query ||
                    u.name.toLowerCase().includes(query) ||
                    u.employeeId.toLowerCase().includes(query) ||
                    u.email.toLowerCase().includes(query) ||
                    u.dept.toLowerCase().includes(query)),
        )
        .sort((a, b) => a.name.localeCompare(b.name));

    const openForm = (u?: User) => {
        setErrors({});
        setForm(
            u
                ? {
                      id: u.id,
                      name: u.name,
                      employeeId: u.employeeId,
                      email: u.email,
                      dept: u.dept,
                      role: u.role,
                  }
                : {
                      name: '',
                      employeeId: '',
                      email: '',
                      dept: '',
                      role: 'karyawan',
                  },
        );
    };

    function save() {
        if (!form) return;
        const e: Record<string, string> = {};
        const name = form.name.trim().replace(/\s+/g, ' ');
        const employeeId = form.employeeId.trim().toUpperCase();
        const email = form.email.trim().toLowerCase();
        if (!name) e.name = 'Nama wajib diisi.';
        if (!employeeId) e.employeeId = 'NPK / ID karyawan wajib diisi.';
        else if (
            s.users.some(
                (u) =>
                    u.id !== form.id &&
                    u.employeeId.toLowerCase() === employeeId.toLowerCase(),
            )
        )
            e.employeeId = 'NPK ini sudah dipakai pengguna lain.';
        if (!email) e.email = 'Email wajib diisi.';
        else if (!EMAIL_RE.test(email)) e.email = 'Format email belum valid.';
        else if (
            s.users.some(
                (u) => u.id !== form.id && u.email.toLowerCase() === email,
            )
        )
            e.email = 'Email ini sudah dipakai pengguna lain.';
        if (!form.dept) e.dept = 'Pilih divisi.';
        setErrors(e);
        if (Object.keys(e).length) return;
        s.saveUser({
            id: form.id,
            name,
            employeeId,
            email,
            dept: form.dept,
            role: form.role,
        });
        s.toast(
            'ok',
            form.id ? 'Data pengguna disimpan' : 'Pengguna ditambahkan',
            `${name} · ${form.dept} · ${roleLabel(form.role)}`,
        );
        setForm(null);
    }

    const askDeactivate = (u: User) => {
        if (u.id === s.me?.id) {
            s.toast(
                'err',
                'Tidak dapat menonaktifkan akun sendiri',
                'Minta GA lain untuk menonaktifkan akun ini.',
            );
            return;
        }
        setConfirmId(u.id);
    };
    const menu = (u: User) => (
        <RowMenu
            label={`Aksi lain untuk ${u.name}`}
            items={[
                u.active
                    ? {
                          label: 'Nonaktifkan',
                          icon: Ban,
                          onClick: () => askDeactivate(u),
                      }
                    : {
                          label: 'Aktifkan kembali',
                          icon: Power,
                          onClick: () => {
                              s.setUserActive(u.id, true);
                              s.toast(
                                  'ok',
                                  'Pengguna diaktifkan kembali',
                                  u.name,
                              );
                          },
                      },
            ]}
        />
    );
    const statusLabel = (u: User) =>
        u.active ? (
            <StatusLabel tone="ok">Aktif</StatusLabel>
        ) : (
            <StatusLabel tone="neutral">Nonaktif</StatusLabel>
        );

    const isSelf = !!form?.id && form.id === s.me?.id;
    const formPanel = form && (
        <PanelFrame
            title={form.id ? 'Ubah pengguna' : 'Tambah pengguna'}
            onClose={() => setForm(null)}
            footer={
                <>
                    <Button variant="primary" className="flex-1" onClick={save}>
                        {form.id ? 'Simpan perubahan' : 'Simpan pengguna'}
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
                    label="Nama"
                    htmlFor="uf-name"
                    required
                    error={errors.name}
                >
                    <Input
                        id="uf-name"
                        autoFocus={isDesktop}
                        value={form.name}
                        invalid={!!errors.name}
                        placeholder="Nama lengkap"
                        onChange={(e) =>
                            setForm({ ...form, name: e.target.value })
                        }
                    />
                </Field>
                <Field
                    label="NPK / ID karyawan"
                    htmlFor="uf-empid"
                    required
                    error={errors.employeeId}
                >
                    <Input
                        id="uf-empid"
                        value={form.employeeId}
                        invalid={!!errors.employeeId}
                        placeholder="Contoh: FSI-1042"
                        onChange={(e) =>
                            setForm({ ...form, employeeId: e.target.value })
                        }
                    />
                </Field>
                <Field
                    label="Email"
                    htmlFor="uf-email"
                    required
                    error={errors.email}
                >
                    <Input
                        id="uf-email"
                        type="email"
                        value={form.email}
                        invalid={!!errors.email}
                        placeholder="nama@fujiseat.co.id"
                        onChange={(e) =>
                            setForm({ ...form, email: e.target.value })
                        }
                    />
                </Field>
                <Field
                    label="Divisi"
                    htmlFor="uf-dept"
                    required
                    error={errors.dept}
                >
                    <Select
                        id="uf-dept"
                        value={form.dept}
                        invalid={!!errors.dept}
                        onChange={(e) =>
                            setForm({ ...form, dept: e.target.value })
                        }
                    >
                        <option value="">Pilih divisi</option>
                        {[
                            ...new Set([
                                ...s.deptNames,
                                ...(form.dept ? [form.dept] : []),
                            ]),
                        ].map((d) => (
                            <option key={d} value={d}>
                                {d}
                            </option>
                        ))}
                    </Select>
                </Field>
                <fieldset>
                    <legend className="text-cap mb-1 font-semibold">
                        Peran
                    </legend>
                    <div className="flex flex-col">
                        {(
                            [
                                [
                                    'karyawan',
                                    'Karyawan',
                                    'Akses Ruang Rapat dan pengajuan Pemakaian Mobil.',
                                ],
                                [
                                    'ga',
                                    'GA (admin)',
                                    'Akses seluruh modul operasional, Data Master, laporan, dan pengaturan.',
                                ],
                            ] as const
                        ).map(([v, label, desc]) => (
                            <label
                                key={v}
                                className={cx(
                                    'flex min-h-11 items-start gap-3 py-2',
                                    isSelf
                                        ? 'cursor-not-allowed opacity-60'
                                        : 'cursor-pointer',
                                )}
                            >
                                <input
                                    type="radio"
                                    name="uf-role"
                                    disabled={isSelf}
                                    checked={form.role === v}
                                    onChange={() =>
                                        setForm({ ...form, role: v })
                                    }
                                    className="accent-navy mt-0.5 size-5"
                                />
                                <span>
                                    <span className="block font-semibold">
                                        {label}
                                    </span>
                                    <span className="text-cap text-abu block">
                                        {desc}
                                    </span>
                                </span>
                            </label>
                        ))}
                    </div>
                    {isSelf && (
                        <p className="text-cap text-abu">
                            Peran akun sendiri tidak dapat diubah.
                        </p>
                    )}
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

    const target = confirmId
        ? s.users.find((u) => u.id === confirmId)
        : undefined;
    const targetUp = target
        ? s.bookings.filter(
              (b) =>
                  b.bookerName.trim().toLowerCase() ===
                      target.name.trim().toLowerCase() &&
                  b.status === 'terjadwal' &&
                  !isEnded(b, now),
          )
        : [];

    return (
        <div>
            <PageHeader
                title="Pengguna"
                desc="Akun login untuk Pemakaian Mobil (Karyawan) dan pengelolaan sistem oleh admin GA."
                actions={
                    <Button
                        variant="primary"
                        icon={Plus}
                        onClick={() => openForm()}
                    >
                        Tambah pengguna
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
                        aria-label="Cari pengguna"
                        placeholder="Cari nama, NPK, email, atau divisi"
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
                    <EmptyState
                        icon={SearchX}
                        title="Pengguna tidak ditemukan"
                        desc="Coba kata kunci lain atau ubah filter status."
                    />
                ) : isDesktop ? (
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-garis border-b">
                                <th className={th}>Nama</th>
                                <th className={th}>NPK</th>
                                <th className={th}>Divisi</th>
                                <th className={th}>Peran</th>
                                <th className={th}>Status</th>
                                <th className={cx(th, 'text-right')}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-garis divide-y">
                            {list.map((u) => (
                                <tr
                                    key={u.id}
                                    className={cx(!u.active && 'text-abu')}
                                >
                                    <td className={cx(td, 'font-semibold')}>
                                        {u.name}
                                        {u.id === s.me?.id && (
                                            <span className="text-abu font-normal">
                                                {' '}
                                                (Anda)
                                            </span>
                                        )}
                                        <span className="text-cap text-abu block font-normal">
                                            {u.email}
                                        </span>
                                    </td>
                                    <td
                                        className={cx(
                                            td,
                                            'whitespace-nowrap tabular-nums',
                                        )}
                                    >
                                        {u.employeeId}
                                    </td>
                                    <td className={td}>{u.dept}</td>
                                    <td className={td}>{roleLabel(u.role)}</td>
                                    <td className={td}>{statusLabel(u)}</td>
                                    <td
                                        className={cx(
                                            td,
                                            'py-1 text-right whitespace-nowrap',
                                        )}
                                    >
                                        <Button
                                            variant="ghost"
                                            icon={Pencil}
                                            onClick={() => openForm(u)}
                                            className="px-3"
                                        >
                                            Ubah
                                        </Button>
                                        {menu(u)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <ul className="divide-garis divide-y">
                        {list.map((u) => (
                            <li
                                key={u.id}
                                className="flex items-center gap-3 px-4 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold">
                                        {u.name}
                                        {u.id === s.me?.id && (
                                            <span className="text-abu font-normal">
                                                {' '}
                                                (Anda)
                                            </span>
                                        )}
                                    </p>
                                    <p className="text-cap text-abu">
                                        {u.employeeId} · {u.dept} ·{' '}
                                        {roleLabel(u.role)}
                                    </p>
                                    <p className="text-cap text-abu truncate">
                                        {u.email}
                                    </p>
                                    <div className="mt-1">{statusLabel(u)}</div>
                                </div>
                                <Button
                                    iconOnly
                                    variant="ghost"
                                    icon={Pencil}
                                    aria-label={`Ubah ${u.name}`}
                                    onClick={() => openForm(u)}
                                />
                                {menu(u)}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {formPanel &&
                (isDesktop ? (
                    <Drawer label="Form pengguna" onClose={() => setForm(null)}>
                        {formPanel}
                    </Drawer>
                ) : (
                    <Sheet label="Form pengguna" onClose={() => setForm(null)}>
                        {formPanel}
                    </Sheet>
                ))}

            {target && (
                <Dialog
                    title={`Nonaktifkan ${target.name}?`}
                    onClose={() => setConfirmId(null)}
                    footer={
                        <>
                            <Button onClick={() => setConfirmId(null)}>
                                Batal
                            </Button>
                            <Button
                                variant="primary"
                                onClick={() => {
                                    s.setUserActive(target.id, false);
                                    s.toast(
                                        'ok',
                                        'Pengguna dinonaktifkan',
                                        `${target.name} tidak dapat masuk lagi.`,
                                    );
                                    setConfirmId(null);
                                }}
                            >
                                Nonaktifkan pengguna
                            </Button>
                        </>
                    }
                >
                    <p>
                        Pengguna tidak dapat masuk ke akun ini lagi. Riwayat
                        penjadwalan yang pernah dicatat tetap tersimpan.
                    </p>
                    {targetUp.length > 0 && (
                        <Message
                            tone="wait"
                            className="mt-4"
                            title={`Masih ada ${targetUp.length} jadwal mendatang atas nama ini`}
                        >
                            Jadwal tidak dibatalkan otomatis. Kelola lewat Ruang
                            Rapat &gt; Kelola Jadwal bila perlu.
                        </Message>
                    )}
                </Dialog>
            )}
        </div>
    );
}
