import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    ArrowLeftRight,
    Bell,
    CalendarDays,
    Car,
    ChartColumn,
    Check,
    ChevronDown,
    ChevronRight,
    ClipboardList,
    Database,
    Ellipsis,
    House,
    LayoutDashboard,
    LogIn,
    LogOut,
    Settings,
    type LucideIcon,
} from 'lucide-react';
import { can } from '../lib/access';
import { useNow } from '../lib/hooks';
import {
    PERSONA,
    toUrl,
    useStore,
    type MeetingRoomAccess,
    type Role,
} from '../lib/store';
import {
    addDays,
    fmtDayMed,
    fmtLong,
    fmtRange,
    fmtStamp,
    isoOf,
} from '../lib/time';
import { PanelFrame, Sheet } from './Panels';
import { Avatar, cx } from './ui';

interface NavChild {
    label: string;
    path: string;
}
interface NavItem {
    label: string;
    icon: LucideIcon;
    path: string;
    prefix: string;
    children?: NavChild[];
}

export const RUANG_CHILDREN: NavChild[] = [
    { label: 'Jadwal', path: '/meeting-rooms' },
    { label: 'Data ruangan', path: '/meeting-rooms/rooms' },
    { label: 'Kelola jadwal', path: '/meeting-rooms/bookings' },
    { label: 'Pengaturan rapat', path: '/meeting-rooms/settings' },
];
export const MASTER_CHILDREN: NavChild[] = [
    { label: 'Divisi', path: '/master/departments' },
    { label: 'Pengguna', path: '/master/users' },
];

function useNav(role: Role) {
    const ops: NavItem[] = [
        {
            label: 'Ruang Rapat',
            icon: CalendarDays,
            path: '/meeting-rooms',
            prefix: '/meeting-rooms',
            children: can(role, 'kelola-ruang-rapat')
                ? RUANG_CHILDREN
                : undefined,
        },
        {
            label: 'Kendaraan Operasional',
            icon: Car,
            path: '/vehicles',
            prefix: '/vehicles',
        },
    ];
    if (can(role, 'atk'))
        ops.push({
            label: 'Inventori ATK',
            icon: ClipboardList,
            path: '/stationery',
            prefix: '/stationery',
        });
    if (can(role, 'barang'))
        ops.push({
            label: 'Barang Masuk/Keluar',
            icon: ArrowLeftRight,
            path: '/goods',
            prefix: '/goods',
        });

    const admin: NavItem[] = can(role, 'administrasi')
        ? [
              {
                  label: 'Data Master',
                  icon: Database,
                  path: '/master/departments',
                  prefix: '/master',
                  children: MASTER_CHILDREN,
              },
              {
                  label: 'Laporan',
                  icon: ChartColumn,
                  path: '/reports',
                  prefix: '/reports',
              },
              {
                  label: 'Pengaturan Sistem',
                  icon: Settings,
                  path: '/system-settings',
                  prefix: '/system-settings',
              },
          ]
        : [];
    return { ops, admin };
}

function Brand({ compact }: { compact?: boolean }) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center">
                <img
                    src="/logo-fuji-seat.png"
                    alt="Logo Fuji Seat Indonesia"
                    className="size-9 object-contain"
                />
            </span>
            <div className="min-w-0 leading-tight">
                <p
                    className={cx(
                        'font-bold',
                        compact ? 'text-body' : 'text-panel',
                    )}
                >
                    GA System
                </p>
                <p className="text-cap text-abu">PT Fuji Seat Indonesia</p>
            </div>
        </div>
    );
}

function SideLink({
    item,
    route,
    onGo,
}: {
    item: NavItem;
    route: string;
    onGo: (p: string) => void;
}) {
    const inSection =
        route === item.prefix || route.startsWith(item.prefix + '/');
    const Icon = item.icon;
    return (
        <li>
            <a
                href={toUrl(item.path)}
                onClick={(e) => {
                    e.preventDefault();
                    onGo(item.path);
                }}
                aria-current={inSection && !item.children ? 'page' : undefined}
                className={cx(
                    'flex h-10 items-center gap-3 rounded-menu px-3 text-body transition-colors duration-150',
                    inSection
                        ? 'bg-navy font-semibold text-white'
                        : 'text-navy hover:bg-latar',
                )}
            >
                <Icon
                    size={18}
                    aria-hidden
                    className={inSection ? 'text-white' : 'text-abu'}
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </a>
            {item.children && inSection && (
                <ul className="mt-1 mb-1 flex flex-col gap-1 pl-8">
                    {item.children.map((c) => {
                        const active = route === c.path;
                        return (
                            <li key={c.path}>
                                <a
                                    href={toUrl(c.path)}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onGo(c.path);
                                    }}
                                    aria-current={active ? 'page' : undefined}
                                    className={cx(
                                        'flex h-10 items-center rounded-menu px-3 text-body transition-colors',
                                        active
                                            ? 'bg-latar font-semibold text-navy'
                                            : 'text-abu hover:bg-latar hover:text-navy',
                                    )}
                                >
                                    {c.label}
                                </a>
                            </li>
                        );
                    })}
                </ul>
            )}
        </li>
    );
}

export function Sidebar() {
    const s = useStore();
    const { ops, admin } = useNav(s.role);
    const dash: NavItem = {
        label: 'Dashboard',
        icon: LayoutDashboard,
        path: '/dashboard',
        prefix: '/dashboard',
    };
    return (
        <aside className="border-garis fixed inset-y-0 left-0 z-30 flex w-58 flex-col border-r bg-white">
            <div className="border-garis flex h-15 shrink-0 items-center border-b px-4">
                <Brand compact />
            </div>
            <nav
                aria-label="Menu utama"
                className="flex-1 overflow-y-auto px-3 py-4"
            >
                <ul className="flex flex-col gap-1">
                    <SideLink item={dash} route={s.route} onGo={s.navigate} />
                </ul>
                <p className="text-abu/80 mt-6 mb-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase">
                    Operasional GA
                </p>
                <ul className="flex flex-col gap-1">
                    {ops.map((it) => (
                        <SideLink
                            key={it.path}
                            item={it}
                            route={s.route}
                            onGo={s.navigate}
                        />
                    ))}
                </ul>
                {admin.length > 0 && (
                    <>
                        <p className="text-abu/80 mt-6 mb-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase">
                            Administrasi
                        </p>
                        <ul className="flex flex-col gap-1">
                            {admin.map((it) => (
                                <SideLink
                                    key={it.path}
                                    item={it}
                                    route={s.route}
                                    onGo={s.navigate}
                                />
                            ))}
                        </ul>
                    </>
                )}
            </nav>
        </aside>
    );
}

// ---------- Popovers ----------

function usePopover() {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node))
                setOpen(false);
        };
        const onKey = (e: KeyboardEvent) =>
            e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);
    return { open, setOpen, ref };
}

function isRouteAllowed(
    role: Role,
    route: string,
    meetingRoomAccess: MeetingRoomAccess,
) {
    if (route === '/dashboard') return true;
    if (route === '/meeting-rooms')
        return can(role, 'ruang-rapat', { meetingRoomAccess });
    if (route === '/vehicles') return can(role, 'mobil');
    if (route === '/goods') return can(role, 'barang');
    if (route === '/stationery') return can(role, 'atk');
    if (route.startsWith('/meeting-rooms/'))
        return can(role, 'kelola-ruang-rapat');
    return can(role, 'administrasi');
}

export function RoleSwitch({ onDone }: { onDone?: () => void }) {
    const s = useStore();
    const emp = s.userOf(PERSONA.user);
    const adm = s.userOf(PERSONA.admin);
    const options: { role: Role; title: string; sub: string }[] = [
        {
            role: 'tamu',
            title: 'Tanpa login (Tamu)',
            sub:
                s.ops.meetingRoomAccess === 'public'
                    ? 'Hanya akses Ruang Rapat'
                    : s.ops.meetingRoomAccess === 'qr-only'
                      ? 'Ruang Rapat hanya lewat QR ruangan'
                      : 'Perlu login untuk semua modul',
        },
        {
            role: 'user',
            title: 'User',
            sub: emp ? `${emp.name} · ${emp.dept}` : 'Ruang Rapat & Kendaraan',
        },
        {
            role: 'admin',
            title: 'Admin',
            sub: adm
                ? `${adm.name} · ${adm.dept}`
                : 'Semua fitur & Administrasi',
        },
    ];
    return (
        <div>
            <p className="text-cap text-abu mb-1 px-1 font-semibold">
                Ganti cepat (prototipe)
            </p>
            <div
                role="radiogroup"
                aria-label="Ganti cepat peran"
                className="flex flex-col gap-1"
            >
                {options.map((o) => {
                    const active = s.role === o.role;
                    return (
                        <button
                            key={o.role}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                                if (!active) {
                                    s.setRole(o.role);
                                    if (
                                        !isRouteAllowed(
                                            o.role,
                                            s.route,
                                            s.ops.meetingRoomAccess,
                                        )
                                    )
                                        s.navigate('/dashboard');
                                    s.toast(
                                        'info',
                                        o.role === 'tamu'
                                            ? 'Keluar ke mode tanpa login'
                                            : `Masuk sebagai ${o.title}`,
                                        o.sub,
                                    );
                                }
                                onDone?.();
                            }}
                            className={cx(
                                'flex min-h-10 items-center gap-3 rounded-menu px-3 py-1.5 text-left transition-colors',
                                active
                                    ? 'bg-navy text-white'
                                    : 'hover:bg-latar',
                            )}
                        >
                            <span className="min-w-0 flex-1">
                                <span className="text-cap block font-semibold">
                                    {o.title}
                                </span>
                                <span
                                    className={cx(
                                        'block text-cap',
                                        active ? 'text-white/80' : 'text-abu',
                                    )}
                                >
                                    {o.sub}
                                </span>
                            </span>
                            {active && <Check size={16} aria-hidden />}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function useNotifications() {
    const s = useStore();
    const now = useNow();
    if (!s.me) return [];
    const me = s.me;
    const tomorrow = addDays(now.date, 1);
    const items: { id: string; title: string; desc: string }[] = [];
    s.history
        .filter((h) => {
            if (h.action !== 'dibatalkan' && h.action !== 'ditimpa')
                return false;
            if (s.role === 'admin') return true;
            return (
                h.snap.bookerName.toLowerCase() === me.name.toLowerCase() &&
                h.actor.name.toLowerCase() !== me.name.toLowerCase()
            );
        })
        .sort((a, b) => b.at - a.at)
        .slice(0, 3)
        .forEach((h) => {
            items.push({
                id: h.id,
                title: `Jadwal "${h.snap.agenda}" ${h.action === 'ditimpa' ? 'dipindahkan' : 'dibatalkan'} oleh ${h.actor.name}`,
                desc: `${s.roomName(h.snap.roomId)} · ${fmtDayMed(h.snap.date)} · ${fmtStamp(h.at)}${h.reason ? ` · Alasan: ${h.reason}` : ''}`,
            });
        });
    s.bookings
        .filter(
            (b) =>
                b.status === 'terjadwal' &&
                (b.date === now.date || b.date === tomorrow) &&
                (s.role === 'admin' ||
                    b.bookerName.toLowerCase() === me.name.toLowerCase()),
        )
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
        .slice(0, 5)
        .forEach((b) =>
            items.push({
                id: b.id,
                title: `${b.date === now.date ? 'Hari ini' : 'Besok'}: ${b.agenda}`,
                desc: `${s.roomName(b.roomId)} · ${fmtRange(b.start, b.end)}`,
            }),
        );
    return items;
}

function Notifications() {
    const { open, setOpen, ref } = usePopover();
    const items = useNotifications();
    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                aria-label="Notifikasi"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={cx(
                    'flex size-11 items-center justify-center rounded-btn text-navy hover:bg-latar',
                    open && 'bg-latar',
                )}
            >
                <Bell size={20} aria-hidden />
            </button>
            {open && (
                <div className="animate-fade-in rounded-panel border-garis shadow-float absolute top-13 right-0 z-50 w-85 border bg-white p-2">
                    <p className="text-panel px-3 pt-2 pb-1 font-semibold">
                        Notifikasi
                    </p>
                    {items.length === 0 ? (
                        <p className="text-cap text-abu px-3 py-4">
                            Belum ada notifikasi.
                        </p>
                    ) : (
                        <ul className="flex flex-col">
                            {items.map((n) => (
                                <li
                                    key={n.id}
                                    className="rounded-menu px-3 py-2"
                                >
                                    <p className="text-body font-semibold">
                                        {n.title}
                                    </p>
                                    <p className="text-cap text-abu">
                                        {n.desc}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}

function AccountMenu() {
    const s = useStore();
    const { open, setOpen, ref } = usePopover();
    if (!s.me) {
        return (
            <button
                type="button"
                onClick={() => s.navigate('/sign-in', { redirectTo: s.route })}
                className="border-garis text-navy hover:border-abu/50 hover:bg-latar rounded-btn text-body inline-flex h-11 items-center gap-2 border bg-white px-4 font-semibold transition-colors"
            >
                <LogIn size={18} aria-hidden />
                Masuk
            </button>
        );
    }
    const me = s.me;
    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                aria-expanded={open}
                aria-label={`Akun ${me.name}`}
                onClick={() => setOpen(!open)}
                className={cx(
                    'flex h-11 items-center gap-3 rounded-btn pr-2 pl-1 text-left hover:bg-latar',
                    open && 'bg-latar',
                )}
            >
                <Avatar name={me.name} />
                <span className="leading-tight">
                    <span className="text-body block font-semibold">
                        {me.name}
                    </span>
                    <span className="text-cap text-abu block">
                        {me.dept} · {s.role === 'admin' ? 'Admin' : 'User'}
                    </span>
                </span>
                <ChevronDown size={16} className="text-abu" aria-hidden />
            </button>
            {open && (
                <div className="animate-fade-in rounded-panel border-garis shadow-float absolute top-13 right-0 z-50 w-80 border bg-white p-2">
                    <div className="flex items-center gap-3 px-2 pt-2 pb-3">
                        <Avatar name={me.name} size={40} />
                        <div className="min-w-0">
                            <p className="text-body font-semibold">{me.name}</p>
                            <p className="text-cap text-abu">
                                {me.employeeId} · Divisi {me.dept}
                            </p>
                            <p className="text-cap text-abu truncate">
                                {me.email}
                            </p>
                        </div>
                    </div>
                    <div className="border-garis border-t pt-2 pb-2">
                        <button
                            type="button"
                            onClick={() => {
                                s.logout();
                                if (
                                    !isRouteAllowed(
                                        'tamu',
                                        s.route,
                                        s.ops.meetingRoomAccess,
                                    )
                                )
                                    s.navigate('/dashboard');
                                s.toast('info', 'Anda telah keluar');
                                setOpen(false);
                            }}
                            className="rounded-menu text-body text-navy hover:bg-latar flex h-11 w-full items-center gap-3 px-3 font-semibold"
                        >
                            <LogOut
                                size={18}
                                className="text-abu"
                                aria-hidden
                            />
                            Keluar
                        </button>
                    </div>
                    <div className="border-garis border-t pt-2">
                        <RoleSwitch onDone={() => setOpen(false)} />
                    </div>
                </div>
            )}
        </div>
    );
}

function formatClock(d: Date) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
}

function LiveClock() {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(id);
    }, []);
    const dateText = fmtLong(isoOf(now));
    const time = formatClock(now);
    return (
        <div
            aria-label={`${dateText}, pukul ${time}`}
            className="text-cap text-abu mr-2 flex items-center gap-2.5 whitespace-nowrap tabular-nums"
        >
            <span>{dateText}</span>
            <span className="bg-garis h-3.5 w-px" aria-hidden />
            <span className="text-navy font-semibold">{time}</span>
        </div>
    );
}

export function TopBar({ crumbs }: { crumbs: string[] }) {
    const s = useStore();
    return (
        <header className="border-garis sticky top-0 z-30 flex h-15 items-center justify-between gap-4 border-b bg-white px-6">
            <nav aria-label="Posisi halaman" className="min-w-0">
                <ol className="text-body flex items-center gap-2">
                    {crumbs.map((c, i) => (
                        <li key={c} className="flex min-w-0 items-center gap-2">
                            {i > 0 && <span className="text-abu">/</span>}
                            <span
                                className={cx(
                                    'truncate',
                                    i === crumbs.length - 1
                                        ? 'font-semibold text-navy'
                                        : 'text-abu',
                                )}
                            >
                                {c}
                            </span>
                        </li>
                    ))}
                </ol>
            </nav>
            <div className="flex items-center gap-2">
                <LiveClock />
                {s.me && <Notifications />}
                <AccountMenu />
            </div>
        </header>
    );
}

// ---------- Phone ----------

export function MobileHeader() {
    const s = useStore();
    const [notif, setNotif] = useState(false);
    const items = useNotifications();
    return (
        <>
            <header className="border-garis sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b bg-white pr-3 pl-4">
                <Brand compact />
                {s.me ? (
                    <div className="flex items-center">
                        <button
                            type="button"
                            aria-label="Notifikasi"
                            onClick={() => setNotif(true)}
                            className="rounded-btn text-navy active:bg-latar flex size-11 items-center justify-center"
                        >
                            <Bell size={20} aria-hidden />
                        </button>
                        <button
                            type="button"
                            aria-label={`Akun ${s.me.name}`}
                            onClick={() =>
                                window.dispatchEvent(new Event('open-more'))
                            }
                            className="rounded-btn flex size-11 items-center justify-center"
                        >
                            <Avatar name={s.me.name} size={32} />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() =>
                            s.navigate('/sign-in', { redirectTo: s.route })
                        }
                        className="rounded-btn border-garis text-navy active:bg-latar text-cap inline-flex h-11 items-center gap-2 border bg-white px-3.5 font-semibold"
                    >
                        <LogIn size={16} aria-hidden />
                        Masuk
                    </button>
                )}
            </header>
            {notif && s.me && (
                <Sheet label="Notifikasi" onClose={() => setNotif(false)}>
                    <PanelFrame
                        title="Notifikasi"
                        onClose={() => setNotif(false)}
                    >
                        {items.length === 0 ? (
                            <p className="text-cap text-abu py-4">
                                Belum ada notifikasi.
                            </p>
                        ) : (
                            <ul className="divide-garis flex flex-col divide-y">
                                {items.map((n) => (
                                    <li key={n.id} className="py-3">
                                        <p className="text-body font-semibold">
                                            {n.title}
                                        </p>
                                        <p className="text-cap text-abu">
                                            {n.desc}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </PanelFrame>
                </Sheet>
            )}
        </>
    );
}

function MoreLink({
    icon: Icon,
    label,
    onClick,
    active,
}: {
    icon?: LucideIcon;
    label: string;
    onClick: () => void;
    active?: boolean;
}) {
    return (
        <li>
            <button
                type="button"
                onClick={onClick}
                className={cx(
                    'flex min-h-12 w-full items-center gap-3 rounded-menu px-3 text-left text-body',
                    active
                        ? 'bg-navy font-semibold text-white'
                        : 'active:bg-latar',
                )}
            >
                {Icon ? (
                    <Icon
                        size={18}
                        aria-hidden
                        className={active ? 'text-white' : 'text-abu'}
                    />
                ) : (
                    <span className="w-4.5" />
                )}
                <span className="flex-1">{label}</span>
                <ChevronRight
                    size={16}
                    aria-hidden
                    className={active ? 'text-white' : 'text-abu'}
                />
            </button>
        </li>
    );
}

export function BottomNav() {
    const s = useStore();
    const [more, setMore] = useState(false);
    useEffect(() => {
        const open = () => setMore(true);
        window.addEventListener('open-more', open);
        return () => window.removeEventListener('open-more', open);
    }, []);
    const r = s.route;
    const items: {
        label: string;
        icon: LucideIcon;
        path?: string;
        active: boolean;
    }[] = [
        {
            label: 'Beranda',
            icon: House,
            path: '/dashboard',
            active: r === '/dashboard',
        },
        {
            label: 'Ruang',
            icon: CalendarDays,
            path: '/meeting-rooms',
            active: r.startsWith('/meeting-rooms'),
        },
        {
            label: 'Kendaraan',
            icon: Car,
            path: '/vehicles',
            active: r === '/vehicles',
        },
        {
            label: 'Lainnya',
            icon: Ellipsis,
            active:
                !['/dashboard', '/vehicles'].includes(r) &&
                !r.startsWith('/meeting-rooms'),
        },
    ];
    const go = (p: string) => {
        setMore(false);
        s.navigate(p);
    };
    const showOpsExtra = can(s.role, 'barang') || can(s.role, 'atk');
    return (
        <>
            <nav
                aria-label="Menu utama"
                className="border-garis fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-white pb-[env(safe-area-inset-bottom)]"
            >
                {items.map((it) => {
                    const Icon = it.icon;
                    return (
                        <button
                            key={it.label}
                            type="button"
                            aria-current={it.active ? 'page' : undefined}
                            onClick={() =>
                                it.path ? go(it.path) : setMore(true)
                            }
                            className="flex h-16 flex-col items-center justify-center gap-1"
                        >
                            <span
                                className={cx(
                                    'flex h-8 w-14 items-center justify-center rounded-menu transition-colors',
                                    it.active
                                        ? 'bg-navy text-white'
                                        : 'text-abu',
                                )}
                            >
                                <Icon size={20} aria-hidden />
                            </span>
                            <span
                                className={cx(
                                    'text-cap',
                                    it.active
                                        ? 'font-semibold text-navy'
                                        : 'text-abu',
                                )}
                            >
                                {it.label}
                            </span>
                        </button>
                    );
                })}
            </nav>
            {more && (
                <Sheet label="Menu lainnya" onClose={() => setMore(false)}>
                    <PanelFrame
                        title="Menu lainnya"
                        onClose={() => setMore(false)}
                    >
                        <div className="flex flex-col gap-5">
                            {s.me ? (
                                <div className="rounded-panel border-garis flex items-center justify-between gap-3 border p-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <Avatar name={s.me.name} size={40} />
                                        <div className="min-w-0">
                                            <p className="text-body font-semibold">
                                                {s.me.name}
                                            </p>
                                            <p className="text-cap text-abu">
                                                {s.me.employeeId} · {s.me.dept}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            s.logout();
                                            setMore(false);
                                            if (
                                                !isRouteAllowed(
                                                    'tamu',
                                                    s.route,
                                                    s.ops.meetingRoomAccess,
                                                )
                                            )
                                                s.navigate('/dashboard');
                                            s.toast(
                                                'info',
                                                'Anda telah keluar',
                                            );
                                        }}
                                        className="rounded-btn border-garis text-cap text-navy inline-flex h-10 items-center gap-1.5 border px-3 font-semibold"
                                    >
                                        <LogOut size={15} aria-hidden />
                                        Keluar
                                    </button>
                                </div>
                            ) : (
                                <div className="rounded-panel border-garis bg-latar flex items-center justify-between gap-3 border p-3">
                                    <div className="min-w-0">
                                        <p className="text-body font-semibold">
                                            Belum masuk
                                        </p>
                                        <p className="text-cap text-abu">
                                            {s.ops.meetingRoomAccess ===
                                            'public'
                                                ? 'Ruang Rapat terbuka langsung.'
                                                : s.ops.meetingRoomAccess ===
                                                    'qr-only'
                                                  ? 'Masuk untuk semua ruang, atau scan QR di pintu ruangan.'
                                                  : 'Masuk untuk mengakses layanan GA.'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => go('/sign-in')}
                                        className="rounded-btn bg-navy text-cap inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 font-semibold text-white"
                                    >
                                        <LogIn size={15} aria-hidden />
                                        Masuk
                                    </button>
                                </div>
                            )}
                            {showOpsExtra && (
                                <div>
                                    <p className="text-cap text-abu mb-1 px-1 font-semibold">
                                        Operasional GA
                                    </p>
                                    <ul className="flex flex-col gap-1">
                                        {can(s.role, 'atk') && (
                                            <MoreLink
                                                icon={ClipboardList}
                                                label="Inventori ATK"
                                                active={r === '/stationery'}
                                                onClick={() =>
                                                    go('/stationery')
                                                }
                                            />
                                        )}
                                        {can(s.role, 'barang') && (
                                            <MoreLink
                                                icon={ArrowLeftRight}
                                                label="Barang Masuk/Keluar"
                                                active={r === '/goods'}
                                                onClick={() => go('/goods')}
                                            />
                                        )}
                                    </ul>
                                </div>
                            )}
                            {can(s.role, 'kelola-ruang-rapat') && (
                                <div>
                                    <p className="text-cap text-abu mb-1 px-1 font-semibold">
                                        Ruang Rapat (Admin)
                                    </p>
                                    <ul className="flex flex-col gap-1">
                                        {RUANG_CHILDREN.slice(1).map((c) => (
                                            <MoreLink
                                                key={c.path}
                                                icon={CalendarDays}
                                                label={c.label}
                                                active={r === c.path}
                                                onClick={() => go(c.path)}
                                            />
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {can(s.role, 'administrasi') && (
                                <div>
                                    <p className="text-cap text-abu mb-1 px-1 font-semibold">
                                        Administrasi
                                    </p>
                                    <ul className="flex flex-col gap-1">
                                        {MASTER_CHILDREN.map((c) => (
                                            <MoreLink
                                                key={c.path}
                                                icon={Database}
                                                label={`Data Master: ${c.label}`}
                                                active={r === c.path}
                                                onClick={() => go(c.path)}
                                            />
                                        ))}
                                        <MoreLink
                                            icon={ChartColumn}
                                            label="Laporan"
                                            active={r === '/reports'}
                                            onClick={() => go('/reports')}
                                        />
                                        <MoreLink
                                            icon={Settings}
                                            label="Pengaturan Sistem"
                                            active={r === '/system-settings'}
                                            onClick={() =>
                                                go('/system-settings')
                                            }
                                        />
                                    </ul>
                                </div>
                            )}
                            <RoleSwitch onDone={() => setMore(false)} />
                        </div>
                    </PanelFrame>
                </Sheet>
            )}
        </>
    );
}

export function ShellFrame({
    desktop,
    crumbs,
    children,
}: {
    desktop: boolean;
    crumbs: string[];
    children: ReactNode;
}) {
    if (desktop)
        return (
            <div className="min-h-screen">
                <Sidebar />
                <div className="pl-58">
                    <TopBar crumbs={crumbs} />
                    <main className="px-6 py-6">{children}</main>
                </div>
            </div>
        );
    return (
        <div className="min-h-screen overflow-x-clip">
            <MobileHeader />
            <main className="px-4 pt-4 pb-[calc(88px+env(safe-area-inset-bottom))]">
                {children}
            </main>
            <BottomNav />
        </div>
    );
}
