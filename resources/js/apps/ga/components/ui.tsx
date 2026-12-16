import {
    forwardRef,
    useEffect,
    useId,
    useRef,
    useState,
    type ButtonHTMLAttributes,
    type InputHTMLAttributes,
    type ReactNode,
    type SelectHTMLAttributes,
    type TextareaHTMLAttributes,
} from 'react';
import {
    ChevronDown,
    CircleAlert,
    CircleCheck,
    Ellipsis,
    Info,
    TriangleAlert,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useStore } from '../lib/store';

export const cx = (...c: (string | false | null | undefined)[]) =>
    c.filter(Boolean).join(' ');

// ---------- Buttons ----------

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    icon?: LucideIcon;
    iconOnly?: boolean;
}

const VARIANTS: Record<Variant, string> = {
    primary:
        'bg-navy text-white shadow-raise hover:bg-navy/90 active:shadow-none',
    secondary:
        'bg-white text-navy border border-garis hover:border-abu/50 hover:bg-latar',
    ghost: 'text-navy hover:bg-latar',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    function Button(
        {
            variant = 'secondary',
            icon: Icon,
            iconOnly,
            className,
            children,
            type = 'button',
            ...rest
        },
        ref,
    ) {
        return (
            <button
                ref={ref}
                type={type}
                className={cx(
                    'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-btn text-body font-semibold whitespace-nowrap transition-[background-color,border-color,box-shadow,color] duration-150 disabled:pointer-events-none disabled:opacity-45',
                    iconOnly ? 'w-11' : 'px-4',
                    VARIANTS[variant],
                    className,
                )}
                {...rest}
            >
                {Icon && <Icon size={18} aria-hidden />}
                {children}
            </button>
        );
    },
);

// ---------- Form controls ----------

export const inputCls =
    'h-11 w-full min-w-0 rounded-btn border border-abu/60 bg-white px-3 text-body text-navy outline-none transition-[border-color,box-shadow] placeholder:text-abu/75 focus:border-navy focus:ring-3 focus:ring-navy/12 read-only:border-garis read-only:bg-latar read-only:text-abu read-only:focus:ring-0 disabled:bg-latar disabled:text-abu';

export const Input = forwardRef<
    HTMLInputElement,
    InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function Input({ className, invalid, ...rest }, ref) {
    return (
        <input
            ref={ref}
            aria-invalid={invalid || undefined}
            className={cx(
                inputCls,
                invalid && 'border-err focus:border-err',
                className,
            )}
            {...rest}
        />
    );
});

export const Textarea = forwardRef<
    HTMLTextAreaElement,
    TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, ...rest }, ref) {
    return (
        <textarea
            ref={ref}
            aria-invalid={invalid || undefined}
            className={cx(
                inputCls,
                'h-auto min-h-[88px] resize-y py-2',
                invalid && 'border-err focus:border-err',
                className,
            )}
            {...rest}
        />
    );
});

export function Select({
    className,
    invalid,
    children,
    ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
    return (
        <div className={cx('relative min-w-0', className)}>
            <select
                aria-invalid={invalid || undefined}
                className={cx(
                    inputCls,
                    'cursor-pointer appearance-none pr-10',
                    invalid && 'border-err focus:border-err',
                )}
                {...rest}
            >
                {children}
            </select>
            <ChevronDown
                size={18}
                aria-hidden
                className="text-abu pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
            />
        </div>
    );
}

export function Field({
    label,
    htmlFor,
    optional,
    required,
    hint,
    error,
    children,
    className,
}: {
    label: string;
    htmlFor?: string;
    optional?: boolean;
    required?: boolean;
    hint?: ReactNode;
    error?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cx('flex min-w-0 flex-col gap-1', className)}>
            <label
                htmlFor={htmlFor}
                className="text-cap text-navy font-semibold"
            >
                {label}
                {required && (
                    <span className="text-abu font-normal"> · wajib</span>
                )}
                {optional && (
                    <span className="text-abu font-normal"> · opsional</span>
                )}
            </label>
            {children}
            {error ? (
                <p
                    className="text-cap text-err flex items-start gap-1"
                    role="alert"
                >
                    <CircleAlert
                        size={14}
                        className="mt-0.5 shrink-0"
                        aria-hidden
                    />
                    {error}
                </p>
            ) : hint ? (
                <p className="text-cap text-abu">{hint}</p>
            ) : null}
        </div>
    );
}

export function Checkbox({
    checked,
    onChange,
    label,
    desc,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    desc?: string;
}) {
    const id = useId();
    return (
        <label
            htmlFor={id}
            className="flex min-h-11 cursor-pointer items-start gap-3 py-2"
        >
            <input
                id={id}
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="accent-navy mt-0.5 size-5 shrink-0 cursor-pointer"
            />
            <span className="min-w-0">
                <span className="text-body block font-semibold">{label}</span>
                {desc && (
                    <span className="text-cap text-abu block">{desc}</span>
                )}
            </span>
        </label>
    );
}

// ---------- Status ----------

export type Tone = 'ok' | 'wait' | 'err' | 'neutral';

const TONES: Record<Tone, string> = {
    ok: 'bg-ok-bg text-ok',
    wait: 'bg-wait-bg text-wait',
    err: 'bg-err-bg text-err',
    neutral: 'bg-latar text-navy border border-garis',
};

export function StatusLabel({
    tone,
    children,
    className,
}: {
    tone: Tone;
    children: ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cx(
                'inline-flex h-6 shrink-0 items-center rounded-block px-2 text-cap font-semibold whitespace-nowrap',
                TONES[tone],
                className,
            )}
        >
            {children}
        </span>
    );
}

const MSG_ICON: Record<Tone, LucideIcon> = {
    ok: CircleCheck,
    wait: TriangleAlert,
    err: CircleAlert,
    neutral: Info,
};

export function Message({
    tone,
    title,
    children,
    className,
}: {
    tone: Tone;
    title?: string;
    children?: ReactNode;
    className?: string;
}) {
    const Icon = MSG_ICON[tone];
    return (
        <div
            role={tone === 'err' ? 'alert' : 'status'}
            className={cx(
                'flex gap-3 rounded-btn p-3',
                TONES[tone],
                tone === 'neutral' && 'border-0',
                className,
            )}
        >
            <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
            <div className="text-cap min-w-0 flex-1">
                {title && <p className="text-body font-semibold">{title}</p>}
                {children}
            </div>
        </div>
    );
}

// ---------- Layout ----------

export function Card({
    className,
    children,
    as = 'section',
}: {
    className?: string;
    children: ReactNode;
    as?: 'section' | 'div';
}) {
    const Tag = as;
    return (
        <Tag
            className={cx(
                'rounded-panel border border-garis bg-white shadow-panel',
                className,
            )}
        >
            {children}
        </Tag>
    );
}

export function CardHeader({
    title,
    desc,
    actions,
    className,
}: {
    title: string;
    desc?: ReactNode;
    actions?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cx(
                'flex flex-wrap items-center justify-between gap-3 border-b border-garis px-5 py-4',
                className,
            )}
        >
            <div className="min-w-0">
                <h2 className="text-panel font-semibold">{title}</h2>
                {desc && <p className="text-cap text-abu">{desc}</p>}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}

export function PageHeader({
    title,
    desc,
    actions,
}: {
    title: string;
    desc?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
                <h1 className="text-page font-bold">{title}</h1>
                {desc && <p className="text-body text-abu mt-1">{desc}</p>}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}

export function EmptyState({
    icon: Icon,
    title,
    desc,
    action,
}: {
    icon: LucideIcon;
    title: string;
    desc?: ReactNode;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center gap-1 px-6 py-12 text-center">
            <span className="rounded-panel border-garis bg-latar text-abu mb-3 flex size-12 items-center justify-center border">
                <Icon size={22} aria-hidden />
            </span>
            <p className="text-body font-semibold">{title}</p>
            {desc && <p className="text-cap text-abu max-w-sm">{desc}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
    className,
}: {
    value: T;
    options: { value: T; label: string }[];
    onChange: (v: T) => void;
    label: string;
    className?: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={cx(
                'inline-flex rounded-btn bg-white shadow-[inset_0_0_0_1px_var(--color-garis)]',
                className,
            )}
        >
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={cx(
                        'h-11 min-w-0 flex-1 rounded-btn px-3 text-cap font-semibold whitespace-nowrap transition-colors',
                        value === o.value
                            ? 'bg-navy text-white'
                            : 'text-abu hover:bg-latar hover:text-navy',
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
    const initials = name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join('');
    return (
        <span
            aria-hidden
            style={{ width: size, height: size }}
            className="bg-navy text-cap inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
        >
            {initials}
        </span>
    );
}

// ---------- Toasts ----------

export function RowMenu({
    label,
    items,
}: {
    label: string;
    items: { label: string; icon: LucideIcon; onClick: () => void }[];
}) {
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
    return (
        <div ref={ref} className="relative inline-block">
            <Button
                variant="ghost"
                iconOnly
                icon={Ellipsis}
                aria-label={label}
                title={label}
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => setOpen(!open)}
            />
            {open && (
                <div
                    role="menu"
                    className="animate-fade-in rounded-panel border-garis shadow-panel absolute top-12 right-0 z-30 w-[232px] border bg-white p-1 text-left"
                >
                    {items.map((it) => (
                        <button
                            key={it.label}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                it.onClick();
                            }}
                            className="rounded-menu text-body text-navy hover:bg-latar flex h-11 w-full items-center gap-3 px-3"
                        >
                            <it.icon
                                size={18}
                                className="text-abu"
                                aria-hidden
                            />
                            {it.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export const th = 'px-4 py-3 text-cap font-semibold text-abu whitespace-nowrap';
export const td = 'px-4 py-3 align-top';

export const muted = (v: ReactNode, empty = 'Belum diisi') =>
    v === null || v === undefined || v === '' ? (
        <span className="text-abu">{empty}</span>
    ) : (
        v
    );

export function Toasts({ mobile }: { mobile?: boolean }) {
    const { toasts, dismissToast } = useStore();
    return (
        <div
            aria-live="polite"
            className={cx(
                'pointer-events-none fixed z-[70] flex flex-col gap-2',
                mobile
                    ? 'inset-x-4 top-[68px]'
                    : 'top-[72px] right-6 w-[360px]',
            )}
        >
            {toasts.map((t) => {
                const tone: Tone =
                    t.kind === 'ok'
                        ? 'ok'
                        : t.kind === 'err'
                          ? 'err'
                          : 'neutral';
                const Icon = MSG_ICON[tone];
                return (
                    <div
                        key={t.id}
                        className={cx(
                            'pointer-events-auto flex animate-toast-in items-start gap-3 rounded-panel border p-3 shadow-panel',
                            tone === 'ok' && 'border-ok/15 bg-ok-bg text-ok',
                            tone === 'err' &&
                                'border-err/15 bg-err-bg text-err',
                            tone === 'neutral' &&
                                'border-garis bg-white text-navy',
                        )}
                    >
                        <Icon
                            size={20}
                            className="mt-0.5 shrink-0"
                            aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                            <p className="text-body font-semibold">{t.title}</p>
                            {t.desc && (
                                <p className="text-cap opacity-90">{t.desc}</p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => dismissToast(t.id)}
                            aria-label="Tutup pesan"
                            className="rounded-btn -m-2 flex size-11 shrink-0 items-center justify-center opacity-70 hover:opacity-100"
                        >
                            <X size={16} aria-hidden />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
