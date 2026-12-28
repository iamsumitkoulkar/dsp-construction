import type {
  AdvanceRecord,
  AttendanceRecord,
  AttendanceStatus,
  Labor,
  MonthlySummary,
} from '../types';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getMonthDateRange(year: number, monthIndex: number): { start: string; end: string; daysInMonth: number } {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const start = `${year}-${pad2(monthIndex + 1)}-01`;
  const end = `${year}-${pad2(monthIndex + 1)}-${pad2(daysInMonth)}`;
  return { start, end, daysInMonth };
}

export function formatDateISO(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/**
 * Returns the Monday (YYYY-MM-DD) of the week containing the given date.
 * Weeks always run Monday (day 1) through Sunday (day 7).
 */
export function getWeekStartMonday(dateOrISO: Date | string = new Date()): string {
  const d = typeof dateOrISO === 'string' ? parseISODate(dateOrISO) : new Date(dateOrISO);
  const jsDay = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday);
  return toISODate(d);
}

export function getWeekEndSunday(weekStartISO: string): string {
  return addDaysISO(weekStartISO, 6);
}

export function getWeekDates(weekStartISO: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysISO(weekStartISO, i));
}

export function formatWeekRangeLabel(
  weekStartISO: string,
  lang: 'en' | 'mr' = 'en',
  options?: { includeYear?: boolean; padDay?: boolean }
): string {
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsMr = ['जाने', 'फेब्रु', 'मार्च', 'एप्रि', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'];
  const months = lang === 'mr' ? monthsMr : monthsEn;

  const start = parseISODate(weekStartISO);
  const end = parseISODate(getWeekEndSunday(weekStartISO));
  const fmtDay = (n: number) => (options?.padDay ? pad2(n) : String(n));

  if (options?.includeYear) {
    return `${fmtDay(start.getDate())} ${months[start.getMonth()]} ${start.getFullYear()} - ${fmtDay(
      end.getDate()
    )} ${months[end.getMonth()]} ${end.getFullYear()}`;
  }

  return `${fmtDay(start.getDate())} ${months[start.getMonth()]} - ${fmtDay(
    end.getDate()
  )} ${months[end.getMonth()]}`;
}

export function computeRangeSummary(
  labor: Pick<Labor, 'salary_type' | 'salary_amount' | 'ot_rate'>,
  records: AttendanceRecord[],
  advances: AdvanceRecord[]
): MonthlySummary {
  let presentDays = 0;
  let absentDays = 0;
  let otHours = 0;
  let weekOffDays = 0;
  let paidLeaveDays = 0;
  let monthlyBasicRaw = 0;

  for (const rec of records) {
    const w = statusDayWeight(rec.status);
    presentDays += w;
    if (rec.status === 'A') absentDays += 1;
    if (rec.status === 'Off') weekOffDays += 1;
    if (rec.status === 'PL') {
      weekOffDays += 1;
      paidLeaveDays += 1;
    }
    otHours += Number(rec.ot_hours || 0);

    if (labor.salary_type === 'monthly') {
      const d = parseISODate(rec.date);
      const daysInThatMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const perDay = daysInThatMonth > 0 ? Number(labor.salary_amount || 0) / daysInThatMonth : 0;
      const paidUnit = rec.status === 'PL' || rec.status === 'Off' ? 1 : w;
      monthlyBasicRaw += paidUnit * perDay;
    }
  }

  const basicEarnings =
    labor.salary_type === 'monthly'
      ? Math.round(monthlyBasicRaw)
      : Math.round((presentDays + paidLeaveDays) * Number(labor.salary_amount || 0));

  const overtimeEarnings = Math.round(otHours * Number(labor.ot_rate || 0));
  const totalEarnings = basicEarnings + overtimeEarnings;
  const totalAdvance = advances.reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const netPayment = totalEarnings - totalAdvance;

  return {
    presentDays: Number(presentDays.toFixed(2)),
    absentDays,
    otHours: Number(otHours.toFixed(2)),
    weekOffDays,
    paidLeaveDays,
    basicEarnings,
    overtimeEarnings,
    totalEarnings,
    totalAdvance,
    netPayment,
  };
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDisplayDate(dateStr: string, lang: 'en' | 'mr' = 'en'): string {
  const d = parseISODate(dateStr);
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsMr = ['जाने', 'फेब्रु', 'मार्च', 'एप्रि', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'];
  const m = lang === 'mr' ? monthsMr[d.getMonth()] : monthsEn[d.getMonth()];
  return `${d.getDate()} ${m} ${d.getFullYear()}`;
}

export function formatCurrency(amount: number, currency = '₹', decimals = 0): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const formatted = num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${currency}${formatted}`;
}

export function formatOtDuration(hours: number): string {
  const totalMinutes = Math.round(Math.max(0, hours) * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${m}m`;
}

export function statusDayWeight(status: AttendanceStatus): number {
  switch (status) {
    case 'P':
    case 'OT':
      return 1;
    case '½':
      return 0.5;
    case 'P+½':
      return 1.5;
    case 'P+P':
      return 2;
    case 'PL':
    case 'Off':
    case 'A':
    default:
      return 0;
  }
}

export function isPresentFamily(status?: AttendanceStatus | null): boolean {
  return status === 'P' || status === '½' || status === 'P+½' || status === 'P+P';
}

export function isOffFamily(status?: AttendanceStatus | null): boolean {
  return status === 'Off' || status === 'PL';
}

export function computeMonthlySummary(
  labor: Pick<Labor, 'salary_type' | 'salary_amount' | 'ot_rate'>,
  records: AttendanceRecord[],
  advances: AdvanceRecord[],
  year: number,
  monthIndex: number
): MonthlySummary {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  let presentDays = 0;
  let absentDays = 0;
  let otHours = 0;
  let weekOffDays = 0;
  let paidLeaveDays = 0;
  let paidUnitsForMonthly = 0;

  for (const rec of records) {
    const w = statusDayWeight(rec.status);
    presentDays += w;
    if (rec.status === 'A') absentDays += 1;
    if (rec.status === 'Off') weekOffDays += 1;
    if (rec.status === 'PL') {
      weekOffDays += 1;
      paidLeaveDays += 1;
    }
    otHours += Number(rec.ot_hours || 0);

    if (rec.status === 'PL' || rec.status === 'Off') {
      paidUnitsForMonthly += 1;
    } else {
      paidUnitsForMonthly += w;
    }
  }

  let basicEarnings = 0;
  if (labor.salary_type === 'monthly') {
    const perDay = daysInMonth > 0 ? Number(labor.salary_amount || 0) / daysInMonth : 0;
    basicEarnings = Math.round(paidUnitsForMonthly * perDay);
  } else {
    // Daily wage: present weighted days + paid leave (PL)
    const dailyPaidUnits = presentDays + paidLeaveDays;
    basicEarnings = Math.round(dailyPaidUnits * Number(labor.salary_amount || 0));
  }

  const overtimeEarnings = Math.round(otHours * Number(labor.ot_rate || 0));
  const totalEarnings = basicEarnings + overtimeEarnings;
  const totalAdvance = advances.reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const netPayment = totalEarnings - totalAdvance;

  return {
    presentDays: Number(presentDays.toFixed(2)),
    absentDays,
    otHours: Number(otHours.toFixed(2)),
    weekOffDays,
    paidLeaveDays,
    basicEarnings,
    overtimeEarnings,
    totalEarnings,
    totalAdvance,
    netPayment,
  };
}

export function getInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return '?';
  return clean[0].toUpperCase();
}

export function formatDayCount(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)));
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AVATAR_COLORS = [
  'bg-blue-600',
  'bg-indigo-600',
  'bg-sky-600',
  'bg-blue-700',
  'bg-emerald-600',
  'bg-violet-600',
];

export function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
