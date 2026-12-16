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
import { useIsDesktop } from './lib/hooks';
import { StoreProvider, useStore } from './lib/store';
import Dashboard from './pages/Dashboard';
import JadwalPage from './pages/Jadwal';
import JamOperasionalPage from './pages/JamOperasional';
import KelolaPage from './pages/Kelola';
import LaporanPage from './pages/Laporan';
import PenggunaPage from './pages/Pengguna';
import Placeholder, { NoAccess } from './pages/Placeholder';
import RuanganPage from './pages/Ruangan';

const ROUTES: Record<
    string,
    { crumbs: string[]; ga?: boolean; el: () => ReactNode }
> = {
    '/dashboard': { crumbs: ['Dashboard'], el: () => <Dashboard /> },
    '/barang': {
        crumbs: ['Barang Masuk/Keluar'],
        el: () => (
            <Placeholder title="Barang Masuk/Keluar" icon={ArrowLeftRight} />
        ),
    },
    '/atk': {
        crumbs: ['Inventori ATK'],
        el: () => <Placeholder title="Inventori ATK" icon={ClipboardList} />,
    },
    '/ruang-rapat': {
        crumbs: ['Ruang Rapat', 'Jadwal'],
        el: () => <JadwalPage />,
    },
    '/ruang-rapat/kelola': {
        crumbs: ['Ruang Rapat', 'Kelola Pemesanan'],
        ga: true,
        el: () => <KelolaPage />,
    },
    '/mobil': {
        crumbs: ['Pemakaian Mobil'],
        el: () => <Placeholder title="Pemakaian Mobil" icon={Car} />,
    },
    '/master/ruangan': {
        crumbs: ['Data Master', 'Ruangan'],
        ga: true,
        el: () => <RuanganPage />,
    },
    '/master/pengguna': {
        crumbs: ['Data Master', 'Pengguna'],
        ga: true,
        el: () => <PenggunaPage />,
    },
    '/master/jam': {
        crumbs: ['Data Master', 'Jam Operasional'],
        ga: true,
        el: () => <JamOperasionalPage />,
    },
    '/laporan': { crumbs: ['Laporan'], ga: true, el: () => <LaporanPage /> },
    '/pengaturan': {
        crumbs: ['Pengaturan'],
        ga: true,
        el: () => <Placeholder title="Pengaturan" icon={Settings} />,
    },
};

function Shell() {
    const s = useStore();
    const isDesktop = useIsDesktop();
    const route = ROUTES[s.route] ? s.route : '/dashboard';
    const r = ROUTES[route];
    const blocked = r.ga && s.role !== 'ga';
    return (
        <>
            <ShellFrame desktop={isDesktop} crumbs={r.crumbs}>
                {/* key resets page state when moving between pages or switching role */}
                <div key={`${route}-${s.role}`}>
                    {blocked ? <NoAccess /> : r.el()}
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
