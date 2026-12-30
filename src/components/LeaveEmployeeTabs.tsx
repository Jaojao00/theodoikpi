'use client';

import React, { useState } from 'react';
import { Check, Plus, Trash2, Upload, UserPlus, X } from 'lucide-react';
import type { Employee, LeaveRequest } from '@/types/kpi';

interface LeaveTabProps {
  leaves: LeaveRequest[];
  employees: Employee[];
  onAddLeave: (leave: LeaveRequest) => void;
  onUpdateLeaveStatus: (id: string, status: LeaveRequest['status']) => void;
  onDeleteLeave: (id: string) => void;
  onUploadLeaves: (file: File) => void;
}

export function LeaveTab({
  leaves,
  employees,
  onAddLeave,
  onUpdateLeaveStatus,
  onDeleteLeave,
  onUploadLeaves,
}: LeaveTabProps) {
  const [opsId, setOpsId] = useState('');
  const [leaveType, setLeaveType] = useState('Nghỉ phép năm');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = opsId.trim().toUpperCase();
    if (!cleanId || !fromDate) return;
    const emp = employees.find((em) => em.opsId.toUpperCase() === cleanId);
    onAddLeave({
      id: `${cleanId}_${fromDate}_${Date.now()}`,
      opsId: cleanId,
      name: emp?.name || cleanId,
      loaiCtv: emp?.loaiCtv,
      vendor: emp?.vendor,
      leaveType,
      fromDate,
      toDate: toDate || fromDate,
      reason,
      status: 'Chưa duyệt',
      createdAt: new Date().toISOString(),
    });
    setOpsId('');
    setFromDate('');
    setToDate('');
    setReason('');
  };

  const filtered = leaves.filter(
    (l) =>
      !search ||
      l.opsId.toLowerCase().includes(search.toLowerCase()) ||
      l.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">Tạo Đơn Xin Nghỉ Mới (Tự nhập nội bộ)</h2>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer">
            <Upload className="w-4 h-4" /> Import Excel Xin Nghỉ
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadLeaves(f);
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
          <select
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="Nghỉ phép năm">Nghỉ phép năm</option>
            <option value="Nghỉ không lương có xin phép">Nghỉ không lương có xin phép</option>
            <option value="Nghỉ ốm / bệnh">Nghỉ ốm / bệnh</option>
            <option value="Nghỉ việc">Nghỉ việc</option>
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Lý do..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Thêm đơn
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">
            Danh sách đơn xin nghỉ ({filtered.length})
          </span>
          <input
            type="text"
            placeholder="Tìm theo Mã OPS / Tên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-2.5 text-left">Mã CTV</th>
                <th className="p-2.5 text-left">Họ và tên</th>
                <th className="p-2.5 text-left">Loại nghỉ</th>
                <th className="p-2.5 text-center">Từ ngày</th>
                <th className="p-2.5 text-center">Đến ngày</th>
                <th className="p-2.5 text-left">Lý do</th>
                <th className="p-2.5 text-center">Trạng thái</th>
                <th className="p-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    Chưa có đơn xin nghỉ nào.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-medium">{l.opsId}</td>
                    <td className="p-2.5">{l.name}</td>
                    <td className="p-2.5">{l.leaveType}</td>
                    <td className="p-2.5 text-center">{l.fromDate}</td>
                    <td className="p-2.5 text-center">{l.toDate}</td>
                    <td className="p-2.5 text-slate-600">{l.reason}</td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          l.status === 'Xác nhận'
                            ? 'bg-emerald-100 text-emerald-700'
                            : l.status === 'Từ chối'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onUpdateLeaveStatus(l.id, 'Xác nhận')}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                          title="Xác nhận"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onUpdateLeaveStatus(l.id, 'Từ chối')}
                          className="p-1 text-amber-600 hover:bg-amber-50 rounded"
                          title="Từ chối"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteLeave(l.id)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface EmployeeTabProps {
  employees: Employee[];
  onSaveEmployee: (emp: Employee) => void;
  onDeleteEmployee: (opsId: string) => void;
}

export function EmployeeTab({ employees, onSaveEmployee, onDeleteEmployee }: EmployeeTabProps) {
  const [opsId, setOpsId] = useState('');
  const [name, setName] = useState('');
  const [vendor, setVendor] = useState('AGR');
  const [loaiCtv, setLoaiCtv] = useState('BPO');
  const [boPhan, setBoPhan] = useState('SOC');
  const [search, setSearch] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = opsId.trim().toUpperCase();
    if (!cleanId || !name.trim()) return;
    onSaveEmployee({
      opsId: cleanId,
      name: name.trim(),
      vendor: vendor.trim() || 'AGR',
      loaiCtv,
      boPhan: boPhan.trim() || 'SOC',
    });
    setOpsId('');
    setName('');
  };

  const filtered = employees.filter(
    (e) =>
      !search ||
      e.opsId.toLowerCase().includes(search.toLowerCase()) ||
      e.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-slate-800">Thêm / Cập Nhật Nhân Sự</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
          <input
            type="text"
            placeholder="Mã CTV (vd: OPS67350)"
            value={opsId}
            onChange={(e) => setOpsId(e.target.value)}
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
          />
          <input
            type="text"
            placeholder="Họ và tên"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg md:col-span-2"
          />
          <input
            type="text"
            placeholder="Vendor"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={loaiCtv}
            onChange={(e) => setLoaiCtv(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="BPO">BPO</option>
            <option value="S-BPO">S-BPO</option>
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Bộ phận"
              value={boPhan}
              onChange={(e) => setBoPhan(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg w-full"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 whitespace-nowrap"
            >
              Lưu
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">
            Danh sách nhân sự ({filtered.length})
          </span>
          <input
            type="text"
            placeholder="Tìm Mã CTV / Tên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-2.5 text-left">Mã CTV</th>
                <th className="p-2.5 text-left">Họ và tên</th>
                <th className="p-2.5 text-left">Vendor</th>
                <th className="p-2.5 text-center">Loại CTV</th>
                <th className="p-2.5 text-center">Bộ phận</th>
                <th className="p-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    Chưa có nhân sự. Hãy thêm mới hoặc import Time Sheet để tự động nhận diện.
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.opsId} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-medium">{emp.opsId}</td>
                    <td className="p-2.5">{emp.name}</td>
                    <td className="p-2.5">{emp.vendor}</td>
                    <td className="p-2.5 text-center">{emp.loaiCtv}</td>
                    <td className="p-2.5 text-center">{emp.boPhan}</td>
                    <td className="p-2.5 text-center">
                      <button
                        onClick={() => onDeleteEmployee(emp.opsId)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
