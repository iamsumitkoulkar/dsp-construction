export type UserRole = 'owner' | 'worker';

export type Language = 'en' | 'mr';

export type SalaryType = 'monthly' | 'daily';

export type AttendanceStatus = 'P' | 'A' | '½' | 'P+½' | 'P+P' | 'OT' | 'Off' | 'PL';

export type ApprovalStatus = 'pending' | 'approved';

export type MarkedBy = 'owner' | 'worker';

export interface Profile {
  id: string;
  role: UserRole;
  labor_id: string | null;
  created_at: string;
}

export interface Labor {
  id: string;
  name: string;
  phone: string | null;
  salary_type: SalaryType;
  salary_amount: number;
  ot_rate: number;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  labor_id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  ot_hours: number;
  check_in: string | null; // HH:MM or HH:MM:SS
  check_out: string | null;
  notes: string | null;
  marked_by: MarkedBy;
  approval_status: ApprovalStatus;
  created_at: string;
}

export interface AdvanceRecord {
  id: string;
  labor_id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note: string | null;
  created_at: string;
}

export interface CashbookEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
  amount: number;
  category: string;
  note: string | null;
  labor_advance_id: string | null;
  created_at: string;
}

export interface AppSettings {
  businessName: string;
  currency: string;
  language: Language;
}

export interface PendingApprovalItem extends AttendanceRecord {
  labor?: Pick<Labor, 'id' | 'name' | 'phone' | 'salary_type' | 'salary_amount' | 'ot_rate'>;
}

export interface MonthlySummary {
  presentDays: number; // weighted day count (P=1, ½=0.5, P+½=1.5, P+P=2, OT=1)
  absentDays: number;
  otHours: number;
  weekOffDays: number; // Off + PL
  paidLeaveDays: number;
  basicEarnings: number;
  overtimeEarnings: number;
  totalEarnings: number;
  totalAdvance: number;
  netPayment: number;
}
