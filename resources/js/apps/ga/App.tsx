import type { ReactNode } from 'react';
import {
    ArrowLeftRight,
    Car,
    ClipboardList,
    Settings,
    LucideProvider,
} from 'lucide-react';
import { ShellFrame } from './components/Shell';
import { Toasts } from './components/ui';
import { can, isEmployeeFeature, type Feature } from './lib/access';
import { useIsDesktop } from './lib/hooks';
import { StoreProvider, useStore } from './lib/store';
import Dashboard from './pages/Dashboard';
import DivisiPage from './pages/Divisi';
import JadwalPage from './pages/Jadwal';
import JamOperasionalPage from './pages/JamOperasional';
import KelolaPage from './pages/Kelola';
import LaporanPage from './pages/Laporan';
import PenggunaPage from './pages/Pengguna';
import Placeholder, { LoginRequired, NoAccess } from './pages/Placeholder';
import RuanganPage from './pages/Ruangan';

const ROUTES: Record<
    string,
    { crumbs: string[]; feature?: Feature; el: () => ReactNode }
> = {
    '/dashboard': { crumbs: ['Dashboard'], el: () => <Dashboard /> },
    '/barang': {
        crumbs: ['Barang Masuk/Keluar'],
        feature: 'barang',
        el: () => (
            <Placeholder title="Barang Masuk/Keluar" icon={ArrowLeftRight} />
        ),
    },
    '/atk': {
        crumbs: ['Inventori ATK'],
        feature: 'atk',
        el: () => <Placeholder title="Inventori ATK" icon={ClipboardList} />,
    },
    '/ruang-rapat': {
        crumbs: ['Ruang Rapat', 'Jadwal'],
        feature: 'ruang-rapat',
        el: () => <JadwalPage />,
    },
    '/ruang-rapat/kelola': {
        crumbs: ['Ruang Rapat', 'Kelola Jadwal'],
        feature: 'kelola-ruang-rapat',
        el: () => <KelolaPage />,
    },
    '/mobil': {
        crumbs: ['Pemakaian Mobil'],
        feature: 'mobil',
        el: () => <Placeholder title="Pemakaian Mobil" icon={Car} />,
    },
    '/master/ruangan': {
        crumbs: ['Data Master', 'Ruangan'],
        feature: 'administrasi',
        el: () => <RuanganPage />,
    },
    '/master/divisi': {
        crumbs: ['Data Master', 'Divisi'],
        feature: 'administrasi',
        el: () => <DivisiPage />,
    },
    '/master/pengguna': {
        crumbs: ['Data Master', 'Pengguna'],
        feature: 'administrasi',
        el: () => <PenggunaPage />,
    },
    '/master/jam': {
        crumbs: ['Data Master', 'Jam Operasional'],
        feature: 'administrasi',
        el: () => <JamOperasionalPage />,
    },
    '/laporan': {
        crumbs: ['Laporan'],
        feature: 'administrasi',
        el: () => <LaporanPage />,
    },
    '/pengaturan': {
        crumbs: ['Pengaturan'],
        feature: 'administrasi',
        el: () => <Placeholder title="Pengaturan" icon={Settings} />,
    },
};

function Shell() {
    const s = useStore();
    const isDesktop = useIsDesktop();
    const route = ROUTES[s.route] ? s.route : '/dashboard';
    const r = ROUTES[route];
    const blocked = r.feature ? !can(s.role, r.feature) : false;
    const needLogin =
        blocked &&
        s.role === 'tamu' &&
        r.feature &&
        isEmployeeFeature(r.feature);
    return (
        <>
            <ShellFrame desktop={isDesktop} crumbs={r.crumbs}>
                {/* key resets page state when moving between pages or switching role */}
                <div key={`${route}-${s.role}`}>
                    {needLogin ? (
                        <LoginRequired title={r.crumbs[r.crumbs.length - 1]} />
                    ) : blocked ? (
                        <NoAccess />
                    ) : (
                        r.el()
                    )}
                </div>
            </ShellFrame>
            <Toasts mobile={!isDesktop} />
        </>
    );
}

export default function App() {
    return (
        <LucideProvider strokeWidth={1.75} size={18}>
            <StoreProvider>
                <Shell />
            </StoreProvider>
        </LucideProvider>
    );
}
