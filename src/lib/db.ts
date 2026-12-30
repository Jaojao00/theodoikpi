import type { Employee, KpiConfig, LeaveRequest, ScheduleRow, TimesheetRow } from '@/types/kpi';

const DB_NAME = 'theodoikpi_local_db';
const DB_VERSION = 1;

export type StoreName = 'employees' | 'timesheets' | 'schedules' | 'leaves' | 'configs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('IndexedDB only available in browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('employees')) {
        db.createObjectStore('employees', { keyPath: 'opsId' });
      }
      if (!db.objectStoreNames.contains('timesheets')) {
        db.createObjectStore('timesheets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('schedules')) {
        db.createObjectStore('schedules', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('leaves')) {
        db.createObjectStore('leaves', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('configs')) {
        db.createObjectStore('configs', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function putManyToStore<T>(storeName: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteFromStore(storeName: StoreName, key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  employees: Employee[];
  timesheets: TimesheetRow[];
  schedules: ScheduleRow[];
  leaves: LeaveRequest[];
  configs: KpiConfig[];
}

export async function exportBackup(): Promise<BackupPayload> {
  const [employees, timesheets, schedules, leaves, configs] = await Promise.all([
    getAllFromStore<Employee>('employees'),
    getAllFromStore<TimesheetRow>('timesheets'),
    getAllFromStore<ScheduleRow>('schedules'),
    getAllFromStore<LeaveRequest>('leaves'),
    getAllFromStore<KpiConfig>('configs'),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    employees,
    timesheets,
    schedules,
    leaves,
    configs,
  };
}

export async function importBackup(data: BackupPayload): Promise<void> {
  await Promise.all([
    clearStore('employees'),
    clearStore('timesheets'),
    clearStore('schedules'),
    clearStore('leaves'),
    clearStore('configs'),
  ]);
  await Promise.all([
    putManyToStore('employees', data.employees || []),
    putManyToStore('timesheets', data.timesheets || []),
    putManyToStore('schedules', data.schedules || []),
    putManyToStore('leaves', data.leaves || []),
    putManyToStore('configs', data.configs || []),
  ]);
}
