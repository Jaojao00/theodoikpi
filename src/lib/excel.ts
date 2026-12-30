import * as XLSX from 'xlsx';
import type {
  Employee,
  KpiConfig,
  LeaveRequest,
  ScheduleRow,
  SummaryRow,
  TimesheetRow,
} from '@/types/kpi';
import { getInvalidTimesheetRows, pad2 } from '@/lib/kpi-engine';

function parseDateValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // DD/MM/YYYY or M/D/YYYY
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    const y = Number(m[3]);
    // If p1 > 12 -> DD/MM/YYYY, else if p2 > 12 -> MM/DD/YYYY, else default DD/MM/YYYY
    if (p1 > 12) return `${y}-${pad2(p2)}-${pad2(p1)}`;
    if (p2 > 12) return `${y}-${pad2(p1)}-${pad2(p2)}`;
    return `${y}-${pad2(p2)}-${pad2(p1)}`;
  }
  return '';
}

function parseNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).trim().replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseTimesheetFile(input: ArrayBuffer | string): {
  timesheets: TimesheetRow[];
  discoveredEmployees: Employee[];
} {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('TIME')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const timesheets: TimesheetRow[] = [];
  const empMap = new Map<string, Employee>();

  rows.forEach((row, idx) => {
    const opsRaw =
      row['Mã CTV'] || row['Mã nhân viên'] || row['Mã Ops'] || row['OPS ID'] || '';
    const opsId = String(opsRaw).trim().toUpperCase();
    if (!opsId || !opsId.startsWith('OPS')) return;

    const dateStr = parseDateValue(row['Ngày'] || row['Date']);
    if (!dateStr) return;

    const name = String(row['Họ và tên'] || row['Column 1'] || row['Tên Nhân viên'] || '').trim();
    const vendor = String(row['Vendor'] || 'AGR').trim();
    const loaiCtv = String(row['Loại CTV'] || 'BPO').trim();
    const boPhan = String(row['Bộ phận'] || 'SOC').trim();
    const team = String(row['Team'] || '').trim();
    const location = String(row['Địa điểm'] || '').trim();
    const gender = String(row['Giới tính'] || '').trim();

    const workHours = parseNumber(
      row['Tổng giờ làm việc'] ?? row['Tổng giờ làm việc tính công'] ?? row['Tổng giờ']
    );
    const validRaw = String(row['Công hợp lệ trước khi Claim'] || 'OK').trim();
    const validStatus: 'OK' | 'Not OK' =
      validRaw.toLowerCase() === 'not ok' ? 'Not OK' : 'OK';

    const eventId = String(row['Event ID'] || row['__EMPTY'] || '').trim();
    const shift = String(row['Ca chấm công'] || '').trim();
    const id = `${dateStr}_${opsId}_${shift || idx}`;

    timesheets.push({
      id,
      eventId,
      vendor,
      opsId,
      loaiCtv,
      boPhan,
      team,
      location,
      name,
      gender,
      date: dateStr,
      weekday: String(row['Thứ'] || '').trim(),
      inTimeActual: String(row['Giờ vào thực tế'] || '').trim(),
      outTimeActual: String(row['Giờ ra thực tế'] || '').trim(),
      workHours,
      workDays: row['Ngày công'] !== undefined ? String(row['Ngày công']) : '',
      shift,
      attendanceMethod: String(row['Hình thức chấm công'] || '').trim(),
      workstation: String(row['Workstation'] || '').trim(),
      claimStatus: String(row['Claim công'] || row['Column 2'] || '').trim(),
      cicoCheck: String(row['CI-CO (1)'] || '').trim(),
      wsCheck: String(row['Workstation (3)'] || '').trim(),
      shiftCheck: String(row['Ca chấm công (5)'] || '').trim(),
      durationCheck: String(row['Tổng thời gian làm việc (6)'] || '').trim(),
      validStatus,
    });

    if (!empMap.has(opsId)) {
      empMap.set(opsId, {
        opsId,
        name: name || opsId,
        vendor,
        loaiCtv,
        boPhan,
        team,
        location,
        gender,
      });
    }
  });

  return { timesheets, discoveredEmployees: Array.from(empMap.values()) };
}

export function parseScheduleFile(input: ArrayBuffer | string, month: string): ScheduleRow[] {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('LỊCH') || n.toUpperCase().includes('LICH')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  // Find header row containing Mã số nhân viên or Mã CTV
  let headerIdx = aoa.findIndex((r) =>
    r.some((c) => /mã số nhân viên|mã ctv|ops/i.test(String(c)))
  );
  if (headerIdx === -1) headerIdx = 0;

  const headers = aoa[headerIdx] || [];
  const opsCol = headers.findIndex((h) => /mã số nhân viên|mã ctv/i.test(String(h)));
  const nameCol = headers.findIndex((h) => /họ và tên|tên nhân viên/i.test(String(h)));
  const rankCol = headers.findIndex((h) => /rank|loại ctv/i.test(String(h)));

  // Map column index -> day number (1..31)
  const dayColMap = new Map<number, number>();
  headers.forEach((h, cIdx) => {
    if (typeof h === 'number') {
      if (h >= 1 && h <= 31) {
        dayColMap.set(cIdx, h);
      } else if (h > 40000) {
        const d = XLSX.SSF.parse_date_code(h);
        if (d && d.d >= 1 && d.d <= 31) dayColMap.set(cIdx, d.d);
      }
    } else {
      const m = String(h).trim().match(/^(?:[A-Za-z]+\s+)?(\d{1,2})(?:\/\d{1,2}(?:\/\d{2,4})?)?$/);
      if (m) {
        const dayNum = Number(m[1]);
        if (dayNum >= 1 && dayNum <= 31) dayColMap.set(cIdx, dayNum);
      }
    }
  });

  const schedules: ScheduleRow[] = [];
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const row = aoa[i];
    const opsRaw = opsCol >= 0 ? row[opsCol] : '';
    const opsId = String(opsRaw || '').trim().toUpperCase();
    if (!opsId || !opsId.startsWith('OPS')) continue;

    const days: Record<number, string> = {};
    for (const [cIdx, dayNum] of dayColMap.entries()) {
      const val = String(row[cIdx] ?? '').trim().toUpperCase();
      if (val) days[dayNum] = val;
    }

    schedules.push({
      id: `${month}_${opsId}`,
      month,
      opsId,
      name: nameCol >= 0 ? String(row[nameCol] || '').trim() : undefined,
      loaiCtv: rankCol >= 0 ? String(row[rankCol] || '').trim() : undefined,
      days,
    });
  }

  return schedules;
}

export function parseLeaveFile(input: ArrayBuffer | string): LeaveRequest[] {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('NGHỈ') || n.toUpperCase().includes('NGHI')) ||
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  let headerIdx = aoa.findIndex((r) =>
    r.some((c) => /mã nhân viên|mã ctv|họ và tên nhân viên/i.test(String(c)))
  );
  if (headerIdx === -1) headerIdx = 0;

  const headers = (aoa[headerIdx] || []).map((h) => String(h).trim());
  const findCol = (re: RegExp) => headers.findIndex((h) => re.test(h));

  const opsCol = findCol(/mã nhân viên|mã ctv/i);
  const nameCol = findCol(/họ và tên/i);
  const typeCol = findCol(/loại xin nghỉ/i);
  const fromCol = findCol(/ngày bắt đầu/i);
  const toCol = findCol(/ngày kết thúc/i);
  const reasonCol = findCol(/lý do xin nghỉ/i);
  const statusCol = findCol(/ops xác nhận|trạng thái/i);

  const leaves: LeaveRequest[] = [];
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const r = aoa[i];
    const opsId = opsCol >= 0 ? String(r[opsCol] || '').trim().toUpperCase() : '';
    if (!opsId || !opsId.startsWith('OPS')) continue;

    const fromDate = fromCol >= 0 ? parseDateValue(r[fromCol]) : '';
    const toDate = (toCol >= 0 ? parseDateValue(r[toCol]) : '') || fromDate;
    if (!fromDate) continue;

    const rawStatus = statusCol >= 0 ? String(r[statusCol] || '').trim() : '';
    let status: LeaveRequest['status'] = 'Chưa duyệt';
    if (/xác nhận|duyệt/i.test(rawStatus) && !/chưa/i.test(rawStatus)) status = 'Xác nhận';
    else if (/từ chối/i.test(rawStatus)) status = 'Từ chối';

    leaves.push({
      id: `${opsId}_${fromDate}_${i}`,
      opsId,
      name: nameCol >= 0 ? String(r[nameCol] || '').trim() : opsId,
      leaveType: typeCol >= 0 ? String(r[typeCol] || '').trim() : 'Nghỉ phép',
      fromDate,
      toDate,
      reason: reasonCol >= 0 ? String(r[reasonCol] || '').trim() : '',
      status,
      createdAt: new Date().toISOString(),
    });
  }
  return leaves;
}

export function exportFullWorkbook(
  summary: SummaryRow[],
  timesheets: TimesheetRow[],
  schedules: ScheduleRow[],
  leaves: LeaveRequest[],
  config: KpiConfig
): void {
  const wb = XLSX.utils.book_new();

  // 1. BẢNG TỔNG
  const summaryData = summary.map((r) => {
    const row: Record<string, unknown> = {
      STT: r.stt,
      'Mã CTV': r.opsId,
      'Họ và tên': r.name,
      Vendor: r.vendor,
      'Loại CTV': r.loaiCtv,
      'Bộ phận': r.boPhan,
    };
    for (const d of config.miniCpDays) {
      row[`MiniCP_${pad2(d)}/${config.month.slice(5)}`] = r.miniCpDayValues[d] ?? '';
    }
    for (const d of config.cpDays) {
      row[`CP_${pad2(d)}/${config.month.slice(5)}`] = r.cpDayValues[d] ?? '';
    }
    row['Tổng ngày hợp lệ'] = r.totalValidDays;
    row['Tổng ngày công'] = r.totalWorkDays;
    row['Số ngày Not OK'] = r.notOkCount;
    row[`Mini CP (${config.miniCpDays.join(',')})`] = `${r.miniCpPass ? 'Đạt' : 'Không đạt'} (${r.miniCpScore}/${r.miniCpMax})`;
    row[`CP (${config.cpDays[0]}-${config.cpDays[config.cpDays.length - 1]})`] = `${r.cpPass ? 'Đạt' : 'Không đạt'} (${r.cpScore}/${r.cpMax})`;
    row['Đơn xin nghỉ'] = r.leaveNotes;
    row['Cảnh báo Mini CP'] = r.warning;
    return row;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), 'BẢNG TỔNG');

  // 2. TIME SHEET
  const monthTs = timesheets.filter((t) => t.date.startsWith(config.month));
  const tsData = monthTs.map((t) => ({
    'Event ID': t.eventId || '',
    Vendor: t.vendor,
    'Mã CTV': t.opsId,
    'Loại CTV': t.loaiCtv,
    'Bộ phận': t.boPhan,
    'Họ và tên': t.name,
    Ngày: t.date,
    'Ca chấm công': t.shift || '',
    'Tổng giờ làm việc': t.workHours ?? '',
    'Ngày công': t.workDays ?? '',
    'Công hợp lệ trước khi Claim': t.validStatus,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tsData), 'TIME SHEET');

  // 3. KHÔNG ĐỦ ĐK
  const invalidRows = getInvalidTimesheetRows(timesheets, config.month, config.minFullDayHours);
  const kdkData = invalidRows.map((t) => ({
    'Mã CTV': t.opsId,
    'Họ và tên': t.name,
    'Loại CTV': t.loaiCtv,
    Ngày: t.date,
    'Ca chấm công': t.shift || '',
    'Tổng giờ làm việc': t.workHours ?? '',
    'Công hợp lệ trước khi Claim': t.validStatus,
    'Lý do': t.validStatus === 'Not OK' ? 'Công Not OK' : `Dưới ${config.minFullDayHours}h (tính 0.5)`,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kdkData), 'KHÔNG ĐỦ ĐK');

  // 4. LỊCH THÁNG
  const monthSch = schedules.filter((s) => s.month === config.month);
  const schData = monthSch.map((s) => {
    const obj: Record<string, unknown> = { 'Mã số nhân viên': s.opsId, 'Họ và tên': s.name || '' };
    for (let d = 1; d <= 31; d++) obj[String(d)] = s.days[d] || '';
    return obj;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(schData), 'LỊCH THÁNG');

  // 5. XIN NGHỈ
  const leaveData = leaves.map((l) => ({
    'Mã nhân viên': l.opsId,
    'Họ và tên': l.name,
    'Loại xin nghỉ': l.leaveType,
    'Từ ngày': l.fromDate,
    'Đến ngày': l.toDate,
    'Lý do': l.reason,
    'Trạng thái': l.status,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(leaveData), 'XIN NGHỈ');

  XLSX.writeFile(wb, `Theo_Doi_KPI_${config.month}.xlsx`);
}
