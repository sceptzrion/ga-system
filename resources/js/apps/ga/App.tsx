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
import QrRoomPage from './pages/QrRoom';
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
        crumbs: ['Ruang Rapat', 'Pengaturan Rapat'],
        feature: 'kelola-ruang-rapat',
        el: () => <PengaturanRuangPage />,
    },
    '/vehicles': {
        crumbs: ['Kendaraan Operasional'],
        feature: 'mobil',
        el: () => <Placeholder title="Kendaraan Operasional" icon={Car} />,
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

    // Rute dinamis QR ruangan (/qr/:token)
    const qrMatch = s.route.match(/^\/qr\/([A-Za-z0-9_-]+)$/);
    if (qrMatch) {
        return (
            <>
                <div key={s.route}>
                    <QrRoomPage token={qrMatch[1]} />
                </div>
                <Toasts mobile={!isDesktop} />
            </>
        );
    }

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

    const blocked = r.feature ? !can(s.role, r.feature, s.ops) : false;
    const needLogin =
        blocked &&
        s.role === 'tamu' &&
        r.feature &&
        isEmployeeFeature(r.feature, s.ops);
    const qrOnlyHint =
        r.feature === 'ruang-rapat' && s.ops.meetingRoomAccess === 'qr-only'
            ? 'Masuk dengan akun User atau Admin untuk mengakses seluruh ruang rapat lintas lokasi, atau scan kode QR di depan ruangan untuk langsung menjadwalkan di lokasi tersebut tanpa masuk.'
            : undefined;
    return (
        <>
            <ShellFrame desktop={isDesktop} crumbs={r.crumbs}>
                {/* key resets page state when moving between pages or switching role */}
                <div key={`${route}-${s.me?.id ?? 'guest'}`}>
                    {needLogin ? (
                        <LoginRequired
                            title={r.crumbs[0]}
                            redirectTo={route}
                            desc={qrOnlyHint}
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
