import { ShieldUser, type LucideIcon } from 'lucide-react';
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

export function NoAccess() {
    const s = useStore();
    return (
        <Card>
            <EmptyState
                icon={ShieldUser}
                title="Halaman ini khusus GA"
                desc="Anda masuk sebagai Karyawan. Ganti peran ke GA di menu akun untuk membuka halaman ini."
                action={
                    <Button onClick={() => s.navigate('/dashboard')}>
                        Kembali ke Dashboard
                    </Button>
                }
            />
        </Card>
    );
}
