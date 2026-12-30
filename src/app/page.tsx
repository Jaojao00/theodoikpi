'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Link2,
  Lock,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import type {
  Employee,
  KpiConfig,
  LeaveRequest,
  ScheduleRow,
  TimesheetRow,
} from '@/types/kpi';
import {
  deleteFromStore,
  exportBackup,
  getAllFromStore,
  importBackup,
  putManyToStore,
  type BackupPayload,
} from '@/lib/db';
import {
  computeKpiSummary,
  getDefaultConfig,
  getInvalidTimesheetRows,
  pad2,
} from '@/lib/kpi-engine';
import {
  exportFullWorkbook,
  parseLeaveFile,
  parseScheduleFile,
  parseTimesheetFile,
} from '@/lib/excel';
import { ScheduleTab } from '@/components/ScheduleTab';
import { EmployeeTab, LeaveTab } from '@/components/LeaveEmployeeTabs';
import { InvalidTab, TimesheetTab } from '@/components/TimesheetTabs';

type TabKey = 'summary' | 'timesheet' | 'invalid' | 'schedule' | 'leave' | 'employees';

export default function KpiDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('summary');
  const [month, setMonth] = useState('2026-12');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetRow[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [configs, setConfigs] = useState<KpiConfig[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'MINI_FAIL' | 'CP_FAIL' | 'OFF_RISK'>('ALL');
  const [toast, setToast] = useState<string>('');
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showSheetLinks, setShowSheetLinks] = useState(false);
  const [sheetLinks, setSheetLinks] = useState({
    timesheetUrl:
      'https://docs.google.com/spreadsheets/d/1It97ufF2Uh1vhtQmQPmQjaL1NjoEXhmYf9fiONl-Fis/edit?usp=drivesdk',
    timesheetSheet: 'TIME SHEET',
    scheduleUrl:
      'https://docs.google.com/spreadsheets/d/1It97ufF2Uh1vhtQmQPmQjaL1NjoEXhmYf9fiONl-Fis/edit?usp=drivesdk',
    scheduleSheet: 'LỊCH THÁNG 12',
    leaveUrl:
      'https://docs.google.com/spreadsheets/d/1It97ufF2Uh1vhtQmQPmQjaL1NjoEXhmYf9fiONl-Fis/edit?usp=drivesdk',
    leaveSheet: 'XIN NGHỈ',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    async function loadAll() {
      const [emps, ts, sch, lv, cfgs] = await Promise.all([
        getAllFromStore<Employee>('employees'),
        getAllFromStore<TimesheetRow>('timesheets'),
        getAllFromStore<ScheduleRow>('schedules'),
        getAllFromStore<LeaveRequest>('leaves'),
        getAllFromStore<KpiConfig>('configs'),
      ]);
      setEmployees(emps);
      setTimesheets(ts);
      setSchedules(sch);
      setLeaves(lv);
      setConfigs(cfgs);
      try {
        const savedLinks = localStorage.getItem('theodoikpi_sheet_links');
        if (savedLinks) setSheetLinks(JSON.parse(savedLinks));
      } catch {
        // ignore
      }
      setLoaded(true);
    }
    loadAll();
  }, []);

  const handleSyncGoogleSheets = async () => {
    setSyncing(true);
    try {
      localStorage.setItem('theodoikpi_sheet_links', JSON.stringify(sheetLinks));

      const fetchCsv = async (url: string, sheet: string, defaultGid: string) => {
        const q = new URLSearchParams({ url, sheet, defaultGid });
        const res = await fetch(`/api/gsheet?${q.toString()}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'Lỗi đồng bộ Google Sheet' }));
          throw new Error(err.error || 'Lỗi đồng bộ Google Sheet');
        }
        return await res.text();
      };

      const [tsCsv, schCsv, lvCsv] = await Promise.all([
        fetchCsv(sheetLinks.timesheetUrl, sheetLinks.timesheetSheet, '0'),
        fetchCsv(sheetLinks.scheduleUrl, sheetLinks.scheduleSheet, '559463204'),
        fetchCsv(sheetLinks.leaveUrl, sheetLinks.leaveSheet, '1111774858'),
      ]);

      const { timesheets: parsedTs, discoveredEmployees } = parseTimesheetFile(tsCsv);
      const parsedSch = parseScheduleFile(schCsv, month);
      const parsedLeaves = parseLeaveFile(lvCsv);

      await Promise.all([
        putManyToStore('timesheets', parsedTs),
        putManyToStore('schedules', parsedSch),
        putManyToStore('leaves', parsedLeaves),
      ]);

      const existingIds = new Set(employees.map((e) => e.opsId.toUpperCase()));
      const newEmps = discoveredEmployees.filter((e) => !existingIds.has(e.opsId.toUpperCase()));
      if (newEmps.length > 0) {
        await putManyToStore('employees', newEmps);
      }

      const [allEmps, allTs, allSch, allLeaves] = await Promise.all([
        getAllFromStore<Employee>('employees'),
        getAllFromStore<TimesheetRow>('timesheets'),
        getAllFromStore<ScheduleRow>('schedules'),
        getAllFromStore<LeaveRequest>('leaves'),
      ]);
      setEmployees(allEmps);
      setTimesheets(allTs);
      setSchedules(allSch);
      setLeaves(allLeaves);
      showToast(
        `Đã đồng bộ: ${parsedTs.length} Time Sheet, ${parsedSch.length} Lịch, ${parsedLeaves.length} Xin nghỉ!`
      );
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSyncing(false);
    }
  };

  const currentConfig = useMemo<KpiConfig>(() => {
    return configs.find((c) => c.month === month) || getDefaultConfig(month);
  }, [configs, month]);

  const updateConfig = async (patch: Partial<KpiConfig>) => {
    const next: KpiConfig = { ...currentConfig, ...patch, id: month, month };
    await putManyToStore('configs', [next]);
    setConfigs((prev) => [...prev.filter((c) => c.month !== month), next]);
  };

  const summaryRows = useMemo(
    () => computeKpiSummary(employees, timesheets, schedules, leaves, currentConfig),
    [employees, timesheets, schedules, leaves, currentConfig]
  );

  const invalidRows = useMemo(
    () => getInvalidTimesheetRows(timesheets, month, currentConfig.minFullDayHours),
    [timesheets, month, currentConfig.minFullDayHours]
  );

  const filteredSummary = useMemo(() => {
    return summaryRows.filter((r) => {
      const matchSearch =
        !search ||
        r.opsId.toLowerCase().includes(search.toLowerCase()) ||
        r.name.toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;
      if (filterType === 'MINI_FAIL') return !r.miniCpPass;
      if (filterType === 'CP_FAIL') return !r.cpPass;
      if (filterType === 'OFF_RISK') return r.warning.includes('OFF');
      return true;
    });
  }, [summaryRows, search, filterType]);

  // Handlers
  const handleUploadTimesheet = async (file: File) => {
    const buf = await file.arrayBuffer();
    const { timesheets: parsedTs, discoveredEmployees } = parseTimesheetFile(buf);
    await putManyToStore('timesheets', parsedTs);

    const existingIds = new Set(employees.map((e) => e.opsId.toUpperCase()));
    const newEmps = discoveredEmployees.filter((e) => !existingIds.has(e.opsId.toUpperCase()));
    if (newEmps.length > 0) {
      await putManyToStore('employees', newEmps);
      setEmployees((prev) => [...prev, ...newEmps]);
    }
    const allTs = await getAllFromStore<TimesheetRow>('timesheets');
    setTimesheets(allTs);
    showToast(`Đã import ${parsedTs.length} dòng Time Sheet & thêm ${newEmps.length} nhân sự mới.`);
  };

  const handleUploadSchedule = async (file: File) => {
    const buf = await file.arrayBuffer();
    const parsedSch = parseScheduleFile(buf, month);
    await putManyToStore('schedules', parsedSch);
    const allSch = await getAllFromStore<ScheduleRow>('schedules');
    setSchedules(allSch);
    showToast(`Đã import lịch tháng ${month} cho ${parsedSch.length} nhân sự.`);
  };

  const handleUploadLeaves = async (file: File) => {
    const buf = await file.arrayBuffer();
    const parsedLeaves = parseLeaveFile(buf);
    await putManyToStore('leaves', parsedLeaves);
    const allLeaves = await getAllFromStore<LeaveRequest>('leaves');
    setLeaves(allLeaves);
    showToast(`Đã import ${parsedLeaves.length} đơn xin nghỉ.`);
  };

  const handleExportBackup = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_KPI_${month}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    const text = await file.text();
    const data = JSON.parse(text) as BackupPayload;
    await importBackup(data);
    setEmployees(data.employees || []);
    setTimesheets(data.timesheets || []);
    setSchedules(data.schedules || []);
    setLeaves(data.leaves || []);
    setConfigs(data.configs || []);
    showToast('Đã khôi phục toàn bộ dữ liệu từ file Backup.');
  };

  const parseDaysInput = (val: string): number[] => {
    return val
      .split(/[,;\s.]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 31);
  };

  const miniPassCount = summaryRows.filter((r) => r.miniCpPass).length;
  const cpPassCount = summaryRows.filter((r) => r.cpPass).length;
  const offRiskCount = summaryRows.filter((r) => r.warning.includes('OFF')).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
              KPI
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-base leading-tight">
                Hệ Thống Theo Dõi KPI Nội Bộ
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                <Lock className="w-3.5 h-3.5" />
                <span>100% Dữ liệu lưu cục bộ trên trình duyệt (Không gửi ra ngoài)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-lg">
              <CalendarDays className="w-4 h-4 text-slate-600" />
              <span className="text-xs font-medium text-slate-600">Tháng:</span>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
              />
            </div>

            <button
              onClick={handleSyncGoogleSheets}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Đang đồng bộ...' : 'Đồng bộ Google Sheets'}
            </button>

            <button
              onClick={() => setShowSheetLinks((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100"
              title="Cấu hình link Google Sheets"
            >
              <Link2 className="w-4 h-4" /> Link Sheets
            </button>

            <button
              onClick={() =>
                exportFullWorkbook(summaryRows, timesheets, schedules, leaves, currentConfig)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
            >
              <Download className="w-4 h-4" /> Xuất Excel (5 Sheet)
            </button>

            <button
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
              title="Lưu toàn bộ dữ liệu ra file JSON nội bộ"
            >
              <Database className="w-4 h-4" /> Backup JSON
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer">
              <Upload className="w-4 h-4" /> Khôi phục
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportBackup(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {showSheetLinks && (
          <div className="max-w-[1600px] mx-auto px-4 py-3 bg-indigo-50/70 border-t border-indigo-100 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">
                Link Time Sheet (Tab: {sheetLinks.timesheetSheet})
              </label>
              <input
                type="text"
                value={sheetLinks.timesheetUrl}
                onChange={(e) => setSheetLinks({ ...sheetLinks, timesheetUrl: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">
                Link Lịch làm việc (Tab: {sheetLinks.scheduleSheet})
              </label>
              <input
                type="text"
                value={sheetLinks.scheduleUrl}
                onChange={(e) => setSheetLinks({ ...sheetLinks, scheduleUrl: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">
                Link Xin Off / Nghỉ (Tab: {sheetLinks.leaveSheet})
              </label>
              <input
                type="text"
                value={sheetLinks.leaveUrl}
                onChange={(e) => setSheetLinks({ ...sheetLinks, leaveUrl: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="max-w-[1600px] mx-auto px-4 flex gap-1 overflow-x-auto border-t border-slate-100">
          {(
            [
              ['summary', `BẢNG TỔNG (${summaryRows.length})`, FileSpreadsheet],
              ['timesheet', `TIME SHEET`, Upload],
              ['invalid', `KHÔNG ĐỦ ĐK (${invalidRows.length})`, AlertCircle],
              ['schedule', `LỊCH THÁNG`, CalendarDays],
              ['leave', `XIN NGHỈ (${leaves.length})`, ShieldCheck],
              ['employees', `NHÂN SỰ (${employees.length})`, Users],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === key
                  ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <main className="max-w-[1600px] w-full mx-auto p-4 flex-1 space-y-4">
        {!loaded ? (
          <div className="p-12 text-center text-slate-500">Đang tải dữ liệu nội bộ...</div>
        ) : activeTab === 'summary' ? (
          <>
            {/* KPI Stats & Config */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Tổng nhân sự</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{summaryRows.length}</div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Đạt Mini CP ({currentConfig.miniCpTarget}/{currentConfig.miniCpDays.length})
                </div>
                <div className="text-2xl font-bold text-emerald-600 mt-0.5">
                  {miniPassCount} / {summaryRows.length}
                </div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Đạt CP ({currentConfig.cpTarget}/{currentConfig.cpDays.length})
                </div>
                <div className="text-2xl font-bold text-indigo-600 mt-0.5">
                  {cpPassCount} / {summaryRows.length}
                </div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Rớt / Rơi OFF cuối kỳ</div>
                <div className="text-2xl font-bold text-rose-600 mt-0.5">{offRiskCount}</div>
              </div>
            </div>

            {/* Dynamic KPI Rules Editor */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-end gap-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mr-2 self-center">
                <Settings2 className="w-4 h-4 text-indigo-600" /> Cấu hình ngày KPI:
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Ngày Mini CP (cách dấu phẩy)
                </label>
                <input
                  type="text"
                  defaultValue={currentConfig.miniCpDays.join(',')}
                  key={`mini-${month}`}
                  onBlur={(e) => {
                    const days = parseDaysInput(e.target.value);
                    if (days.length > 0) updateConfig({ miniCpDays: days });
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg w-44 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Mục tiêu Mini CP
                </label>
                <input
                  type="number"
                  value={currentConfig.miniCpTarget}
                  onChange={(e) => updateConfig({ miniCpTarget: Number(e.target.value) || 1 })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg w-20"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Ngày CP (cách dấu phẩy)
                </label>
                <input
                  type="text"
                  defaultValue={currentConfig.cpDays.join(',')}
                  key={`cp-${month}`}
                  onBlur={(e) => {
                    const days = parseDaysInput(e.target.value);
                    if (days.length > 0) updateConfig({ cpDays: days });
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg w-40 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Mục tiêu CP
                </label>
                <input
                  type="number"
                  value={currentConfig.cpTarget}
                  onChange={(e) => updateConfig({ cpTarget: Number(e.target.value) || 1 })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg w-20"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Giờ tối thiểu đủ 1 công
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={currentConfig.minFullDayHours}
                  onChange={(e) => updateConfig({ minFullDayHours: Number(e.target.value) || 7.9 })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg w-24"
                />
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as typeof filterType)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="MINI_FAIL">Không đạt Mini CP</option>
                  <option value="CP_FAIL">Không đạt CP</option>
                  <option value="OFF_RISK">Rơi OFF cuối kỳ</option>
                </select>
                <input
                  type="text"
                  placeholder="Tìm Mã CTV / Tên..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Main Summary Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-amber-50 text-slate-700 border-b border-slate-200">
                    <th className="p-2 text-center">STT</th>
                    <th className="p-2 text-left">Mã CTV</th>
                    <th className="p-2 text-left min-w-[150px]">Họ và tên</th>
                    <th className="p-2 text-center">Loại</th>
                    <th className="p-2 text-center">Bộ phận</th>
                    {currentConfig.miniCpDays.map((d) => (
                      <th key={`m-${d}`} className="p-1.5 text-center bg-cyan-50 border-l border-slate-200">
                        {pad2(d)}/{month.slice(5)}
                      </th>
                    ))}
                    {currentConfig.cpDays.map((d) => (
                      <th key={`c-${d}`} className="p-1.5 text-center bg-orange-50 border-l border-slate-200">
                        {pad2(d)}/{month.slice(5)}
                      </th>
                    ))}
                    <th className="p-2 text-center border-l border-slate-200">Hợp lệ</th>
                    <th className="p-2 text-center">Tổng công</th>
                    <th className="p-2 text-center">Not OK</th>
                    <th className="p-2 text-center">Mini CP</th>
                    <th className="p-2 text-center">CP</th>
                    <th className="p-2 text-left min-w-[160px]">Đơn xin nghỉ</th>
                    <th className="p-2 text-left min-w-[160px]">Cảnh báo</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSummary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12 + currentConfig.miniCpDays.length + currentConfig.cpDays.length}
                        className="p-10 text-center text-slate-500"
                      >
                        Chưa có dữ liệu tháng {month}. Hãy qua tab <b>TIME SHEET</b> để import Excel hoặc thêm nhân sự.
                      </td>
                    </tr>
                  ) : (
                    filteredSummary.map((r) => (
                      <tr key={r.opsId} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-2 text-center text-slate-500">{r.stt}</td>
                        <td className="p-2 font-mono font-semibold">{r.opsId}</td>
                        <td className="p-2 font-medium">{r.name}</td>
                        <td className="p-2 text-center">{r.loaiCtv}</td>
                        <td className="p-2 text-center">{r.boPhan}</td>
                        {currentConfig.miniCpDays.map((d) => {
                          const val = r.miniCpDayValues[d];
                          return (
                            <td
                              key={`mv-${d}`}
                              className={`p-1.5 text-center border-l border-slate-100 ${
                                val === 0.5
                                  ? 'bg-amber-50 text-amber-800 font-semibold'
                                  : val === 1
                                  ? 'text-slate-800'
                                  : 'bg-amber-50/40 text-slate-300'
                              }`}
                            >
                              {val ?? ''}
                            </td>
                          );
                        })}
                        {currentConfig.cpDays.map((d) => {
                          const val = r.cpDayValues[d];
                          return (
                            <td
                              key={`cv-${d}`}
                              className={`p-1.5 text-center border-l border-slate-100 ${
                                val === 0.5
                                  ? 'bg-amber-50 text-amber-800 font-semibold'
                                  : val === 1
                                  ? 'text-slate-800'
                                  : 'bg-orange-50/40 text-slate-300'
                              }`}
                            >
                              {val ?? ''}
                            </td>
                          );
                        })}
                        <td className="p-2 text-center border-l border-slate-200 font-medium">
                          {r.totalValidDays}
                        </td>
                        <td className="p-2 text-center font-semibold">{r.totalWorkDays}</td>
                        <td className="p-2 text-center text-rose-600 font-medium">
                          {r.notOkCount || 0}
                        </td>
                        <td className="p-1.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                              r.miniCpPass
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {r.miniCpPass ? 'Đạt' : 'Không đạt'} ({r.miniCpScore}/{r.miniCpMax})
                          </span>
                        </td>
                        <td className="p-1.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                              r.cpPass
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {r.cpPass ? 'Đạt' : 'Không đạt'} ({r.cpScore}/{r.cpMax})
                          </span>
                        </td>
                        <td className="p-2 text-slate-600">{r.leaveNotes}</td>
                        <td className="p-1.5">
                          <span
                            className={`px-2 py-0.5 rounded font-medium inline-block ${
                              r.warning.startsWith('Đã đủ')
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {r.warning}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : activeTab === 'timesheet' ? (
          <TimesheetTab
            month={month}
            timesheets={timesheets}
            employees={employees}
            minFullDayHours={currentConfig.minFullDayHours}
            onUploadTimesheet={handleUploadTimesheet}
            onSaveTimesheet={async (row) => {
              await putManyToStore('timesheets', [row]);
              setTimesheets((prev) => [...prev.filter((t) => t.id !== row.id), row]);
            }}
            onDeleteTimesheet={async (id) => {
              await deleteFromStore('timesheets', id);
              setTimesheets((prev) => prev.filter((t) => t.id !== id));
            }}
          />
        ) : activeTab === 'invalid' ? (
          <InvalidTab
            rows={invalidRows}
            minFullDayHours={currentConfig.minFullDayHours}
            onSaveTimesheet={async (row) => {
              await putManyToStore('timesheets', [row]);
              setTimesheets((prev) => [...prev.filter((t) => t.id !== row.id), row]);
              showToast(`Đã duyệt OK cho ${row.opsId} ngày ${row.date}`);
            }}
          />
        ) : activeTab === 'schedule' ? (
          <ScheduleTab
            month={month}
            schedules={schedules}
            employees={employees}
            onUploadSchedule={handleUploadSchedule}
            onSaveSchedule={async (row) => {
              await putManyToStore('schedules', [row]);
              setSchedules((prev) => [...prev.filter((s) => s.id !== row.id), row]);
            }}
            onDeleteSchedule={async (id) => {
              await deleteFromStore('schedules', id);
              setSchedules((prev) => prev.filter((s) => s.id !== id));
            }}
          />
        ) : activeTab === 'leave' ? (
          <LeaveTab
            leaves={leaves}
            employees={employees}
            onAddLeave={async (l) => {
              await putManyToStore('leaves', [l]);
              setLeaves((prev) => [l, ...prev]);
              showToast(`Đã thêm đơn xin nghỉ cho ${l.opsId}`);
            }}
            onUpdateLeaveStatus={async (id, status) => {
              const target = leaves.find((l) => l.id === id);
              if (!target) return;
              const updated = { ...target, status };
              await putManyToStore('leaves', [updated]);
              setLeaves((prev) => prev.map((l) => (l.id === id ? updated : l)));
            }}
            onDeleteLeave={async (id) => {
              await deleteFromStore('leaves', id);
              setLeaves((prev) => prev.filter((l) => l.id !== id));
            }}
            onUploadLeaves={handleUploadLeaves}
          />
        ) : (
          <EmployeeTab
            employees={employees}
            onSaveEmployee={async (emp) => {
              await putManyToStore('employees', [emp]);
              setEmployees((prev) => [...prev.filter((e) => e.opsId !== emp.opsId), emp]);
              showToast(`Đã lưu nhân sự ${emp.opsId}`);
            }}
            onDeleteEmployee={async (opsId) => {
              await deleteFromStore('employees', opsId);
              setEmployees((prev) => prev.filter((e) => e.opsId !== opsId));
            }}
          />
        )}
      </main>
    </div>
  );
}
