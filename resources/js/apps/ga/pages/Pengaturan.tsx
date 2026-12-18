import { ArrowRight } from 'lucide-react';
import { Button, Card, CardHeader, cx, PageHeader } from '../components/ui';
import { useStore, type MeetingRoomAccess } from '../lib/store';

const ACCESS_MODES: {
    value: MeetingRoomAccess;
    title: string;
    short: string;
    desc: string;
}[] = [
    {
        value: 'public',
        title: 'Tanpa login (semua ruang)',
        short: 'Tanpa login (semua ruang)',
        desc: 'Siapa saja di jaringan internal dapat melihat dan menjadwalkan seluruh ruang rapat dari menu utama maupun QR ruangan.',
    },
    {
        value: 'qr-only',
        title: 'Tanpa login khusus via QR ruangan',
        short: 'Khusus QR ruangan (non-login)',
        desc: 'Pengakses tanpa login hanya dapat membuka jadwal lewat kode QR di depan ruangan (terbatas pada ruangan di lokasi yang sama). Login diperlukan untuk mengakses semua ruang lintas lokasi.',
    },
    {
        value: 'login-required',
        title: 'Harus login (semua akses)',
        short: 'Harus login (User / Admin)',
        desc: 'Seluruh akses Ruang Rapat, termasuk melalui kode QR ruangan, mewajibkan login dengan akun User atau Admin.',
    },
];

export default function PengaturanPage() {
    const s = useStore();
    const mode = s.ops.meetingRoomAccess;
    const currentMode =
        ACCESS_MODES.find((m) => m.value === mode) ?? ACCESS_MODES[1];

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
        <div>
            <PageHeader
                title="Pengaturan Sistem"
                desc="Konfigurasi umum lintas modul GA System."
            />

            <div className="flex max-w-2xl flex-col gap-4">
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
                                Kode QR tiap ruangan dapat dilihat, diunduh,
                                atau diperbarui di Data Ruangan.
                            </p>
                            <Button
                                variant="ghost"
                                onClick={() =>
                                    s.navigate('/meeting-rooms/rooms')
                                }
                                className="h-9 px-3"
                            >
                                Kelola QR ruangan{' '}
                                <ArrowRight size={15} aria-hidden />
                            </Button>
                        </div>
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Informasi sistem" />
                    <dl className="divide-garis divide-y px-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                            <dt className="text-cap text-abu font-semibold">
                                Perusahaan & Plant
                            </dt>
                            <dd className="text-body font-semibold">
                                PT Fuji Seat Indonesia · Plant KIIC
                            </dd>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                            <dt className="text-cap text-abu font-semibold">
                                Mode akses Ruang Rapat
                            </dt>
                            <dd className="text-body font-semibold">
                                {currentMode.short}
                            </dd>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                            <dt className="text-cap text-abu font-semibold">
                                Notifikasi email
                            </dt>
                            <dd className="text-body text-abu">
                                Simulasi prototipe (SMTP menyusul)
                            </dd>
                        </div>
                    </dl>
                </Card>

                <Card>
                    <CardHeader
                        title="Pengaturan per modul"
                        desc="Aturan operasional masing-masing modul dikelola di menu modul terkait."
                    />
                    <ul className="divide-garis divide-y">
                        <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                            <div>
                                <p className="font-semibold">
                                    Pengaturan Rapat
                                </p>
                                <p className="text-cap text-abu">
                                    Prioritas jenis rapat, batas waktu
                                    penjadwalan, dan jam operasional.
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() =>
                                    s.navigate('/meeting-rooms/settings')
                                }
                            >
                                Buka <ArrowRight size={15} aria-hidden />
                            </Button>
                        </li>
                        <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                            <div>
                                <p className="text-abu font-semibold">
                                    Kendaraan Operasional, Inventori ATK, &
                                    Barang
                                </p>
                                <p className="text-cap text-abu">
                                    Tersedia setelah masing-masing modul
                                    dirancang.
                                </p>
                            </div>
                            <span className="text-cap text-abu">Menyusul</span>
                        </li>
                    </ul>
                </Card>

                <p className="text-cap text-abu px-1">
                    Pengaturan server email (SMTP), integrasi akun perusahaan,
                    dan cakupan multi-plant akan diaktifkan setelah keputusan
                    infrastruktur bersama IT dan HRGA.
                </p>
            </div>
        </div>
    );
}
