import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { HtiDatabaseState, PortalPage } from '../types/institute';
import {
  formatDate,
  formatTime,
  getDayLabel,
  getRoomLabel,
  getStudentFullName,
} from '../services/instituteApi';

interface StudentsViewProps {
  db: HtiDatabaseState;
  onNavigate: (page: PortalPage) => void;
}

type StudentsTab = 'students' | 'alumni' | 'financials' | 'borrowing' | 'enrollments';

export const StudentsView: React.FC<StudentsViewProps> = ({ db, onNavigate }) => {
  const [tab, setTab] = useState<StudentsTab>('students');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="pb-6 border-b border-[#E2E7EB] flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#B45309] font-latin">
            dbo.Students · Alumni · Financials · Library_Borrowing · Student_Room_Enrollment
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">الطلاب والشؤون</h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg border border-[#E2E7EB]">
          {(
            [
              ['students', `الطلاب (${db.students.length})`],
              ['alumni', `الخريجون (${db.alumni.length})`],
              ['financials', `المالية (${db.financials.length})`],
              ['borrowing', `الاستعارة (${db.libraryBorrowings.length})`],
              ['enrollments', `التسكين (${db.studentRoomEnrollments.length})`],
            ] as Array<[StudentsTab, string]>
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

      {tab === 'students' && (
        db.students.length === 0 ? (
          <EmptyCard tableName="dbo.Students" onAction={() => onNavigate('admin')} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4 font-mono">Student_ID</th>
                  <th className="py-3 px-4">الاسم</th>
                  <th className="py-3 px-4">AD_ID</th>
                  <th className="py-3 px-4 font-mono">Admission_Year</th>
                  <th className="py-3 px-4">Academic_Status</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Student_Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.students.map((s) => {
                  const ad = db.academicDepartments.find((a) => a.AD_ID === s.AD_ID);
                  const phones = db.studentPhones.filter((p) => p.Student_ID === s.Student_ID);
                  return (
                    <tr key={s.Student_ID}>
                      <td className="py-3 px-4 font-mono text-xs text-[#0F4C5C] font-semibold">{s.Student_ID}</td>
                      <td className="py-3 px-4 font-semibold text-[#0F172A]">{getStudentFullName(s)}</td>
                      <td className="py-3 px-4">{ad?.AD_Name ?? s.AD_ID}</td>
                      <td className="py-3 px-4 font-mono">{s.Admission_Year}</td>
                      <td className="py-3 px-4">{s.Academic_Status}</td>
                      <td className="py-3 px-4 font-mono text-xs" dir="ltr">{s.Email || '—'}</td>
                      <td className="py-3 px-4 font-mono text-xs" dir="ltr">
                        {phones.length > 0 ? phones.map((p) => p.Phone_Number).join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'alumni' && (
        db.alumni.length === 0 ? (
          <EmptyCard tableName="dbo.Alumni" onAction={() => onNavigate('admin')} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4 font-mono">Alumni_ID</th>
                  <th className="py-3 px-4">Student_ID</th>
                  <th className="py-3 px-4">AD_ID</th>
                  <th className="py-3 px-4 font-mono">Graduation_Year</th>
                  <th className="py-3 px-4 font-mono">GPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.alumni.map((a) => {
                  const st = db.students.find((s) => s.Student_ID === a.Student_ID);
                  const ad = db.academicDepartments.find((d) => d.AD_ID === a.AD_ID);
                  return (
                    <tr key={a.Alumni_ID}>
                      <td className="py-3 px-4 font-mono text-xs">{a.Alumni_ID}</td>
                      <td className="py-3 px-4">{a.Student_ID} — {getStudentFullName(st)}</td>
                      <td className="py-3 px-4">{ad?.AD_Name ?? a.AD_ID}</td>
                      <td className="py-3 px-4 font-mono">{a.Graduation_Year}</td>
                      <td className="py-3 px-4 font-mono">{a.GPA ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'financials' && (
        db.financials.length === 0 ? (
          <EmptyCard tableName="dbo.Financials" onAction={() => onNavigate('admin')} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4 font-mono">Account_ID</th>
                  <th className="py-3 px-4">Student_ID</th>
                  <th className="py-3 px-4 font-mono">Total_Fees</th>
                  <th className="py-3 px-4 font-mono">Paid_Amount</th>
                  <th className="py-3 px-4 font-mono">Remaining_Balance</th>
                  <th className="py-3 px-4">Payment_Status</th>
                  <th className="py-3 px-4">Payment_Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.financials.map((f) => {
                  const st = db.students.find((s) => s.Student_ID === f.Student_ID);
                  return (
                    <tr key={f.Account_ID}>
                      <td className="py-3 px-4 font-mono text-xs">{f.Account_ID}</td>
                      <td className="py-3 px-4">{f.Student_ID} — {getStudentFullName(st)}</td>
                      <td className="py-3 px-4 font-mono">{f.Total_Fees}</td>
                      <td className="py-3 px-4 font-mono text-[#0F4C5C]">{f.Paid_Amount}</td>
                      <td className="py-3 px-4 font-mono text-[#B45309] font-semibold">{f.Remaining_Balance}</td>
                      <td className="py-3 px-4">{f.Payment_Status || '—'}</td>
                      <td className="py-3 px-4 font-mono text-xs">{f.Payment_Method || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'borrowing' && (
        db.libraryBorrowings.length === 0 ? (
          <EmptyCard tableName="dbo.Library_Borrowing" onAction={() => onNavigate('admin')} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4 font-mono">Library_ID</th>
                  <th className="py-3 px-4">Student_ID</th>
                  <th className="py-3 px-4">Borrow_Date</th>
                  <th className="py-3 px-4">Return_Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.libraryBorrowings.map((b) => {
                  const st = db.students.find((s) => s.Student_ID === b.Student_ID);
                  return (
                    <tr key={`${b.Library_ID}-${b.Student_ID}-${b.Borrow_Date}`}>
                      <td className="py-3 px-4 font-mono">{b.Library_ID}</td>
                      <td className="py-3 px-4">{b.Student_ID} — {getStudentFullName(st)}</td>
                      <td className="py-3 px-4 font-mono text-xs">{formatDate(b.Borrow_Date)}</td>
                      <td className="py-3 px-4 font-mono text-xs">{formatDate(b.Return_Date)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'enrollments' && (
        db.studentRoomEnrollments.length === 0 ? (
          <EmptyCard tableName="dbo.Student_Room_Enrollment" onAction={() => onNavigate('admin')} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#475569] border-b border-[#E2E7EB]">
                <tr>
                  <th className="py-3 px-4">Student_ID</th>
                  <th className="py-3 px-4">Room_Course_ID</th>
                  <th className="py-3 px-4">Enrollment_Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EB]">
                {db.studentRoomEnrollments.map((en) => {
                  const st = db.students.find((s) => s.Student_ID === en.Student_ID);
                  const rc = db.roomCourses.find((x) => x.Room_Course_ID === en.Room_Course_ID);
                  const course = rc ? db.courses.find((c) => c.Course_ID === rc.Course_ID) : null;
                  const room = rc ? db.rooms.find((r) => r.Room_ID === rc.Room_ID) : null;
                  return (
                    <tr key={`${en.Student_ID}-${en.Room_Course_ID}`}>
                      <td className="py-3 px-4">{en.Student_ID} — {getStudentFullName(st)}</td>
                      <td className="py-3 px-4 text-xs">
                        {rc
                          ? `#${rc.Room_Course_ID} · ${course?.Course_Name ?? ''} · ${getRoomLabel(room)} · ${getDayLabel(rc.Day_Of_Week)} ${formatTime(rc.Start_Time)}-${formatTime(rc.End_Time)}`
                          : en.Room_Course_ID}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0F4C5C]">{en.Enrollment_Status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
};

const EmptyCard: React.FC<{ tableName: string; onAction: () => void }> = ({ tableName, onAction }) => (
  <div className="bg-white rounded-xl border border-[#E2E7EB] p-10 text-center space-y-3">
    <h2 className="text-base font-bold text-[#0F172A]">لا توجد سجلات حالياً في {tableName}</h2>
    <p className="text-sm text-[#64748B]">يمكن إضافة السجلات مباشرة من لوحة إدارة البيانات.</p>
    <button
      type="button"
      onClick={onAction}
      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#0F4C5C] cursor-pointer"
    >
      <span>فتح إدارة البيانات</span>
      <ArrowLeft className="w-3.5 h-3.5" />
    </button>
  </div>
);
