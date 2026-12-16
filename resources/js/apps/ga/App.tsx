import type { ReactNode } from 'react';
import {
    ArrowLeftRight,
    Car,
    ClipboardList,
    LucideProvider,
} from 'lucide-react';
import { ShellFrame } from './components/Shell';
import { Toasts } from './components/ui';
import { can, isEmployeeFeature, type Feature } from './lib/access';
import { useIsDesktop } from './lib/hooks';
import { StoreProvider, useStore } from './lib/store';
import { SignInPage, SignUpPage } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import DivisiPage from './pages/Divisi';
import JadwalPage from './pages/Jadwal';
import KelolaPage from './pages/Kelola';
import LaporanPage from './pages/Laporan';
import PengaturanPage from './pages/Pengaturan';
import PengaturanRuangPage from './pages/PengaturanRuang';
import PenggunaPage from './pages/Pengguna';
import Placeholder, { LoginRequired, NoAccess } from './pages/Placeholder';
import RuanganPage from './pages/Ruangan';

const ROUTES: Record<
    string,
    {
        crumbs: string[];
        feature?: Feature;
        standalone?: boolean;
        el: () => ReactNode;
    }
> = {
    '/dashboard': { crumbs: ['Dashboard'], el: () => <Dashboard /> },
    '/sign-in': {
        crumbs: ['Masuk'],
        standalone: true,
        el: () => <SignInPage />,
    },
    '/sign-up': {
        crumbs: ['Daftar'],
        standalone: true,
        el: () => <SignUpPage />,
    },
    '/meeting-rooms': {
        crumbs: ['Ruang Rapat', 'Jadwal'],
        feature: 'ruang-rapat',
        el: () => <JadwalPage />,
    },
    '/meeting-rooms/rooms': {
        crumbs: ['Ruang Rapat', 'Data Ruangan'],
        feature: 'kelola-ruang-rapat',
        el: () => <RuanganPage />,
    },
    '/meeting-rooms/bookings': {
        crumbs: ['Ruang Rapat', 'Kelola Jadwal'],
        feature: 'kelola-ruang-rapat',
        el: () => <KelolaPage />,
    },
    '/meeting-rooms/settings': {
        crumbs: ['Ruang Rapat', 'Pengaturan Ruang'],
        feature: 'kelola-ruang-rapat',
        el: () => <PengaturanRuangPage />,
    },
    '/vehicles': {
        crumbs: ['Pemakaian Mobil'],
        feature: 'mobil',
        el: () => <Placeholder title="Pemakaian Mobil" icon={Car} />,
    },
    '/stationery': {
        crumbs: ['Inventori ATK'],
        feature: 'atk',
        el: () => <Placeholder title="Inventori ATK" icon={ClipboardList} />,
    },
    '/goods': {
        crumbs: ['Barang Masuk/Keluar'],
        feature: 'barang',
        el: () => (
            <Placeholder title="Barang Masuk/Keluar" icon={ArrowLeftRight} />
        ),
    },
    '/master/departments': {
        crumbs: ['Data Master', 'Divisi'],
        feature: 'administrasi',
        el: () => <DivisiPage />,
    },
    '/master/users': {
        crumbs: ['Data Master', 'Pengguna'],
        feature: 'administrasi',
        el: () => <PenggunaPage />,
    },
    '/reports': {
        crumbs: ['Laporan'],
        feature: 'administrasi',
        el: () => <LaporanPage />,
    },
    '/system-settings': {
        crumbs: ['Pengaturan Sistem'],
        feature: 'administrasi',
        el: () => <PengaturanPage />,
    },
};

function Shell() {
    const s = useStore();
    const isDesktop = useIsDesktop();
    const route = ROUTES[s.route] ? s.route : '/dashboard';
    const r = ROUTES[route];

    if (r.standalone) {
        return (
            <>
                <div key={route}>{r.el()}</div>
                <Toasts mobile={!isDesktop} />
            </>
        );
    }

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
                <div key={`${route}-${s.me?.id ?? 'guest'}`}>
                    {needLogin ? (
                        <LoginRequired
                            title={r.crumbs[r.crumbs.length - 1]}
                            redirectTo={route}
                        />
                    ) : blocked ? (
                        <NoAccess redirectTo={route} />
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
