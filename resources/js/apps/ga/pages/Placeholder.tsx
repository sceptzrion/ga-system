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
    desc,
}: {
    title: string;
    redirectTo: string;
    desc?: string;
}) {
    const s = useStore();
    return (
        <div>
            <PageHeader title={title} />
            <Card>
                <EmptyState
                    icon={LogIn}
                    title={`Masuk untuk mengakses ${title}`}
                    desc={
                        desc ??
                        'Silakan masuk dengan akun User atau Admin untuk membuka halaman ini.'
                    }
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
                                Daftar akun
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
                title="Halaman ini khusus Admin"
                desc={
                    s.role === 'tamu'
                        ? 'Masuk dengan akun Admin untuk membuka halaman ini.'
                        : 'Akun Anda berstatus User. Halaman ini hanya dapat dibuka oleh Admin.'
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
                                Masuk sebagai Admin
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
