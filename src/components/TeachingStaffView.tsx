import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { HtiDatabaseState } from '../types/institute';
import { getEmployeeFullName } from '../services/instituteApi';

interface TeachingStaffViewProps {
  db: HtiDatabaseState;
}

export const TeachingStaffView: React.FC<TeachingStaffViewProps> = ({ db }) => {
  const [selectedAdId, setSelectedAdId] = useState<number | 'all' | 'admin'>('all');
  const [query, setQuery] = useState('');

  const filteredEmployees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.employees.filter((emp) => {
      const memberships = db.academicDepartmentStaff.filter((s) => s.Employee_ID === emp.Employee_ID);
      const matchesFilter =
        selectedAdId === 'all'
          ? true
          : selectedAdId === 'admin'
            ? emp.Admin_Department_ID !== null
            : memberships.some((m) => m.AD_ID === selectedAdId);
      const fullName = getEmployeeFullName(emp).toLowerCase();
      const matchesQuery =
        !q ||
        fullName.includes(q) ||
        (emp.Employee_Number || '').toLowerCase().includes(q) ||
        (emp.Email || '').toLowerCase().includes(q) ||
        (emp.National_ID || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [db.employees, db.academicDepartmentStaff, selectedAdId, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="pb-6 border-b border-[#E2E7EB] space-y-1.5">
        <p className="text-xs font-semibold text-[#0F4C5C] font-latin">
          dbo.Employee · dbo.Academic_Department_Staff · dbo.Employee_Phone
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">الموظفون وأعضاء هيئة التدريس</h1>
        <p className="text-sm text-[#64748B]">
          إجمالي الموظفين: <span className="font-mono font-semibold text-[#0F172A]">{db.employees.length}</span>
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg border border-[#E2E7EB]">
          <button
            type="button"
            onClick={() => setSelectedAdId('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              selectedAdId === 'all' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            الكل ({db.employees.length})
          </button>
          {db.academicDepartments.map((ad) => {
            const count = db.academicDepartmentStaff.filter((s) => s.AD_ID === ad.AD_ID).length;
            return (
              <button
                key={ad.AD_ID}
                type="button"
                onClick={() => setSelectedAdId(ad.AD_ID)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  selectedAdId === ad.AD_ID ? 'bg-white text-[#0F4C5C] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {ad.AD_Name} ({count})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSelectedAdId('admin')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              selectedAdId === 'admin' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'
            }`}
          >
            إداريون ({db.employees.filter((e) => e.Admin_Department_ID !== null).length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالاسم أو EMP أو البريد..."
            className="w-full pr-10 pl-3.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
        {filteredEmployees.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">لا توجد نتائج مطابقة.</div>
        ) : (
          <table className="w-full text-sm text-right">
            <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
              <tr>
                <th className="py-3 px-4 font-mono">ID</th>
                <th className="py-3 px-4 font-mono">Employee_Number</th>
                <th className="py-3 px-4">First_Name / Last_Name</th>
                <th className="py-3 px-4">الأقسام العلمية والوظيفة</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Employee_Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EB]">
              {filteredEmployees.map((emp) => {
                const memberships = db.academicDepartmentStaff.filter((s) => s.Employee_ID === emp.Employee_ID);
                const phones = db.employeePhones.filter((p) => p.Employee_ID === emp.Employee_ID);
                return (
                  <tr key={emp.Employee_ID} className="hover:bg-[#F8F9FA]">
                    <td className="py-3 px-4 font-mono text-xs text-[#64748B]">{emp.Employee_ID}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#0F4C5C]">{emp.Employee_Number || '—'}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                      {getEmployeeFullName(emp)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569]">
                      {memberships.length > 0 ? (
                        <div className="space-y-1">
                          {memberships.map((m) => {
                            const ad = db.academicDepartments.find((a) => a.AD_ID === m.AD_ID);
                            return (
                              <div key={`${m.AD_ID}-${m.Employee_ID}`}>
                                <span className="font-semibold text-[#0F4C5C]">{ad?.AD_Name ?? `AD #${m.AD_ID}`}</span>
                                {m.Job_Title ? ` — ${m.Job_Title}` : ''}
                                {m.Is_Department_Head ? (
                                  <span className="mr-1 text-[#B45309] font-bold">(رئيس)</span>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      ) : emp.Admin_Department_ID ? (
                        <span className="text-[#B45309] font-medium">
                          الإدارة #{emp.Admin_Department_ID}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#475569]" dir="ltr">
                      {emp.Email || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#0F172A]" dir="ltr">
                      {phones.length > 0 ? phones.map((p) => p.Phone_Number).join(', ') : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
