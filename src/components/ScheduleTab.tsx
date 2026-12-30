'use client';

import React, { useState } from 'react';
import { Calendar, Plus, Trash2, Upload } from 'lucide-react';
import type { Employee, ScheduleRow } from '@/types/kpi';

interface ScheduleTabProps {
  month: string;
  schedules: ScheduleRow[];
  employees: Employee[];
  onUploadSchedule: (file: File) => void;
  onSaveSchedule: (row: ScheduleRow) => void;
  onDeleteSchedule: (id: string) => void;
}

const SHIFT_PRESETS = ['S3', 'S10', 'S19', 'OFF', 'AL', 'PH', 'NPL', ''];

export function ScheduleTab({
  month,
  schedules,
  employees,
  onUploadSchedule,
  onSaveSchedule,
  onDeleteSchedule,
}: ScheduleTabProps) {
  const [newOpsId, setNewOpsId] = useState('');
  const [search, setSearch] = useState('');

  const monthSchedules = schedules
    .filter((s) => s.month === month)
    .filter(
      (s) =>
        !search ||
        s.opsId.toLowerCase().includes(search.toLowerCase()) ||
        (s.name || '').toLowerCase().includes(search.toLowerCase())
    );

  const handleAddEmployeeSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newOpsId.trim().toUpperCase();
    if (!id) return;
    const emp = employees.find((em) => em.opsId.toUpperCase() === id);
    const existing = schedules.find((s) => s.month === month && s.opsId.toUpperCase() === id);
    if (existing) return;
    onSaveSchedule({
      id: `${month}_${id}`,
      month,
      opsId: id,
      name: emp?.name || id,
      loaiCtv: emp?.loaiCtv || 'BPO',
      days: {},
    });
    setNewOpsId('');
  };

  const handleCellChange = (row: ScheduleRow, day: number, value: string) => {
    const nextDays = { ...row.days };
    const clean = value.trim().toUpperCase();
    if (clean) nextDays[day] = clean;
    else delete nextDays[day];
    onSaveSchedule({ ...row, days: nextDays });
  };

  const getCellColor = (val: string) => {
    if (val === 'OFF') return 'bg-amber-100 text-amber-900 font-semibold';
    if (['AL', 'PH', 'NPL', 'SL'].includes(val)) return 'bg-rose-100 text-rose-800 font-semibold';
    if (val) return 'bg-emerald-50 text-emerald-800';
    return 'bg-white text-slate-400';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-slate-800">
            Lịch Làm Việc Tháng {month} ({monthSchedules.length} nhân sự)
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Tìm Mã CTV / Tên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <form onSubmit={handleAddEmployeeSchedule} className="flex items-center gap-1.5">
            <input
              type="text"
              placeholder="Thêm Mã OPS..."
              value={newOpsId}
              onChange={(e) => setNewOpsId(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg w-36 uppercase"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Thêm lịch
            </button>
          </form>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer">
            <Upload className="w-4 h-4" /> Import Excel Lịch
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadSchedule(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-amber-50 text-slate-700 border-b border-slate-200">
              <th className="p-2 text-left sticky left-0 bg-amber-50 z-10 min-w-[100px]">Mã CTV</th>
              <th className="p-2 text-left sticky left-[100px] bg-amber-50 z-10 min-w-[160px] border-r border-slate-200">
                Họ và tên
              </th>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <th key={d} className="p-1.5 text-center min-w-[54px] border-r border-slate-100">
                  {d}
                </th>
              ))}
              <th className="p-2 text-center">Xóa</th>
            </tr>
          </thead>
          <tbody>
            {monthSchedules.length === 0 ? (
              <tr>
                <td colSpan={34} className="p-8 text-center text-slate-500">
                  Chưa có lịch tháng {month}. Hãy bấm <b>Import Excel Lịch</b> hoặc <b>Thêm lịch</b> thủ công.
                </td>
              </tr>
            ) : (
              monthSchedules.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-2 font-mono font-medium sticky left-0 bg-white z-10">{row.opsId}</td>
                  <td className="p-2 sticky left-[100px] bg-white z-10 border-r border-slate-200 truncate max-w-[160px]">
                    {row.name || row.opsId}
                  </td>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                    const val = row.days[d] || '';
                    return (
                      <td key={d} className="p-0.5 border-r border-slate-100">
                        <select
                          value={SHIFT_PRESETS.includes(val) ? val : '__CUSTOM__'}
                          onChange={(e) => {
                            if (e.target.value !== '__CUSTOM__') {
                              handleCellChange(row, d, e.target.value);
                            }
                          }}
                          className={`w-full text-center py-1 rounded text-[11px] focus:outline-none ${getCellColor(val)}`}
                        >
                          <option value="">-</option>
                          <option value="S3">S3</option>
                          <option value="S10">S10</option>
                          <option value="S19">S19</option>
                          <option value="OFF">OFF</option>
                          <option value="AL">AL</option>
                          <option value="PH">PH</option>
                          <option value="NPL">NPL</option>
                          {!SHIFT_PRESETS.includes(val) && val && (
                            <option value="__CUSTOM__">{val}</option>
                          )}
                        </select>
                      </td>
                    );
                  })}
                  <td className="p-1 text-center">
                    <button
                      onClick={() => onDeleteSchedule(row.id)}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      title="Xóa lịch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
