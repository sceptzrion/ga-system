import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useEscape } from '../lib/hooks';
import { cx } from './ui';

/** Header + scrolling body + footer, used inside every panel container. */
export function PanelFrame({
    title,
    desc,
    onClose,
    footer,
    children,
}: {
    title: string;
    desc?: ReactNode;
    onClose: () => void;
    footer?: ReactNode;
    children: ReactNode;
}) {
    return (
        <>
            <div className="border-garis flex shrink-0 items-start justify-between gap-3 border-b py-3 pr-2 pl-5">
                <div className="min-w-0 pt-2">
                    <h2 className="text-panel font-semibold">{title}</h2>
                    {desc && <p className="text-cap text-abu">{desc}</p>}
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup panel"
                    className="rounded-btn text-abu hover:bg-latar hover:text-navy flex size-11 shrink-0 items-center justify-center"
                >
                    <X size={20} aria-hidden />
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                {children}
            </div>
            {footer && (
                <div className="border-garis flex shrink-0 flex-wrap gap-2 border-t px-5 py-4">
                    {footer}
                </div>
            )}
        </>
    );
}

/** Inline right column beside the schedule table (does not cover it). */
export function SideColumn({
    children,
    label,
}: {
    children: ReactNode;
    label: string;
}) {
    return (
        <aside
            aria-label={label}
            className="animate-panel-in rounded-panel border-garis shadow-panel sticky top-[76px] flex max-h-[calc(100vh-92px)] w-[360px] shrink-0 flex-col border bg-white"
        >
            {children}
        </aside>
    );
}

/** Right drawer under the top bar, used by admin pages on desktop. */
export function Drawer({
    children,
    onClose,
    label,
}: {
    children: ReactNode;
    onClose: () => void;
    label: string;
}) {
    useEscape(onClose);
    return (
        <aside
            role="dialog"
            aria-label={label}
            className="animate-drawer-in border-garis fixed top-[60px] right-0 bottom-0 z-40 flex w-[420px] flex-col border-l bg-white shadow-[0_0_0_1px_rgba(32,52,73,.02),-8px_0_24px_rgba(32,52,73,.08)]"
        >
            {children}
        </aside>
    );
}

function useBodyLock() {
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prev;
        };
    }, []);
}

/** Bottom sheet for phones. */
export function Sheet({
    children,
    onClose,
    label,
}: {
    children: ReactNode;
    onClose: () => void;
    label: string;
}) {
    useEscape(onClose);
    useBodyLock();
    return (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
            <div
                className="animate-fade-in bg-navy/40 absolute inset-0"
                onClick={onClose}
                aria-hidden
            />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={label}
                className="animate-sheet-up rounded-t-panel shadow-float relative flex max-h-[92dvh] flex-col bg-white pb-[env(safe-area-inset-bottom)]"
            >
                <div className="flex justify-center pt-2" aria-hidden>
                    <span className="bg-garis h-1 w-10 rounded-full" />
                </div>
                {children}
            </div>
        </div>
    );
}

export function Dialog({
    title,
    children,
    footer,
    onClose,
    wide,
}: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
    wide?: boolean;
}) {
    useEscape(onClose);
    useBodyLock();
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        ref.current?.focus();
    }, []);
    return (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
            <div
                className="animate-fade-in bg-navy/40 absolute inset-0"
                onClick={onClose}
                aria-hidden
            />
            <div
                ref={ref}
                tabIndex={-1}
                role="alertdialog"
                aria-modal="true"
                aria-label={title}
                className={cx(
                    'relative flex max-h-[88dvh] w-full animate-fade-in flex-col rounded-panel border border-garis bg-white shadow-float outline-none',
                    wide ? 'max-w-[560px]' : 'max-w-[460px]',
                )}
            >
                <div className="flex items-start justify-between gap-3 py-3 pr-2 pl-5">
                    <h2 className="text-panel pt-2 font-semibold">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup"
                        className="rounded-btn text-abu hover:bg-latar hover:text-navy flex size-11 shrink-0 items-center justify-center"
                    >
                        <X size={20} aria-hidden />
                    </button>
                </div>
                <div className="text-body min-h-0 flex-1 overflow-y-auto px-5 pb-4">
                    {children}
                </div>
                <div className="border-garis flex flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:justify-end">
                    {footer}
                </div>
            </div>
        </div>
    );
}
