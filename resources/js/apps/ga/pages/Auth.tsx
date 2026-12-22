import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import {
    Button,
    Card,
    cx,
    Field,
    GenAffWordmark,
    Input,
    Message,
    Select,
} from '../components/ui';
import { PERSONA, useStore } from '../lib/store';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthShell({
    title,
    wide,
    children,
    footer,
}: {
    title: string;
    wide?: boolean;
    children: ReactNode;
    footer: ReactNode;
}) {
    const s = useStore();
    return (
        <div className="bg-latar flex min-h-screen flex-col items-center justify-center px-4 py-10">
            <div
                className={cx(
                    'w-full',
                    wide ? 'max-w-[440px]' : 'max-w-[400px]',
                )}
            >
                <Card className="p-6 sm:p-8">
                    <div className="border-garis mb-5 flex flex-col items-center border-b pb-5 text-center">
                        <button
                            type="button"
                            onClick={() => s.navigate('/dashboard')}
                            aria-label="Kembali ke Beranda GenAff"
                            className="rounded-btn mb-3"
                        >
                            <img
                                src="/logo-fuji-seat.png"
                                alt="Logo PT Fuji Seat Indonesia"
                                className="size-14 object-contain"
                            />
                        </button>
                        <GenAffWordmark size="lg" />
                        <p className="text-cap text-abu mt-1">
                            PT Fuji Seat Indonesia
                        </p>
                    </div>
                    <h1 className="text-panel mb-4 text-center font-bold">
                        {title}
                    </h1>
                    {children}
                </Card>

                <div className="text-cap text-abu mt-4 flex flex-col items-center gap-2 text-center">
                    {footer}
                    <button
                        type="button"
                        onClick={() => s.navigate('/dashboard')}
                        className="text-abu hover:text-navy inline-flex items-center gap-1.5 transition-colors"
                    >
                        <ArrowLeft size={14} aria-hidden />
                        Kembali ke Dashboard
                    </button>
                </div>
            </div>
        </div>
    );
}

function PasswordInput({
    id,
    value,
    invalid,
    placeholder,
    autoComplete,
    onChange,
}: {
    id: string;
    value: string;
    invalid?: boolean;
    placeholder?: string;
    autoComplete?: string;
    onChange: (v: string) => void;
}) {
    const [show, setShow] = useState(false);
    return (
        <div className="relative">
            <Input
                id={id}
                type={show ? 'text' : 'password'}
                value={value}
                invalid={invalid}
                placeholder={placeholder}
                autoComplete={autoComplete}
                onChange={(e) => onChange(e.target.value)}
                className="pr-11"
            />
            <button
                type="button"
                aria-label={
                    show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                }
                onClick={() => setShow((v) => !v)}
                className="text-abu hover:text-navy rounded-btn absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center"
            >
                {show ? (
                    <EyeOff size={18} aria-hidden />
                ) : (
                    <Eye size={18} aria-hidden />
                )}
            </button>
        </div>
    );
}

export function SignInPage() {
    const s = useStore();
    const [redirectTo] = useState(() => s.intent?.redirectTo ?? '/dashboard');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [err, setErr] = useState('');

    useEffect(() => {
        if (s.intent?.redirectTo) s.clearIntent();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const empDemo = s.userOf(PERSONA.user);
    const admDemo = s.userOf(PERSONA.admin);

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (!email.trim() || !password) {
            setErr('Isi email dan kata sandi terlebih dahulu.');
            return;
        }
        const res = s.login(email, password);
        if (!res.ok) {
            setErr(res.error);
            return;
        }
        setErr('');
        s.toast(
            'ok',
            `Selamat datang, ${res.user.name.split(' ')[0]}`,
            `${res.user.dept} · ${res.user.role === 'admin' ? 'Admin' : 'User'}`,
        );
        s.navigate(redirectTo);
    }

    return (
        <AuthShell
            title="Masuk"
            footer={
                <p>
                    Belum punya akun?{' '}
                    <button
                        type="button"
                        onClick={() => s.navigate('/sign-up', { redirectTo })}
                        className="text-navy font-semibold underline-offset-2 hover:underline"
                    >
                        Daftar akun
                    </button>
                </p>
            }
        >
            <form className="flex flex-col gap-4" onSubmit={submit}>
                {err && <Message tone="err">{err}</Message>}

                <Field label="Email" htmlFor="si-email" required>
                    <Input
                        id="si-email"
                        type="email"
                        autoFocus
                        autoComplete="email"
                        value={email}
                        invalid={!!err}
                        placeholder="nama@fujiseat.co.id"
                        onChange={(e) => {
                            setEmail(e.target.value);
                            if (err) setErr('');
                        }}
                    />
                </Field>

                <Field label="Kata sandi" htmlFor="si-pass" required>
                    <PasswordInput
                        id="si-pass"
                        value={password}
                        invalid={!!err}
                        autoComplete="current-password"
                        placeholder="Masukkan kata sandi"
                        onChange={(v) => {
                            setPassword(v);
                            if (err) setErr('');
                        }}
                    />
                </Field>

                <Button type="submit" variant="primary" className="mt-1 w-full">
                    Masuk
                </Button>
            </form>

            {(empDemo || admDemo) && (
                <div className="border-garis text-cap text-abu mt-6 border-t pt-4 text-center">
                    <span>Akun contoh: </span>
                    {empDemo && (
                        <button
                            type="button"
                            onClick={() => {
                                setEmail(empDemo.email);
                                setPassword(empDemo.password);
                                setErr('');
                            }}
                            className="text-navy font-semibold underline-offset-2 hover:underline"
                        >
                            User
                        </button>
                    )}
                    {empDemo && admDemo && <span className="mx-1.5">·</span>}
                    {admDemo && (
                        <button
                            type="button"
                            onClick={() => {
                                setEmail(admDemo.email);
                                setPassword(admDemo.password);
                                setErr('');
                            }}
                            className="text-navy font-semibold underline-offset-2 hover:underline"
                        >
                            Admin
                        </button>
                    )}
                </div>
            )}
        </AuthShell>
    );
}

export function SignUpPage() {
    const s = useStore();
    const [redirectTo] = useState(() => s.intent?.redirectTo ?? '/dashboard');
    const [name, setName] = useState('');
    const [employeeId, setEmployeeId] = useState('');
    const [dept, setDept] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (s.intent?.redirectTo) s.clearIntent();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function submit(e: React.FormEvent) {
        e.preventDefault();
        const next: Record<string, string> = {};
        if (!name.trim()) next.name = 'Nama lengkap wajib diisi.';
        if (!employeeId.trim()) next.employeeId = 'NPK wajib diisi.';
        if (!dept) next.dept = 'Pilih divisi.';
        if (!email.trim()) next.email = 'Email wajib diisi.';
        else if (!EMAIL_RE.test(email.trim()))
            next.email = 'Format email belum valid.';
        if (password.length < 6)
            next.password = 'Kata sandi minimal 6 karakter.';
        if (confirm !== password)
            next.confirm = 'Konfirmasi kata sandi tidak cocok.';
        setErrors(next);
        if (Object.keys(next).length) return;

        const res = s.register({
            name,
            employeeId,
            dept,
            email,
            password,
        });
        if (!res.ok) {
            setErrors({ [res.field]: res.error });
            return;
        }
        s.toast(
            'ok',
            'Akun berhasil didaftarkan',
            `${res.user.name} · ${res.user.dept} (User)`,
        );
        s.navigate(redirectTo);
    }

    const clear = (k: string) =>
        errors[k] &&
        setErrors((prev) => {
            const copy = { ...prev };
            delete copy[k];
            return copy;
        });

    return (
        <AuthShell
            title="Daftar Akun"
            wide
            footer={
                <p>
                    Sudah punya akun?{' '}
                    <button
                        type="button"
                        onClick={() => s.navigate('/sign-in', { redirectTo })}
                        className="text-navy font-semibold underline-offset-2 hover:underline"
                    >
                        Masuk
                    </button>
                </p>
            }
        >
            <form className="flex flex-col gap-4" onSubmit={submit}>
                <Field
                    label="Nama lengkap"
                    htmlFor="su-name"
                    required
                    error={errors.name}
                >
                    <Input
                        id="su-name"
                        autoFocus
                        autoComplete="name"
                        value={name}
                        invalid={!!errors.name}
                        placeholder="Nama sesuai data karyawan"
                        onChange={(e) => {
                            setName(e.target.value);
                            clear('name');
                        }}
                    />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                    <Field
                        label="NPK / ID karyawan"
                        htmlFor="su-empid"
                        required
                        error={errors.employeeId}
                    >
                        <Input
                            id="su-empid"
                            value={employeeId}
                            invalid={!!errors.employeeId}
                            placeholder="FSI-1042"
                            onChange={(e) => {
                                setEmployeeId(e.target.value);
                                clear('employeeId');
                            }}
                        />
                    </Field>
                    <Field
                        label="Divisi"
                        htmlFor="su-dept"
                        required
                        error={errors.dept}
                    >
                        <Select
                            id="su-dept"
                            value={dept}
                            invalid={!!errors.dept}
                            onChange={(e) => {
                                setDept(e.target.value);
                                clear('dept');
                            }}
                        >
                            <option value="">Pilih divisi</option>
                            {s.deptNames.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </Select>
                    </Field>
                </div>

                <Field
                    label="Email"
                    htmlFor="su-email"
                    required
                    error={errors.email}
                >
                    <Input
                        id="su-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        invalid={!!errors.email}
                        placeholder="nama@fujiseat.co.id"
                        onChange={(e) => {
                            setEmail(e.target.value);
                            clear('email');
                        }}
                    />
                </Field>

                <Field
                    label="Kata sandi"
                    htmlFor="su-pass"
                    required
                    error={errors.password}
                >
                    <PasswordInput
                        id="su-pass"
                        value={password}
                        invalid={!!errors.password}
                        autoComplete="new-password"
                        placeholder="Minimal 6 karakter"
                        onChange={(v) => {
                            setPassword(v);
                            clear('password');
                        }}
                    />
                </Field>

                <Field
                    label="Konfirmasi kata sandi"
                    htmlFor="su-confirm"
                    required
                    error={errors.confirm}
                >
                    <PasswordInput
                        id="su-confirm"
                        value={confirm}
                        invalid={!!errors.confirm}
                        autoComplete="new-password"
                        placeholder="Ulangi kata sandi"
                        onChange={(v) => {
                            setConfirm(v);
                            clear('confirm');
                        }}
                    />
                </Field>

                <Button type="submit" variant="primary" className="mt-1 w-full">
                    Daftar
                </Button>
            </form>
        </AuthShell>
    );
}
