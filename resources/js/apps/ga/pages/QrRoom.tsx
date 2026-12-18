import { ArrowLeft, LogIn, QrCode } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui';
import { canAccessQr } from '../lib/access';
import { useStore } from '../lib/store';
import JadwalPage from './Jadwal';
import { LoginRequired } from './Placeholder';

export default function QrRoomPage({ token }: { token: string }) {
    const s = useStore();
    const room = s.rooms.find((r) => r.qrToken === token);
    const allowed = canAccessQr(s.role, s.ops);

    return (
        <div className="bg-latar min-h-screen">
            <header className="border-garis sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b bg-white px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                    <img
                        src="/logo-fuji-seat.png"
                        alt="Logo PT Fuji Seat Indonesia"
                        className="size-9 shrink-0 object-contain"
                    />
                    <div className="min-w-0 leading-tight">
                        <p className="text-body truncate font-bold">
                            Ruang Rapat
                            {room ? ` · ${room.location}` : ''}
                        </p>
                        <p className="text-cap text-abu truncate">
                            PT Fuji Seat Indonesia · Akses QR Ruangan
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    {s.me ? (
                        <Button
                            icon={ArrowLeft}
                            onClick={() => s.navigate('/meeting-rooms')}
                            className="h-10 px-3"
                        >
                            Semua ruang
                        </Button>
                    ) : (
                        <Button
                            icon={LogIn}
                            onClick={() =>
                                s.navigate('/sign-in', {
                                    redirectTo: '/meeting-rooms',
                                })
                            }
                            className="h-10 px-3"
                        >
                            Masuk
                        </Button>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
                {!allowed ? (
                    <LoginRequired
                        title="Ruang Rapat"
                        redirectTo={`/qr/${token}`}
                        desc="Mode akses saat ini mewajibkan login untuk seluruh akses Ruang Rapat, termasuk melalui kode QR ruangan."
                    />
                ) : !room ? (
                    <Card>
                        <EmptyState
                            icon={QrCode}
                            title="Kode QR tidak valid atau sudah diperbarui"
                            desc="Scan ulang kode QR terbaru yang terpasang di pintu ruang rapat, atau masuk dengan akun Anda untuk membuka semua ruangan."
                            action={
                                <div className="flex flex-wrap justify-center gap-2">
                                    <Button
                                        variant="primary"
                                        onClick={() =>
                                            s.navigate('/sign-in', {
                                                redirectTo: '/meeting-rooms',
                                            })
                                        }
                                    >
                                        Masuk
                                    </Button>
                                    <Button
                                        onClick={() => s.navigate('/dashboard')}
                                    >
                                        Ke Dashboard
                                    </Button>
                                </div>
                            }
                        />
                    </Card>
                ) : (
                    <JadwalPage qrRoom={room} />
                )}
            </main>
        </div>
    );
}
