import { LogIn, ShieldUser, type LucideIcon } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';
import { useStore } from '../lib/store';

export default function Placeholder({
    title,
    icon,
}: {
    title: string;
    icon: LucideIcon;
}) {
    const s = useStore();
    return (
        <div>
            <PageHeader title={title} />
            <Card>
                <EmptyState
                    icon={icon}
                    title="Belum dirancang"
                    desc={`Halaman ${title} akan dirancang pada tahap berikutnya.`}
                    action={
                        <Button onClick={() => s.navigate('/dashboard')}>
                            Kembali ke Dashboard
                        </Button>
                    }
                />
            </Card>
        </div>
    );
}

export function LoginRequired({
    title,
    redirectTo,
}: {
    title: string;
    redirectTo: string;
}) {
    const s = useStore();
    return (
        <div>
            <PageHeader title={title} />
            <Card>
                <EmptyState
                    icon={LogIn}
                    title={`Masuk untuk mengakses ${title}`}
                    desc="Silakan masuk dengan akun karyawan atau admin GA untuk membuka halaman ini."
                    action={
                        <div className="flex flex-wrap justify-center gap-2">
                            <Button
                                variant="primary"
                                onClick={() =>
                                    s.navigate('/sign-in', { redirectTo })
                                }
                            >
                                Masuk
                            </Button>
                            <Button
                                onClick={() =>
                                    s.navigate('/sign-up', { redirectTo })
                                }
                            >
                                Daftar akun karyawan
                            </Button>
                        </div>
                    }
                />
            </Card>
        </div>
    );
}

export function NoAccess({ redirectTo }: { redirectTo: string }) {
    const s = useStore();
    return (
        <Card>
            <EmptyState
                icon={ShieldUser}
                title="Halaman ini khusus admin GA"
                desc={
                    s.role === 'tamu'
                        ? 'Masuk dengan akun admin GA untuk membuka halaman ini.'
                        : 'Akun Anda berstatus Karyawan. Halaman ini hanya dapat dibuka oleh admin GA.'
                }
                action={
                    <div className="flex flex-wrap justify-center gap-2">
                        {s.role === 'tamu' && (
                            <Button
                                variant="primary"
                                onClick={() =>
                                    s.navigate('/sign-in', { redirectTo })
                                }
                            >
                                Masuk sebagai GA
                            </Button>
                        )}
                        <Button onClick={() => s.navigate('/dashboard')}>
                            Kembali ke Dashboard
                        </Button>
                    </div>
                }
            />
        </Card>
    );
}
