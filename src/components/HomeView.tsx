import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { HtiDatabaseState, HtiSummary, PortalPage } from '../types/institute';
import { getEmployeeFullName } from '../services/instituteApi';
import { SmartImage } from './SmartImage';
import campusHeroImg from '../assets/images/campus_hero_architecture_1797621959313.jpg';
import labComputingImg from '../assets/images/lab_computing_networks_1797621960789.jpg';
import labMechatronicsImg from '../assets/images/lab_mechatronics_energy_1797621960349.jpg';

interface HomeViewProps {
  db: HtiDatabaseState;
  summary: HtiSummary | null;
  onNavigate: (page: PortalPage, adId?: number) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ db, summary, onNavigate }) => {
  const mainAdmin = db.administrations[0] ?? null;
  const mainAdminEmp = mainAdmin?.Employee_ID
    ? db.employees.find((e) => e.Employee_ID === mainAdmin.Employee_ID)
    : null;

  const totalRoomCapacity =
    summary?.Total_Room_Capacity ?? db.rooms.reduce((acc, r) => acc + (r.Capacity || 0), 0);

  return (
    <div className="bg-[#F8F9FA]">
      {/* Hero */}
      <section className="bg-white border-b border-[#E2E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0F4C5C]">
                  <span>قاعدة بيانات HTI</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-[#B45309]">بيانات SQL مباشرة</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-latin text-slate-500">21 SQL Tables</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.7rem] font-bold text-[#0F172A] leading-[1.2]">
                  {mainAdmin?.Admin_Name || 'البوابة الأكاديمية — HTI'}
                </h1>

                <p className="text-base text-[#475569] leading-relaxed max-w-xl">
                  واجهة موحدة مرتبطة مباشرة بقاعدة بيانات <span className="font-mono text-sm">HTI</span>{' '}
                  في SQL Server لإدارة الأقسام العلمية، الموظفين، الطلاب، المقررات، القاعات، الكنترول،
                  الحسابات المالية، المكتبة، والكافيتريا.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('departments')}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0A3642] transition-colors cursor-pointer"
                  >
                    <span>استكشف الأقسام العلمية</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-sm font-semibold hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors cursor-pointer"
                  >
                    إدارة البيانات (CRUD)
                  </button>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E2E7EB] flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="w-16 h-16 rounded-xl border border-[#E2E7EB] bg-white p-1.5 shrink-0">
                  <SmartImage
                    src="/images/hti-logo.jpg"
                    alt="شعار HTI"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span>المسؤول الإداري</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0F4C5C] text-sm">
                      {getEmployeeFullName(mainAdminEmp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {mainAdmin?.Location || 'المبنى الإداري'}
                    {mainAdmin?.Admin_Type ? ` · ${mainAdmin.Admin_Type}` : ''}
                  </p>
                  {mainAdmin?.Contact_No && (
                    <p className="text-xs text-[#64748B]">
                      التواصل:{' '}
                      <span className="font-mono tabular-nums text-[#0F172A] font-medium" dir="ltr">
                        {mainAdmin.Contact_No}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#E2E7EB] bg-[#0F172A]">
                <SmartImage
                  src={campusHeroImg}
                  alt="الحرم الجامعي"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 flex flex-wrap items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-xs text-slate-300 font-latin tracking-wide">
                      Higher Technological Institute
                    </p>
                    <p className="text-base font-semibold mt-1">
                      مربوط مباشرة مع <span className="font-mono text-sm">dbo.*</span>
                    </p>
                  </div>
                  <div className="text-left">
                    <span className="block text-xs text-slate-300">سعة القاعات المسجلة</span>
                    <span className="text-xl font-bold font-mono tabular-nums text-[#F5B971]">
                      {totalRoomCapacity.toLocaleString('en-US')}
                    </span>
                    <span className="text-xs text-slate-200 mr-1">مقعد</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4 KPI Strip */}
          <div className="mt-10 pt-8 border-t border-[#E2E7EB] grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-x-reverse lg:divide-[#E2E7EB]">
            <button type="button" onClick={() => onNavigate('departments')} className="text-right lg:pl-8 group cursor-pointer">
              <div className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] group-hover:text-[#0F4C5C] transition-colors">
                {db.academicDepartments.length}
              </div>
              <div className="text-sm font-semibold text-[#334155] mt-1">Academic_Department</div>
              <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {db.departments.length} أقسام عامة · {db.courses.length} مقرر
              </div>
            </button>

            <button type="button" onClick={() => onNavigate('staff')} className="text-right lg:px-8 group cursor-pointer">
              <div className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] group-hover:text-[#0F4C5C] transition-colors">
                {db.employees.length}
              </div>
              <div className="text-sm font-semibold text-[#334155] mt-1">Employee</div>
              <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {db.academicDepartmentStaff.length} عضوية أقسام · {db.employeePhones.length} هاتف
              </div>
            </button>

            <button type="button" onClick={() => onNavigate('students')} className="text-right lg:px-8 group cursor-pointer">
              <div className="text-3xl font-bold font-mono tabular-nums text-[#0F4C5C] group-hover:text-[#B45309] transition-colors">
                {db.students.length}
              </div>
              <div className="text-sm font-semibold text-[#334155] mt-1">Students</div>
              <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {db.alumni.length} خريج · {db.financials.length} حساب مالي
              </div>
            </button>

            <button type="button" onClick={() => onNavigate('facilities')} className="text-right lg:pr-8 group cursor-pointer">
              <div className="text-3xl font-bold font-mono tabular-nums text-[#B45309] group-hover:text-[#0F4C5C] transition-colors">
                {db.rooms.length}
              </div>
              <div className="text-sm font-semibold text-[#334155] mt-1">Rooms &amp; Control</div>
              <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {db.controls.length} كنترول · {db.adminDepartmentUnits.length} وحدة إدارية
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Academic Departments from dbo.Academic_Department + dbo.Department */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E2E7EB]">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0F4C5C]">dbo.Academic_Department</p>
            <h2 className="text-2xl font-bold text-[#0F172A]">الأقسام العلمية</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('departments')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C5C] hover:text-[#B45309] cursor-pointer"
          >
            <span>عرض التفاصيل</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {db.academicDepartments.map((ad, idx) => {
            const dept = db.departments.find((d) => d.Department_ID === ad.Department_ID);
            const head = ad.Head_Employee_ID
              ? db.employees.find((e) => e.Employee_ID === ad.Head_Employee_ID)
              : null;
            const staffCount = db.academicDepartmentStaff.filter((s) => s.AD_ID === ad.AD_ID).length;
            const studentCount = db.students.filter((s) => s.AD_ID === ad.AD_ID).length;
            const courseCount = db.courses.filter((c) => c.AD_ID === ad.AD_ID).length;

            return (
              <article
                key={ad.AD_ID}
                className="bg-white rounded-xl border border-[#E2E7EB] p-6 flex flex-col justify-between gap-5 hover:border-[#0F4C5C]/50 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-mono font-semibold text-[#B45309]">
                      #{String(idx + 1).padStart(2, '0')} · AD_ID {ad.AD_ID}
                    </span>
                    <span className="tabular-nums">
                      {staffCount} عضو · {courseCount} مقرر · {studentCount} طالب
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[#0F172A]">{ad.AD_Name}</h3>
                  <p className="text-sm text-[#475569]">
                    {dept?.Department_Description || '—'}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E2E7EB] flex items-center justify-between gap-3">
                  <div className="text-xs text-[#64748B]">
                    رئيس القسم:{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {getEmployeeFullName(head)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('departments', ad.AD_ID)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C5C] hover:text-[#B45309] cursor-pointer"
                  >
                    <span>التفاصيل</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Facilities & Units Snapshot */}
      <section className="bg-white border-t border-[#E2E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7EB]">
                <SmartImage src={labComputingImg} alt="معامل الحاسب والشبكات" className="w-full h-full object-cover" />
              </div>
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7EB]">
                <SmartImage src={labMechatronicsImg} alt="معامل الميكاترونكس والطاقة" className="w-full h-full object-cover" />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#0F4C5C]">الوحدات الإدارية والكنترول</p>
                <h2 className="text-2xl font-bold text-[#0F172A] mt-1">
                  الهيكل التشغيلي في قاعدة البيانات
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[#E2E7EB] bg-[#F8F9FA]">
                  <div className="text-xs text-[#64748B]">Admin_Department_Units</div>
                  <div className="text-2xl font-bold font-mono text-[#0F172A] mt-1">
                    {db.adminDepartmentUnits.length}
                  </div>
                  <div className="text-xs text-[#475569] mt-1">
                    {db.adminDepartmentUnits.map((u) => u.Unit_Name).join(' · ') || '—'}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-[#E2E7EB] bg-[#F8F9FA]">
                  <div className="text-xs text-[#64748B]">Control</div>
                  <div className="text-2xl font-bold font-mono text-[#0F4C5C] mt-1">
                    {db.controls.length}
                  </div>
                  <div className="text-xs text-[#475569] mt-1">
                    {db.controls.map((c) => c.Control_Name).join(' · ') || '—'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-[#475569] pt-2">
                <span className="px-3 py-1.5 rounded-lg border border-[#E2E7EB]">
                  المكتبات: <strong className="font-mono">{db.libraries.length}</strong> ({summary?.Total_Library_Books ?? 0} كتاب)
                </span>
                <span className="px-3 py-1.5 rounded-lg border border-[#E2E7EB]">
                  الكافيتريا: <strong className="font-mono">{db.cafeterias.length}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-lg border border-[#E2E7EB]">
                  المنتجات: <strong className="font-mono">{db.products.length}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-lg border border-[#E2E7EB]">
                  الجدول: <strong className="font-mono">{db.roomCourses.length}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
