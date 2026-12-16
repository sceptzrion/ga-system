import { ArrowRight } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, Switch } from '../components/ui';
import { useStore } from '../lib/store';

export default function PengaturanPage() {
    const s = useStore();
    const requireLogin = s.ops.requireLoginForMeetingRooms;

    function toggleMeetingRoomLogin(next: boolean) {
        s.setOps({ ...s.ops, requireLoginForMeetingRooms: next });
        s.toast(
            'ok',
            next
                ? 'Ruang Rapat kini mewajibkan login'
                : 'Ruang Rapat kini terbuka tanpa login',
            next
                ? 'Pengguna harus masuk dengan akun User atau Admin untuk membuka Ruang Rapat.'
                : 'Pengguna dapat melihat dan menjadwalkan ruang rapat langsung tanpa login.',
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
                        desc="Menentukan apakah halaman jadwal Ruang Rapat dapat dibuka langsung atau mewajibkan login."
                    />
                    <div className="p-5">
                        <Switch
                            checked={requireLogin}
                            onChange={toggleMeetingRoomLogin}
                            label="Wajibkan login untuk Ruang Rapat"
                            desc={
                                requireLogin
                                    ? 'Mode aktif: Harus login. Pengguna wajib masuk dengan akun User atau Admin untuk melihat dan menjadwalkan ruang rapat.'
                                    : 'Mode aktif: Tanpa login. Siapa saja di jaringan internal dapat melihat dan menjadwalkan ruang rapat langsung.'
                            }
                        />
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
                                {requireLogin
                                    ? 'Harus login (User / Admin)'
                                    : 'Tanpa login (jaringan internal)'}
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
                                    Pengaturan Ruang Rapat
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
