'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import type { Employee, TimesheetRow } from '@/types/kpi';

interface TimesheetTabProps {
  month: string;
  timesheets: TimesheetRow[];
  employees: Employee[];
  minFullDayHours: number;
  onUploadTimesheet: (file: File) => void;
  onSaveTimesheet: (row: TimesheetRow) => void;
  onDeleteTimesheet: (id: string) => void;
}

export function TimesheetTab({
  month,
  timesheets,
  employees,
  minFullDayHours,
  onUploadTimesheet,
  onSaveTimesheet,
  onDeleteTimesheet,
}: TimesheetTabProps) {
  const [opsId, setOpsId] = useState('');
  const [date, setDate] = useState(`${month}-01`);
  const [shift, setShift] = useState('06:00-15:00');
  const [workHours, setWorkHours] = useState('8');
  const [validStatus, setValidStatus] = useState<'OK' | 'Not OK'>('OK');
  const [search, setSearch] = useState('');

  const monthRows = timesheets
    .filter((t) => t.date.startsWith(month))
    .filter(
      (t) =>
        !search ||
        t.opsId.toLowerCase().includes(search.toLowerCase()) ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.date.includes(search)
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = opsId.trim().toUpperCase();
    if (!cleanId || !date) return;
    const emp = employees.find((em) => em.opsId.toUpperCase() === cleanId);
    const hrs = workHours === '' ? null : Number(workHours.replace(',', '.'));
    onSaveTimesheet({
      id: `${date}_${cleanId}_${Date.now()}`,
      vendor: emp?.vendor || 'AGR',
      opsId: cleanId,
      loaiCtv: emp?.loaiCtv || 'BPO',
      boPhan: emp?.boPhan || 'SOC',
      name: emp?.name || cleanId,
      date,
      shift,
      workHours: Number.isFinite(hrs) ? hrs : null,
      validStatus,
    });
    setOpsId('');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleAdd}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">
            Quản Lý Time Sheet Tháng {month} ({monthRows.length} dòng)
          </h2>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer">
            <Upload className="w-4 h-4" /> Import Excel Time Sheet
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadTimesheet(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
          <input
            type="text"
            placeholder="Mã OPS (vd: OPS67350)"
            value={opsId}
            onChange={(e) => setOpsId(e.target.value)}
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Ca (06:00-15:00)"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Tổng giờ làm"
            value={workHours}
            onChange={(e) => setWorkHours(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={validStatus}
            onChange={(e) => setValidStatus(e.target.value as 'OK' | 'Not OK')}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="OK">OK</option>
            <option value="Not OK">Not OK</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Thêm công
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm text-slate-600">
            Hiển thị {Math.min(monthRows.length, 300)} / {monthRows.length} dòng (lọc để tìm nhanh)
          </span>
          <input
            type="text"
            placeholder="Tìm Mã CTV / Tên / Ngày..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-xs">
            <thead className="bg-amber-50 text-slate-700 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="p-2 text-left">Mã CTV</th>
                <th className="p-2 text-left">Họ và tên</th>
                <th className="p-2 text-center">Loại CTV</th>
                <th className="p-2 text-center">Bộ phận</th>
                <th className="p-2 text-center">Ngày</th>
                <th className="p-2 text-center">Ca</th>
                <th className="p-2 text-right">Tổng giờ</th>
                <th className="p-2 text-center">Hợp lệ</th>
                <th className="p-2 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {monthRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Chưa có dữ liệu Time Sheet cho tháng {month}.
                  </td>
                </tr>
              ) : (
                monthRows.slice(0, 300).map((t) => {
                  const isHalf = t.workHours !== null && t.workHours < minFullDayHours;
                  return (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2 font-mono font-medium">{t.opsId}</td>
                      <td className="p-2">{t.name}</td>
                      <td className="p-2 text-center">{t.loaiCtv}</td>
                      <td className="p-2 text-center">{t.boPhan}</td>
                      <td className="p-2 text-center">{t.date}</td>
                      <td className="p-2 text-center">{t.shift || '-'}</td>
                      <td className={`p-2 text-right font-mono ${isHalf ? 'text-amber-700 font-semibold' : ''}`}>
                        {t.workHours ?? '-'}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() =>
                            onSaveTimesheet({
                              ...t,
                              validStatus: t.validStatus === 'OK' ? 'Not OK' : 'OK',
                            })
                          }
                          className={`px-2 py-0.5 rounded-full font-medium ${
                            t.validStatus === 'OK'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                          title="Bấm để đổi OK / Not OK"
                        >
                          {t.validStatus}
                        </button>
                      </td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() => onDeleteTimesheet(t.id)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface InvalidTabProps {
  rows: TimesheetRow[];
  minFullDayHours: number;
  onSaveTimesheet: (row: TimesheetRow) => void;
}

export function InvalidTab({ rows, minFullDayHours, onSaveTimesheet }: InvalidTabProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
          <h2 className="font-semibold text-slate-800">
            Danh Sách Công Không Đủ Điều Kiện ({rows.length} dòng — Not OK hoặc dưới {minFullDayHours}h)
          </h2>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-amber-50 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="p-2.5 text-left">Mã CTV</th>
              <th className="p-2.5 text-left">Họ và tên</th>
              <th className="p-2.5 text-center">Loại CTV</th>
              <th className="p-2.5 text-center">Ngày</th>
              <th className="p-2.5 text-center">Ca</th>
              <th className="p-2.5 text-right">Tổng giờ làm</th>
              <th className="p-2.5 text-center">Trạng thái</th>
              <th className="p-2.5 text-left">Lý do lọc</th>
              <th className="p-2.5 text-center">Duyệt OK</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-400">
                  Không có dòng nào bị Not OK hoặc dưới {minFullDayHours} giờ.
                </td>
              </tr>
            ) : (
              rows.map((t) => {
                const isUnder = t.workHours !== null && t.workHours < minFullDayHours;
                return (
                  <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-medium">{t.opsId}</td>
                    <td className="p-2.5">{t.name}</td>
                    <td className="p-2.5 text-center">{t.loaiCtv}</td>
                    <td className="p-2.5 text-center">{t.date}</td>
                    <td className="p-2.5 text-center">{t.shift || '-'}</td>
                    <td className="p-2.5 text-right font-mono font-semibold text-amber-700">
                      {t.workHours ?? '-'}
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          t.validStatus === 'OK'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {t.validStatus}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-700">
                      {t.validStatus === 'Not OK' && isUnder
                        ? `Not OK & Dưới ${minFullDayHours}h`
                        : t.validStatus === 'Not OK'
                        ? 'Công Not OK'
                        : `Dưới ${minFullDayHours}h (chỉ tính 0.5 công)`}
                    </td>
                    <td className="p-2.5 text-center">
                      {t.validStatus === 'Not OK' && (
                        <button
                          onClick={() => onSaveTimesheet({ ...t, validStatus: 'OK' })}
                          className="inline-flex items-center gap-1 px-2 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded"
                          title="Chuyển sang OK sau khi claim"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt OK
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
