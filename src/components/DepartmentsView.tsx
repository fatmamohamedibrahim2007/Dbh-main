import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { HtiDatabaseState, PortalPage } from '../types/institute';
import { formatFloorLabel, getEmployeeFullName } from '../services/instituteApi';

interface DepartmentsViewProps {
  db: HtiDatabaseState;
  selectedAdId: number | null;
  onSelectAd: (adId: number) => void;
  onNavigate: (page: PortalPage) => void;
}

export const DepartmentsView: React.FC<DepartmentsViewProps> = ({
  db,
  selectedAdId,
  onSelectAd,
  onNavigate,
}) => {
  const activeAd =
    db.academicDepartments.find((a) => a.AD_ID === selectedAdId) ||
    db.academicDepartments[0] ||
    null;

  const dept = activeAd
    ? db.departments.find((d) => d.Department_ID === activeAd.Department_ID)
    : null;
  const head = activeAd?.Head_Employee_ID
    ? db.employees.find((e) => e.Employee_ID === activeAd.Head_Employee_ID)
    : null;
  const memberships = activeAd
    ? db.academicDepartmentStaff.filter((s) => s.AD_ID === activeAd.AD_ID)
    : [];
  const deptCourses = activeAd
    ? db.courses.filter((c) => c.AD_ID === activeAd.AD_ID)
    : [];
  const deptControls = activeAd
    ? db.controls.filter((c) => c.AD_ID === activeAd.AD_ID)
    : [];
  const deptStudents = activeAd
    ? db.students.filter((s) => s.AD_ID === activeAd.AD_ID)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="pb-6 border-b border-[#E2E7EB] flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0F4C5C] font-latin">
            dbo.Department · dbo.Academic_Department
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">الأقسام العلمية</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('staff')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C5C] hover:text-[#B45309] cursor-pointer"
        >
          <span>دليل الموظفين الكامل</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      {db.academicDepartments.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E7EB] p-10 text-center text-sm text-[#64748B]">
          لا توجد أقسام علمية مسجلة في قاعدة البيانات.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-4 space-y-2.5">
            {db.academicDepartments.map((ad, index) => {
              const isSelected = activeAd?.AD_ID === ad.AD_ID;
              const staffCount = db.academicDepartmentStaff.filter((s) => s.AD_ID === ad.AD_ID).length;
              const adHead = ad.Head_Employee_ID
                ? db.employees.find((e) => e.Employee_ID === ad.Head_Employee_ID)
                : null;
              return (
                <button
                  key={ad.AD_ID}
                  type="button"
                  onClick={() => onSelectAd(ad.AD_ID)}
                  className={`w-full text-right p-5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#0F172A] border-[#E2E7EB] hover:border-[#0F4C5C]/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-mono font-semibold ${isSelected ? 'text-[#E5A96F]' : 'text-[#B45309]'}`}>
                      {String(index + 1).padStart(2, '0')} · AD #{ad.AD_ID}
                    </span>
                    <span className={isSelected ? 'text-slate-300 tabular-nums' : 'text-[#64748B] tabular-nums'}>
                      {staffCount} عضو
                    </span>
                  </div>
                  <div className="text-base font-bold">{ad.AD_Name}</div>
                  <div className={`text-xs mt-1 ${isSelected ? 'text-slate-300' : 'text-[#64748B]'}`}>
                    رئيس القسم: {getEmployeeFullName(adHead)}
                  </div>
                </button>
              );
            })}
          </aside>

          {activeAd && (
            <div className="lg:col-span-8 bg-white rounded-xl border border-[#E2E7EB] p-6 sm:p-8 space-y-8">
              <div className="space-y-2 pb-6 border-b border-[#E2E7EB]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] font-mono">
                  <span className="text-[#0F4C5C] font-semibold">AD_ID: {activeAd.AD_ID}</span>
                  <span>·</span>
                  <span>Department_ID: {activeAd.Department_ID}</span>
                </div>
                <h2 className="text-2xl font-bold text-[#0F172A]">{activeAd.AD_Name}</h2>
                <p className="text-sm text-[#475569]">{dept?.Department_Description || '—'}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-[#E2E7EB]">
                <div>
                  <div className="text-xs text-[#64748B]">Head_Employee_ID</div>
                  <div className="text-sm font-bold text-[#0F172A] mt-1">{getEmployeeFullName(head)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">أعضاء القسم</div>
                  <div className="text-xl font-bold font-mono text-[#0F4C5C] mt-1">{memberships.length}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">المقررات (Course)</div>
                  <div className="text-xl font-bold font-mono text-[#0F172A] mt-1">{deptCourses.length}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">الطلاب (Students)</div>
                  <div className="text-xl font-bold font-mono text-[#B45309] mt-1">{deptStudents.length}</div>
                </div>
              </div>

              {/* Staff table */}
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#0F172A]">
                  Academic_Department_Staff ({memberships.length})
                </h3>
                {memberships.length === 0 ? (
                  <p className="text-sm text-[#64748B]">لا يوجد أعضاء مسجلون بهذا القسم.</p>
                ) : (
                  <div className="overflow-x-auto border border-[#E2E7EB] rounded-lg">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                        <tr>
                          <th className="py-2.5 px-4 font-mono">Employee_ID</th>
                          <th className="py-2.5 px-4">الاسم</th>
                          <th className="py-2.5 px-4">Job_Title</th>
                          <th className="py-2.5 px-4">Is_Department_Head</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E7EB]">
                        {memberships.map((m) => {
                          const emp = db.employees.find((e) => e.Employee_ID === m.Employee_ID);
                          return (
                            <tr key={`${m.AD_ID}-${m.Employee_ID}`}>
                              <td className="py-2.5 px-4 font-mono text-xs text-[#64748B]">{m.Employee_ID}</td>
                              <td className="py-2.5 px-4 font-semibold text-[#0F172A]">{getEmployeeFullName(emp)}</td>
                              <td className="py-2.5 px-4 text-[#475569]">{m.Job_Title || '—'}</td>
                              <td className="py-2.5 px-4">
                                <span className={`text-xs font-semibold ${m.Is_Department_Head ? 'text-[#B45309]' : 'text-[#64748B]'}`}>
                                  {m.Is_Department_Head ? 'نعم (رئيس قسم)' : 'لا'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Courses */}
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#0F172A]">Course ({deptCourses.length})</h3>
                {deptCourses.length === 0 ? (
                  <p className="text-sm text-[#64748B]">لا توجد مقررات مسجلة لهذا القسم بعد. يمكنك إضافتها من إدارة البيانات.</p>
                ) : (
                  <div className="overflow-x-auto border border-[#E2E7EB] rounded-lg">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                        <tr>
                          <th className="py-2.5 px-4 font-mono">Course_ID</th>
                          <th className="py-2.5 px-4">Course_Name</th>
                          <th className="py-2.5 px-4">Credit_Hours</th>
                          <th className="py-2.5 px-4">Instructor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E7EB]">
                        {deptCourses.map((c) => {
                          const inst = c.Instructor_ID
                            ? db.employees.find((e) => e.Employee_ID === c.Instructor_ID)
                            : null;
                          return (
                            <tr key={c.Course_ID}>
                              <td className="py-2.5 px-4 font-mono text-xs text-[#64748B]">{c.Course_ID}</td>
                              <td className="py-2.5 px-4 font-semibold text-[#0F172A]">{c.Course_Name}</td>
                              <td className="py-2.5 px-4 font-mono">{c.Credit_Hours}</td>
                              <td className="py-2.5 px-4 text-[#475569]">{getEmployeeFullName(inst)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Controls */}
              {deptControls.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#0F172A]">Control ({deptControls.length})</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {deptControls.map((ctrl) => {
                      const resp = ctrl.Responsible_Employee_ID
                        ? db.employees.find((e) => e.Employee_ID === ctrl.Responsible_Employee_ID)
                        : null;
                      return (
                        <div key={ctrl.Control_ID} className="p-4 rounded-lg border border-[#E2E7EB] bg-[#F8F9FA] text-xs space-y-1">
                          <div className="font-bold text-sm text-[#0F172A]">{ctrl.Control_Name}</div>
                          <div className="text-[#475569]">{formatFloorLabel(ctrl.Floor)} · المسؤول: {getEmployeeFullName(resp)}</div>
                          <div className="font-mono text-[#0F4C5C]">Total_Students_Processed: {ctrl.Total_Students_Processed}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
