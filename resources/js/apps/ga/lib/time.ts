// Date and time helpers. Dates are ISO strings (YYYY-MM-DD) in local time; times are "HH:MM".

export const DAY_NAMES = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
];
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];
export const MONTHS_SHORT = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

const pad = (n: number) => String(n).padStart(2, '0');

export const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
};
export const fromMin = (n: number) =>
    `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
export const fmtT = (t: string) => t.replace(':', '.');
export const fmtRange = (s: string, e: string) => `${fmtT(s)}–${fmtT(e)}`;

export const isoOf = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseIso(s: string) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
}
export function addDays(s: string, n: number) {
    const d = parseIso(s);
    d.setDate(d.getDate() + n);
    return isoOf(d);
}
export function addMonths(s: string, months: number) {
    const d = parseIso(s);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
    return isoOf(d);
}
export const weekdayOf = (s: string) => parseIso(s).getDay();
export function mondayOf(s: string) {
    const wd = weekdayOf(s);
    return addDays(s, wd === 0 ? -6 : 1 - wd);
}
/** The sheet that is "on the door" now. On Sunday the coming week's sheet is shown. */
export function currentWeekStart(today: string) {
    return weekdayOf(today) === 0 ? addDays(today, 1) : mondayOf(today);
}
export const todayIso = () => isoOf(new Date());

export function fmtLong(s: string) {
    const d = parseIso(s);
    return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtMed(s: string) {
    const d = parseIso(s);
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}
/** "Sel, 15 Des" */
export function fmtDayShort(s: string) {
    const d = parseIso(s);
    return `${DAY_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
/** "Selasa, 15 Des" */
export function fmtDayMed(s: string) {
    const d = parseIso(s);
    return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
/** "14–19 Desember 2026" */
export function fmtDateRange(a: string, b: string) {
    const da = parseIso(a);
    const db = parseIso(b);
    if (a === b)
        return `${da.getDate()} ${MONTHS[da.getMonth()]} ${da.getFullYear()}`;
    if (da.getFullYear() === db.getFullYear()) {
        if (da.getMonth() === db.getMonth())
            return `${da.getDate()}–${db.getDate()} ${MONTHS[db.getMonth()]} ${db.getFullYear()}`;
        return `${da.getDate()} ${MONTHS[da.getMonth()]} – ${db.getDate()} ${MONTHS[db.getMonth()]} ${db.getFullYear()}`;
    }
    return `${da.getDate()} ${MONTHS[da.getMonth()]} ${da.getFullYear()} – ${db.getDate()} ${MONTHS[db.getMonth()]} ${db.getFullYear()}`;
}
export function fmtStamp(ts: number) {
    const d = new Date(ts);
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())}`;
}
export function fmtDuration(min: number) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return (
        [h ? `${h} jam` : '', m ? `${m} menit` : '']
            .filter(Boolean)
            .join(' ') || '0 menit'
    );
}
export const fmtHoursNum = (min: number) =>
    (min / 60).toLocaleString('id-ID', { maximumFractionDigits: 2 });
export const fmtHours = (min: number) => `${fmtHoursNum(min)} jam`;
