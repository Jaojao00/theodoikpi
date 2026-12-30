export interface Employee {
  opsId: string;
  name: string;
  vendor: string;
  loaiCtv: string;
  boPhan: string;
  team?: string;
  location?: string;
  gender?: string;
}

export interface TimesheetRow {
  id: string;
  eventId?: string;
  vendor: string;
  opsId: string;
  loaiCtv: string;
  boPhan: string;
  team?: string;
  location?: string;
  name: string;
  gender?: string;
  date: string; // YYYY-MM-DD
  weekday?: string;
  inTimeActual?: string;
  outTimeActual?: string;
  workHours: number | null;
  workDays?: number | string;
  shift?: string;
  attendanceMethod?: string;
  workstation?: string;
  claimStatus?: string;
  cicoCheck?: string;
  wsCheck?: string;
  shiftCheck?: string;
  durationCheck?: string;
  validStatus: 'OK' | 'Not OK';
}

export interface ScheduleRow {
  id: string; // `${month}_${opsId}`
  month: string; // YYYY-MM
  opsId: string;
  name?: string;
  loaiCtv?: string;
  days: Record<number, string>; // day (1..31) -> "S3" | "S10" | "S19" | "OFF" | "AL" | "PH" | ...
}

export interface LeaveRequest {
  id: string;
  opsId: string;
  name: string;
  loaiCtv?: string;
  vendor?: string;
  leaveType: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD
  reason: string;
  status: 'Chưa duyệt' | 'Xác nhận' | 'Từ chối';
  createdAt: string;
}

export interface KpiConfig {
  id: string; // YYYY-MM
  month: string; // YYYY-MM
  miniCpDays: number[];
  miniCpTarget: number;
  cpDays: number[];
  cpTarget: number;
  minFullDayHours: number;
}

export interface SummaryRow {
  stt: number;
  opsId: string;
  name: string;
  vendor: string;
  loaiCtv: string;
  boPhan: string;
  miniCpDayValues: Record<number, number | null>;
  cpDayValues: Record<number, number | null>;
  totalValidDays: number;
  totalWorkDays: number;
  notOkCount: number;
  miniCpScore: number;
  miniCpMax: number;
  miniCpPass: boolean;
  cpScore: number;
  cpMax: number;
  cpPass: boolean;
  leaveNotes: string;
  warning: string;
}
