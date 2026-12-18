import {
    ArrowLeftRight,
    ArrowRight,
    CalendarDays,
    CalendarPlus,
    Car,
    ChevronRight,
    ClipboardList,
} from 'lucide-react';
import { Button, Card, CardHeader, PageHeader } from '../components/ui';
import { can } from '../lib/access';
import { ALL_DAYS, groupRoomsByLocation, useStore } from '../lib/store';
import { DAY_NAMES, fmtRange } from '../lib/time';

function formatOpsSummary(
    days: number[],
    slots: { start: string; end: string }[],
) {
    const ordered = ALL_DAYS.filter((d) => days.includes(d));
    const dayText =
        ordered.length === 0
            ? 'Belum ada hari aktif'
            : ordered.length === 1
              ? DAY_NAMES[ordered[0]]
              : `${DAY_NAMES[ordered[0]]}–${DAY_NAMES[ordered[ordered.length - 1]]}`;
    const timeText =
        slots.length > 0
            ? fmtRange(slots[0].start, slots[slots.length - 1].end)
            : '';
    return timeText ? `${dayText} · ${timeText}` : dayText;
}

export default function Dashboard() {
    const s = useStore();
    const isGa = can(s.role, 'administrasi');
    const canSeeAllRooms = can(s.role, 'ruang-rapat', s.ops);
    const activeRooms = s.rooms.filter((r) => r.active);
    const roomGroups = groupRoomsByLocation(s.rooms);
    const opsSummary = formatOpsSummary(s.ops.days, s.ops.slots);

    const adminLinks = [
        {
            label: 'Data ruangan',
            desc:
                activeRooms.length === s.rooms.length
                    ? `${activeRooms.length} ruang aktif`
                    : `${activeRooms.length} dari ${s.rooms.length} ruang aktif`,
            path: '/meeting-rooms/rooms',
        },
        {
            label: 'Kelola jadwal',
            desc: 'Daftar & riwayat perubahan',
            path: '/meeting-rooms/bookings',
        },
        {
            label: 'Pengaturan rapat',
            desc: 'Prioritas, batas & jam operasional',
            path: '/meeting-rooms/settings',
        },
        {
            label: 'Laporan',
            desc: 'Rekap & ekspor CSV',
            path: '/reports',
        },
        {
            label: 'Data Master',
            desc: 'Divisi & akun pengguna',
            path: '/master/departments',
        },
    ];

    return (
        <div className="flex max-w-5xl flex-col gap-5">
            <PageHeader title="Dashboard" desc="PT Fuji Seat Indonesia" />

            {/* Layanan operasional */}
            <Card>
                <div className="divide-garis grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0">
                    <div className="flex flex-col justify-between gap-4 p-5">
                        <div>
                            <h2 className="text-panel flex items-center gap-2 font-semibold">
                                <CalendarDays
                                    size={18}
                                    className="text-abu"
                                    aria-hidden
                                />
                                Ruang Rapat
                            </h2>
                            <p className="text-cap text-abu mt-1.5">
                                {s.role === 'tamu' &&
                                s.ops.meetingRoomAccess === 'qr-only'
                                    ? 'Masuk untuk mengakses semua ruangan lintas lokasi, atau scan kode QR di depan ruang rapat untuk langsung menjadwalkan di area tersebut.'
                                    : s.ops.meetingRoomAccess === 'public'
                                      ? 'Cek ketersediaan jadwal mingguan dan catat penggunaan ruang rapat tanpa perlu masuk.'
                                      : 'Cek ketersediaan jadwal mingguan dan catat penggunaan ruang rapat.'}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant="primary"
                                icon={CalendarPlus}
                                onClick={() =>
                                    s.navigate('/meeting-rooms', {
                                        openNew: true,
                                    })
                                }
                            >
                                Jadwalkan ruang
                            </Button>
                            <Button
                                onClick={() => s.navigate('/meeting-rooms')}
                            >
                                Buka jadwal
                            </Button>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5">
                        <div>
                            <h2 className="text-panel flex items-center gap-2 font-semibold">
                                <Car
                                    size={18}
                                    className="text-abu"
                                    aria-hidden
                                />
                                Kendaraan Operasional
                            </h2>
                            <p className="text-cap text-abu mt-1.5">
                                Pengajuan dan jadwal penggunaan kendaraan dinas
                                perusahaan.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button onClick={() => s.navigate('/vehicles')}>
                                Buka Kendaraan Operasional
                            </Button>
                        </div>
                    </div>
                </div>

                {isGa && (
                    <div className="border-garis divide-garis grid divide-y border-t md:grid-cols-2 md:divide-x md:divide-y-0">
                        <div className="flex items-center justify-between gap-4 px-5 py-4">
                            <div className="min-w-0">
                                <h2 className="text-body flex items-center gap-2 font-semibold">
                                    <ClipboardList
                                        size={17}
                                        className="text-abu"
                                        aria-hidden
                                    />
                                    Inventori ATK
                                </h2>
                                <p className="text-cap text-abu mt-0.5">
                                    Pencatatan stok dan permintaan alat tulis
                                    kantor.
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => s.navigate('/stationery')}
                                className="px-3"
                            >
                                Buka <ArrowRight size={15} aria-hidden />
                            </Button>
                        </div>

                        <div className="flex items-center justify-between gap-4 px-5 py-4">
                            <div className="min-w-0">
                                <h2 className="text-body flex items-center gap-2 font-semibold">
                                    <ArrowLeftRight
                                        size={17}
                                        className="text-abu"
                                        aria-hidden
                                    />
                                    Barang Masuk/Keluar
                                </h2>
                                <p className="text-cap text-abu mt-0.5">
                                    Pencatatan arus barang masuk dan keluar area
                                    pabrik.
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => s.navigate('/goods')}
                                className="px-3"
                            >
                                Buka <ArrowRight size={15} aria-hidden />
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            {/* Daftar ruang rapat per lokasi (tampil bila punya akses seluruh ruangan) */}
            {canSeeAllRooms && roomGroups.length > 0 && (
                <Card>
                    <CardHeader
                        title="Daftar ruang rapat"
                        desc={`Jam operasional: ${opsSummary}`}
                        actions={
                            <Button
                                variant="ghost"
                                onClick={() => s.navigate('/meeting-rooms')}
                                className="h-9 px-3"
                            >
                                Lihat jadwal{' '}
                                <ArrowRight size={15} aria-hidden />
                            </Button>
                        }
                    />
                    <div className="divide-garis divide-y">
                        {roomGroups.map((group) => (
                            <div
                                key={group.location}
                                className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-6"
                            >
                                <p className="text-cap text-abu w-28 shrink-0 font-semibold">
                                    {group.location}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {group.rooms.map((r) => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() =>
                                                s.navigate('/meeting-rooms', {
                                                    roomId: r.id,
                                                })
                                            }
                                            className={
                                                r.active
                                                    ? 'rounded-btn border-garis text-body text-navy hover:border-abu/60 hover:bg-latar inline-flex h-9 items-center gap-1.5 border bg-white px-3 font-medium transition-colors'
                                                    : 'rounded-btn border-garis bg-latar/60 text-body text-abu hover:border-abu/60 hover:text-navy inline-flex h-9 items-center gap-1.5 border border-dashed px-3 font-medium transition-colors'
                                            }
                                        >
                                            <span>{r.name}</span>
                                            {!r.active && (
                                                <span className="text-cap">
                                                    · Nonaktif
                                                </span>
                                            )}
                                            <ChevronRight
                                                size={14}
                                                className="text-abu"
                                                aria-hidden
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Administrasi khusus Admin GA */}
            {isGa && (
                <Card>
                    <CardHeader title="Administrasi GA" />
                    <ul className="divide-garis divide-y">
                        {adminLinks.map((item) => (
                            <li key={item.path}>
                                <button
                                    type="button"
                                    onClick={() => s.navigate(item.path)}
                                    className="hover:bg-latar flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors"
                                >
                                    <span className="min-w-0">
                                        <span className="text-body block font-semibold">
                                            {item.label}
                                        </span>
                                        <span className="text-cap text-abu block">
                                            {item.desc}
                                        </span>
                                    </span>
                                    <ChevronRight
                                        size={16}
                                        className="text-abu shrink-0"
                                        aria-hidden
                                    />
                                </button>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
        </div>
    );
}
