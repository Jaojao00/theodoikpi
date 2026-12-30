import type {
  Employee,
  KpiConfig,
  LeaveRequest,
  ScheduleRow,
  SummaryRow,
  TimesheetRow,
} from '@/types/kpi';

const OFF_CODES = new Set(['OFF', 'AL', 'PH', 'NPL', 'SL']);

export function getDefaultConfig(month: string): KpiConfig {
  return {
    id: month,
    month,
    miniCpDays: [1, 2, 15, 16, 25, 26],
    miniCpTarget: 4,
    cpDays: [12, 13, 14, 15, 16],
    cpTarget: 4,
    minFullDayHours: 7.9,
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getRowCredit(row: TimesheetRow, minFullDayHours: number): number {
  if (row.validStatus !== 'OK') return 0;
  if (row.workHours !== null && row.workHours < minFullDayHours) {
    return 0.5;
  }
  return 1;
}

export function getInvalidTimesheetRows(
  timesheets: TimesheetRow[],
  month: string,
  minFullDayHours: number
): TimesheetRow[] {
  return timesheets.filter((t) => {
    if (!t.date.startsWith(month)) return false;
    if (t.validStatus === 'Not OK') return true;
    if (t.workHours !== null && t.workHours < minFullDayHours) return true;
    return false;
  });
}

export function computeKpiSummary(
  employees: Employee[],
  timesheets: TimesheetRow[],
  schedules: ScheduleRow[],
  leaves: LeaveRequest[],
  config: KpiConfig
): SummaryRow[] {
  const monthPrefix = `${config.month}-`;
  const monthTs = timesheets.filter((t) => t.date.startsWith(monthPrefix));

  // Build unified employee map (employees store + any opsId found in month timesheets/schedules)
  const empMap = new Map<string, Employee>();
  for (const e of employees) {
    empMap.set(e.opsId.toUpperCase(), { ...e, opsId: e.opsId.toUpperCase() });
  }
  for (const t of monthTs) {
    const key = t.opsId.toUpperCase();
    if (!empMap.has(key)) {
      empMap.set(key, {
        opsId: key,
        name: t.name || key,
        vendor: t.vendor || 'AGR',
        loaiCtv: t.loaiCtv || 'BPO',
        boPhan: t.boPhan || 'SOC',
        team: t.team,
        location: t.location,
        gender: t.gender,
      });
    }
  }

  // Index timesheets by opsId -> date -> TimesheetRow[]
  const tsMap = new Map<string, Map<string, TimesheetRow[]>>();
  for (const t of monthTs) {
    const key = t.opsId.toUpperCase();
    if (!tsMap.has(key)) tsMap.set(key, new Map());
    const dateMap = tsMap.get(key)!;
    if (!dateMap.has(t.date)) dateMap.set(t.date, []);
    dateMap.get(t.date)!.push(t);
  }

  // Index schedules by opsId for config.month
  const schMap = new Map<string, ScheduleRow>();
  for (const s of schedules) {
    if (s.month === config.month) {
      schMap.set(s.opsId.toUpperCase(), s);
    }
  }

  // Index leaves by opsId
  const leaveMap = new Map<string, LeaveRequest[]>();
  for (const l of leaves) {
    const key = l.opsId.toUpperCase();
    if (!leaveMap.has(key)) leaveMap.set(key, []);
    leaveMap.get(key)!.push(l);
  }

  const results: SummaryRow[] = [];
  let stt = 1;

  for (const [opsId, emp] of empMap.entries()) {
    const dateMap = tsMap.get(opsId) || new Map<string, TimesheetRow[]>();

    let totalValidDays = 0;
    let totalWorkDays = 0;
    let notOkCount = 0;

    for (const rows of dateMap.values()) {
      for (const r of rows) {
        if (r.validStatus === 'OK') {
          totalValidDays += 1;
          totalWorkDays += getRowCredit(r, config.minFullDayHours);
        } else {
          notOkCount += 1;
        }
      }
    }

    const calcDayCredit = (dayNum: number): number | null => {
      const dateStr = `${config.month}-${pad2(dayNum)}`;
      const rows = dateMap.get(dateStr);
      if (!rows || rows.length === 0) return null;
      let best: number | null = null;
      for (const r of rows) {
        if (r.validStatus === 'OK') {
          const c = getRowCredit(r, config.minFullDayHours);
          best = best === null ? c : Math.max(best, c);
        }
      }
      return best;
    };

    const miniCpDayValues: Record<number, number | null> = {};
    let miniCpScore = 0;
    for (const d of config.miniCpDays) {
      const val = calcDayCredit(d);
      miniCpDayValues[d] = val;
      if (val !== null) miniCpScore += val;
    }

    const cpDayValues: Record<number, number | null> = {};
    let cpScore = 0;
    for (const d of config.cpDays) {
      const val = calcDayCredit(d);
      cpDayValues[d] = val;
      if (val !== null) cpScore += val;
    }

    const miniCpPass = miniCpScore >= config.miniCpTarget;
    const cpPass = cpScore >= config.cpTarget;

    // Check leave requests matching any Mini CP last-2 days (or all Mini CP days)
    const empLeaves = leaveMap.get(opsId) || [];
    const targetDates = config.miniCpDays.slice(-2).map((d) => `${config.month}-${pad2(d)}`);
    const matchedLeaves = empLeaves.filter((l) =>
      targetDates.some((td) => td >= l.fromDate && td <= l.toDate)
    );
    const leaveNotes = matchedLeaves
      .map((l) => `${l.fromDate.split('-').reverse().join('/')} - ${l.leaveType} (${l.status})`)
      .join('; ');

    // Warning logic
    const sch = schMap.get(opsId);
    let warning = 'Đã đủ Mini CP';
    if (!miniCpPass) {
      if (!sch) {
        warning = 'Không đạt (Không có lịch)';
      } else {
        const checkDays = config.miniCpDays.slice(-2);
        const offDays = checkDays.filter((d) => {
          const code = (sch.days[d] || '').trim().toUpperCase();
          return OFF_CODES.has(code);
        });
        if (offDays.length > 0) {
          warning = `Không đạt - Rơi OFF ngày ${offDays.map((d) => pad2(d)).join(', ')}`;
        } else {
          warning = 'Không đạt Mini CP';
        }
      }
    }

    results.push({
      stt: stt++,
      opsId,
      name: emp.name,
      vendor: emp.vendor,
      loaiCtv: emp.loaiCtv,
      boPhan: emp.boPhan,
      miniCpDayValues,
      cpDayValues,
      totalValidDays,
      totalWorkDays,
      notOkCount,
      miniCpScore,
      miniCpMax: config.miniCpDays.length,
      miniCpPass,
      cpScore,
      cpMax: config.cpDays.length,
      cpPass,
      leaveNotes,
      warning,
    });
  }

  return results;
}
