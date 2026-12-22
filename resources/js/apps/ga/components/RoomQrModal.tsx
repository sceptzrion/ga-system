import { useEffect, useState } from 'react';
import {
    Check,
    Copy,
    Download,
    ExternalLink,
    Printer,
    RefreshCw,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useStore, type Room } from '../lib/store';
import { Dialog } from './Panels';
import { Button, GenAffWordmark, Message } from './ui';

export function roomQrUrl(token: string) {
    if (typeof window === 'undefined') return `/qr/${token}`;
    return `${window.location.origin}/qr/${token}`;
}

function slugify(s: string) {
    return s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

async function renderPosterDataUrl(
    room: Room,
    qrDataUrl: string,
    sameLocCount: number,
): Promise<string> {
    const W = 900;
    const H = 1220;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return qrDataUrl;

    // Latar putih bersih dengan bingkai tipis
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#E3E8ED';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // Garis aksen navy di bagian atas
    ctx.fillStyle = '#203449';
    ctx.fillRect(28, 28, W - 56, 14);

    // Logo perusahaan (tengah atas)
    const loadImg = (src: string) =>
        new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });

    const [logoImg, qrImg] = await Promise.all([
        loadImg('/logo-fuji-seat.png'),
        loadImg(qrDataUrl),
    ]);

    if (logoImg) {
        const size = 90;
        ctx.drawImage(logoImg, (W - size) / 2, 74, size, size);
    }

    // Wordmark 2 nada (Outfit) + nama perusahaan
    ctx.font = '700 40px "Outfit", "Source Sans 3", system-ui, sans-serif';
    const wGen = ctx.measureText('Gen').width;
    const wAff = ctx.measureText('Aff').width;
    const startX = (W - (wGen + wAff)) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#000000';
    ctx.fillText('Gen', startX, 212);
    ctx.fillStyle = '#4F6D8A';
    ctx.fillText('Aff', startX + wGen, 212);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#5F6E7E';
    ctx.font = '600 22px "Source Sans 3", system-ui, sans-serif';
    ctx.fillText('PT Fuji Seat Indonesia', W / 2, 244);

    // Nama ruangan & lokasi
    ctx.fillStyle = '#203449';
    ctx.font = '700 52px "Source Sans 3", system-ui, sans-serif';
    ctx.fillText(room.name, W / 2, 314);

    ctx.fillStyle = '#5F6E7E';
    ctx.font = '600 28px "Source Sans 3", system-ui, sans-serif';
    ctx.fillText(`Lokasi: ${room.location}`, W / 2, 358);

    // Kotak QR
    const qrBox = 520;
    const qrX = (W - qrBox) / 2;
    const qrY = 396;
    ctx.strokeStyle = '#E3E8ED';
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX, qrY, qrBox, qrBox);
    if (qrImg) {
        ctx.drawImage(qrImg, qrX + 24, qrY + 24, qrBox - 48, qrBox - 48);
    }

    // Petunjuk scan
    ctx.fillStyle = '#203449';
    ctx.font = '700 32px "Source Sans 3", system-ui, sans-serif';
    ctx.fillText('Scan untuk Jadwal Ruang Rapat', W / 2, 994);

    ctx.fillStyle = '#5F6E7E';
    ctx.font = '400 25px "Source Sans 3", system-ui, sans-serif';
    const sub =
        sameLocCount > 1
            ? `Cek & jadwalkan ${room.name} serta ruang lain di area ${room.location}.`
            : `Cek ketersediaan dan jadwalkan ${room.name} langsung tanpa login.`;
    ctx.fillText(sub, W / 2, 1040);

    // Catatan kaki kecil
    ctx.fillStyle = '#5F6E7E';
    ctx.font = '400 20px "Source Sans 3", system-ui, sans-serif';
    ctx.fillText(
        `Kode: ${room.qrToken} · General Affairs Plant KIIC`,
        W / 2,
        1140,
    );

    return canvas.toDataURL('image/png');
}

export function RoomQrModal({
    room,
    onClose,
}: {
    room: Room;
    onClose: () => void;
}) {
    const s = useStore();
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [confirmRotate, setConfirmRotate] = useState(false);

    const url = roomQrUrl(room.qrToken);
    const sameLocCount = s.rooms.filter(
        (r) =>
            r.location.trim().toLowerCase() ===
            room.location.trim().toLowerCase(),
    ).length;

    useEffect(() => {
        let alive = true;
        QRCode.toDataURL(url, {
            width: 512,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: { dark: '#203449', light: '#ffffff' },
        })
            .then((data) => {
                if (alive) setQrDataUrl(data);
            })
            .catch(() => {
                if (alive) setQrDataUrl('');
            });
        return () => {
            alive = false;
        };
    }, [url]);

    async function copyUrl() {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            s.toast('ok', 'Tautan QR disalin', room.name);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            s.toast('err', 'Gagal menyalin tautan');
        }
    }

    async function downloadPoster() {
        if (!qrDataUrl) return;
        const poster = await renderPosterDataUrl(room, qrDataUrl, sameLocCount);
        const a = document.createElement('a');
        a.href = poster;
        a.download = `qr-${slugify(room.location)}-${slugify(room.name)}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        s.toast('ok', 'Poster QR diunduh', `${room.name} (${room.location})`);
    }

    async function printPoster() {
        if (!qrDataUrl) return;
        const poster = await renderPosterDataUrl(room, qrDataUrl, sameLocCount);
        const w = window.open('', '_blank', 'width=720,height=920');
        if (!w) {
            s.toast(
                'err',
                'Popup cetak diblokir browser',
                'Gunakan Unduh PNG lalu cetak gambarnya.',
            );
            return;
        }
        w.document.write(
            `<!doctype html><html lang="id"><head><title>QR ${room.name}</title><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff}img{max-width:100%;max-height:96vh;object-fit:contain}@media print{img{width:14cm;height:auto}}</style></head><body><img src="${poster}" alt="QR ${room.name}" /></body></html>`,
        );
        w.document.close();
        w.focus();
        window.setTimeout(() => w.print(), 250);
    }

    function rotateToken() {
        s.regenerateRoomQrToken(room.id);
        setConfirmRotate(false);
        s.toast(
            'ok',
            'Kode QR diperbarui',
            `Tautan lama untuk ${room.name} sudah tidak berlaku. Cetak ulang poster QR.`,
        );
    }

    return (
        <Dialog
            title={`Kode QR · ${room.name}`}
            onClose={onClose}
            wide
            footer={
                <>
                    <Button onClick={onClose}>Tutup</Button>
                    <Button
                        icon={Printer}
                        disabled={!qrDataUrl}
                        onClick={printPoster}
                    >
                        Cetak
                    </Button>
                    <Button
                        variant="primary"
                        icon={Download}
                        disabled={!qrDataUrl}
                        onClick={downloadPoster}
                    >
                        Unduh Poster PNG
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-4">
                <div className="border-garis rounded-panel flex flex-col items-center border bg-white px-5 py-5 text-center">
                    <img
                        src="/logo-fuji-seat.png"
                        alt="Logo PT Fuji Seat Indonesia"
                        className="mb-1.5 size-9 object-contain"
                    />
                    <GenAffWordmark size="sm" className="mb-1" />
                    <p className="text-panel font-bold">{room.name}</p>
                    <p className="text-cap text-abu mb-3">
                        Lokasi: {room.location}
                        {sameLocCount > 1
                            ? ` (${sameLocCount} ruang di area ini)`
                            : ''}
                    </p>
                    <div className="border-garis rounded-btn border bg-white p-2">
                        {qrDataUrl ? (
                            <img
                                src={qrDataUrl}
                                alt={`Kode QR ${room.name}`}
                                className="size-48"
                            />
                        ) : (
                            <div className="bg-latar text-cap text-abu flex size-48 items-center justify-center">
                                Membuat QR...
                            </div>
                        )}
                    </div>
                    <p className="text-cap text-abu mt-3 max-w-xs">
                        Scan untuk langsung melihat dan menjadwalkan{' '}
                        <span className="text-navy font-semibold">
                            {room.name}
                        </span>
                        {sameLocCount > 1
                            ? ` serta ruang lain di area ${room.location}.`
                            : '.'}
                    </p>
                </div>

                <div>
                    <p className="text-cap text-navy mb-1 font-semibold">
                        Tautan QR ruangan
                    </p>
                    <div className="flex items-center gap-2">
                        <code className="border-garis bg-latar text-cap text-navy rounded-btn block min-w-0 flex-1 truncate border px-3 py-2.5">
                            {url}
                        </code>
                        <Button
                            iconOnly
                            icon={copied ? Check : Copy}
                            aria-label="Salin tautan QR"
                            title="Salin tautan"
                            onClick={copyUrl}
                        />
                        <Button
                            iconOnly
                            icon={ExternalLink}
                            aria-label="Buka pratinjau halaman QR"
                            title="Buka halaman QR"
                            onClick={() => {
                                onClose();
                                s.navigate(`/qr/${room.qrToken}`);
                            }}
                        />
                    </div>
                    <p className="text-cap text-abu mt-1">
                        Token acak statis dipakai agar tautan ruangan lain tidak
                        mudah ditebak.
                    </p>
                </div>

                <div className="border-garis border-t pt-4">
                    {!confirmRotate ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-body font-semibold">
                                    Perbarui kode QR
                                </p>
                                <p className="text-cap text-abu">
                                    Gunakan bila tautan lama terlanjur tersebar
                                    dan ingin dinonaktifkan.
                                </p>
                            </div>
                            <Button
                                icon={RefreshCw}
                                onClick={() => setConfirmRotate(true)}
                            >
                                Perbarui kode
                            </Button>
                        </div>
                    ) : (
                        <Message
                            tone="wait"
                            title="Perbarui kode QR ruangan ini?"
                        >
                            <p className="mt-0.5">
                                Kode QR dan tautan lama akan langsung tidak
                                berlaku. Pastikan poster QR di pintu{' '}
                                <span className="font-semibold">
                                    {room.name}
                                </span>{' '}
                                dicetak ulang.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Button
                                    variant="primary"
                                    onClick={rotateToken}
                                    className="h-9 px-3"
                                >
                                    Ya, perbarui kode
                                </Button>
                                <Button
                                    onClick={() => setConfirmRotate(false)}
                                    className="h-9 px-3"
                                >
                                    Batal
                                </Button>
                            </div>
                        </Message>
                    )}
                </div>
            </div>
        </Dialog>
    );
}
