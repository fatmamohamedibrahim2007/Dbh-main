import React, { useState } from 'react';
import type { HtiDatabaseState } from '../types/institute';
import {
  formatFloorLabel,
  formatTime,
  getDayLabel,
  getEmployeeFullName,
  getRoomLabel,
} from '../services/instituteApi';

interface FacilitiesViewProps {
  db: HtiDatabaseState;
}

type FacilityTab = 'rooms' | 'schedule' | 'admin' | 'services';

export const FacilitiesView: React.FC<FacilitiesViewProps> = ({ db }) => {
  const [tab, setTab] = useState<FacilityTab>('rooms');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="pb-6 border-b border-[#E2E7EB] flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0F4C5C] font-latin">
            Rooms · Course · Room_Course · Administration · Control · Library · Cafeteria · Product
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">القاعات والمقررات والمرافق</h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg border border-[#E2E7EB]">
          {(
            [
              ['rooms', `القاعات (${db.rooms.length})`],
              ['schedule', `المقررات والجدول (${db.roomCourses.length})`],
              ['admin', `الإدارة والكنترول (${db.controls.length})`],
              ['services', `المكتبة والكافيتريا (${db.libraries.length + db.cafeterias.length})`],
            ] as Array<[FacilityTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'rooms' && (
        db.rooms.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E2E7EB] p-10 text-center text-sm text-[#64748B]">
            لا توجد قاعات مسجلة بعد في dbo.Rooms.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4 font-mono">Room_ID</th>
                  <th className="py-3 px-4">Room_Type</th>
                  <th className="py-3 px-4 font-mono">Lec_Num</th>
                  <th className="py-3 px-4 font-mono">Lab_Num</th>
                  <th className="py-3 px-4 font-mono">CR_Num</th>
                  <th className="py-3 px-4">Floor</th>
                  <th className="py-3 px-4 font-mono">Capacity</th>
                  <th className="py-3 px-4">Instructor_ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.rooms.map((r) => {
                  const inst = r.Instructor_ID ? db.employees.find((e) => e.Employee_ID === r.Instructor_ID) : null;
                  return (
                    <tr key={r.Room_ID}>
                      <td className="py-3 px-4 font-mono text-xs">{r.Room_ID}</td>
                      <td className="py-3 px-4 font-semibold">{r.Room_Type}</td>
                      <td className="py-3 px-4 font-mono">{r.Lec_Num ?? '—'}</td>
                      <td className="py-3 px-4 font-mono">{r.Lab_Num ?? '—'}</td>
                      <td className="py-3 px-4 font-mono">{r.CR_Num ?? '—'}</td>
                      <td className="py-3 px-4">{formatFloorLabel(r.Floor)}</td>
                      <td className="py-3 px-4 font-mono text-[#0F4C5C] font-semibold">{r.Capacity}</td>
                      <td className="py-3 px-4">{getEmployeeFullName(inst)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#E2E7EB] font-bold text-sm">
              dbo.Course ({db.courses.length})
            </div>
            {db.courses.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">لا توجد مقررات مسجلة بعد.</div>
            ) : (
              <table className="w-full text-sm text-right">
                <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                  <tr>
                    <th className="py-3 px-4 font-mono">Course_ID</th>
                    <th className="py-3 px-4">Course_Name</th>
                    <th className="py-3 px-4 font-mono">Credit_Hours</th>
                    <th className="py-3 px-4">AD_ID</th>
                    <th className="py-3 px-4">Instructor_ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7EB]">
                  {db.courses.map((c) => {
                    const ad = db.academicDepartments.find((a) => a.AD_ID === c.AD_ID);
                    const inst = c.Instructor_ID ? db.employees.find((e) => e.Employee_ID === c.Instructor_ID) : null;
                    return (
                      <tr key={c.Course_ID}>
                        <td className="py-3 px-4 font-mono text-xs">{c.Course_ID}</td>
                        <td className="py-3 px-4 font-semibold">{c.Course_Name}</td>
                        <td className="py-3 px-4 font-mono">{c.Credit_Hours}</td>
                        <td className="py-3 px-4">{ad?.AD_Name ?? c.AD_ID}</td>
                        <td className="py-3 px-4">{getEmployeeFullName(inst)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#E2E7EB] font-bold text-sm">
              dbo.Room_Course ({db.roomCourses.length})
            </div>
            {db.roomCourses.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">لا توجد حصص مجدولة بعد.</div>
            ) : (
              <table className="w-full text-sm text-right">
                <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                  <tr>
                    <th className="py-3 px-4 font-mono">Room_Course_ID</th>
                    <th className="py-3 px-4">Room_ID</th>
                    <th className="py-3 px-4">Course_ID</th>
                    <th className="py-3 px-4">Day_Of_Week</th>
                    <th className="py-3 px-4 font-mono">Start_Time</th>
                    <th className="py-3 px-4 font-mono">End_Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7EB]">
                  {db.roomCourses.map((rc) => {
                    const room = db.rooms.find((r) => r.Room_ID === rc.Room_ID);
                    const course = db.courses.find((c) => c.Course_ID === rc.Course_ID);
                    return (
                      <tr key={rc.Room_Course_ID}>
                        <td className="py-3 px-4 font-mono text-xs">{rc.Room_Course_ID}</td>
                        <td className="py-3 px-4">{getRoomLabel(room)}</td>
                        <td className="py-3 px-4 font-semibold">{course?.Course_Name ?? rc.Course_ID}</td>
                        <td className="py-3 px-4">{rc.Day_Of_Week} — {getDayLabel(rc.Day_Of_Week)}</td>
                        <td className="py-3 px-4 font-mono">{formatTime(rc.Start_Time)}</td>
                        <td className="py-3 px-4 font-mono">{formatTime(rc.End_Time)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-[#E2E7EB] p-6 space-y-3">
            <h2 className="text-base font-bold">Administrative_Department &amp; Units</h2>
            {db.administrativeDepartments.map((ad) => {
              const emp = ad.Employee_ID ? db.employees.find((e) => e.Employee_ID === ad.Employee_ID) : null;
              const units = db.adminDepartmentUnits.filter((u) => u.Admin_Department_ID === ad.Admin_Department_ID);
              return (
                <div key={ad.Admin_Department_ID} className="p-4 rounded-lg border border-[#E2E7EB] bg-[#F8F9FA] text-sm space-y-1.5">
                  <div className="font-bold">مكتب {ad.Office_No || `#${ad.Admin_Department_ID}`}</div>
                  <div className="text-xs text-[#475569]">المسؤول: {getEmployeeFullName(emp)} · هاتف: <span className="font-mono" dir="ltr">{ad.Contact_No || '—'}</span></div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {units.map((u) => (
                      <span key={u.Unit_ID} className="px-2.5 py-1 text-xs rounded bg-white border border-[#E2E7EB]">
                        {u.Unit_Name}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-xl border border-[#E2E7EB] p-6 space-y-3">
            <h2 className="text-base font-bold">Control ({db.controls.length})</h2>
            {db.controls.map((c) => {
              const resp = c.Responsible_Employee_ID
                ? db.employees.find((e) => e.Employee_ID === c.Responsible_Employee_ID)
                : null;
              return (
                <div key={c.Control_ID} className="p-4 rounded-lg border border-[#E2E7EB] bg-[#F8F9FA] text-sm space-y-1">
                  <div className="font-bold">{c.Control_Name}</div>
                  <div className="text-xs text-[#475569]">
                    {formatFloorLabel(c.Floor)} · المسؤول: {getEmployeeFullName(resp)}
                  </div>
                  <div className="text-xs font-mono text-[#0F4C5C]">
                    Total_Students_Processed: {c.Total_Students_Processed}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-[#E2E7EB] p-6 space-y-3">
            <h2 className="text-base font-bold">dbo.Library ({db.libraries.length})</h2>
            {db.libraries.length === 0 ? (
              <p className="text-sm text-[#64748B]">لا توجد مكتبات مسجلة بعد.</p>
            ) : (
              db.libraries.map((l) => (
                <div key={l.Library_ID} className="p-4 rounded-lg border border-[#E2E7EB] bg-[#F8F9FA] text-sm flex justify-between">
                  <span>مكتبة #{l.Library_ID} ({formatFloorLabel(l.Floor)})</span>
                  <span className="font-mono font-semibold text-[#0F4C5C]">{l.Total_Books} كتاب</span>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-xl border border-[#E2E7EB] p-6 space-y-3">
            <h2 className="text-base font-bold">dbo.Cafeteria ({db.cafeterias.length}) &amp; dbo.Product ({db.products.length})</h2>
            {db.cafeterias.length === 0 ? (
              <p className="text-sm text-[#64748B]">لا توجد كافيتريات مسجلة بعد.</p>
            ) : (
              db.cafeterias.map((c) => {
                const mgr = c.Manager_ID ? db.employees.find((e) => e.Employee_ID === c.Manager_ID) : null;
                const prods = db.products.filter((p) => p.Cafeteria_ID === c.Cafeteria_ID);
                return (
                  <div key={c.Cafeteria_ID} className="p-4 rounded-lg border border-[#E2E7EB] bg-[#F8F9FA] text-sm space-y-2">
                    <div className="font-bold">{c.Cafeteria_Name}</div>
                    <div className="text-xs text-[#475569]">المدير: {getEmployeeFullName(mgr)}</div>
                    {prods.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[#E2E7EB]">
                        {prods.map((p) => (
                          <div key={p.Product_ID} className="flex justify-between text-xs">
                            <span>{p.Product_Name} ({p.Category || '—'})</span>
                            <span className="font-mono">{p.Price} · {p.Availability ? 'متاح' : 'غير متاح'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
