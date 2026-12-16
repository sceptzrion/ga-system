import { LogIn, ShieldUser, type LucideIcon } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';
import { PERSONA, useStore } from '../lib/store';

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

export function LoginRequired({ title }: { title: string }) {
    const s = useStore();
    const emp = s.userOf(PERSONA.karyawan);
    const ga = s.userOf(PERSONA.ga);
    return (
        <div>
            <PageHeader title={title} />
            <Card>
                <EmptyState
                    icon={LogIn}
                    title={`Masuk untuk mengakses ${title}`}
                    desc="Ruang Rapat dapat dipakai langsung tanpa login, sedangkan fitur ini memerlukan akun karyawan atau GA."
                    action={
                        <div className="flex flex-wrap justify-center gap-2">
                            <Button
                                variant="primary"
                                icon={LogIn}
                                onClick={() => {
                                    s.setRole('karyawan');
                                    s.toast(
                                        'info',
                                        'Masuk sebagai Karyawan (prototipe)',
                                        emp
                                            ? `${emp.name} · ${emp.dept}`
                                            : undefined,
                                    );
                                }}
                            >
                                Masuk sebagai Karyawan
                            </Button>
                            <Button
                                onClick={() => {
                                    s.setRole('ga');
                                    s.toast(
                                        'info',
                                        'Masuk sebagai GA (prototipe)',
                                        ga
                                            ? `${ga.name} · ${ga.dept}`
                                            : undefined,
                                    );
                                }}
                            >
                                Masuk sebagai GA
                            </Button>
                        </div>
                    }
                />
            </Card>
        </div>
    );
}

export function NoAccess() {
    const s = useStore();
    const ga = s.userOf(PERSONA.ga);
    return (
        <Card>
            <EmptyState
                icon={ShieldUser}
                title="Halaman ini khusus GA"
                desc={
                    s.role === 'tamu'
                        ? 'Masuk sebagai GA lewat tombol Masuk GA di kanan atas untuk membuka halaman ini.'
                        : 'Anda masuk sebagai Karyawan. Ganti peran ke GA di menu akun untuk membuka halaman ini.'
                }
                action={
                    <div className="flex flex-wrap justify-center gap-2">
                        <Button
                            variant="primary"
                            icon={LogIn}
                            onClick={() => {
                                s.setRole('ga');
                                s.toast(
                                    'info',
                                    'Masuk sebagai GA (prototipe)',
                                    ga ? `${ga.name} · ${ga.dept}` : undefined,
                                );
                            }}
                        >
                            Masuk sebagai GA
                        </Button>
                        <Button onClick={() => s.navigate('/dashboard')}>
                            Kembali ke Dashboard
                        </Button>
                    </div>
                }
            />
        </Card>
    );
}
