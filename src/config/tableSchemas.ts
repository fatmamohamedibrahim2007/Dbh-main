import {
  DAYS_OF_WEEK,
  PAYMENT_METHODS,
  type HtiDatabaseState,
} from '../types/institute';
import { getDayLabel, getEmployeeFullName, getRoomLabel, getStudentFullName } from '../services/instituteApi';

export type FieldType =
  | 'text'
  | 'int'
  | 'decimal'
  | 'bool'
  | 'date'
  | 'time'
  | 'select'
  | 'fk';

export interface FieldOption {
  value: string | number;
  label: string;
}

export interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  nullable?: boolean;
  readOnly?: boolean;
  readOnlyOnEdit?: boolean;
  defaultValue?: string | number | boolean;
  min?: number;
  max?: number;
  step?: string;
  maxLength?: number;
  placeholder?: string;
  options?: FieldOption[];
  fkOptions?: (db: HtiDatabaseState) => FieldOption[];
  hint?: string;
}

export interface TableSchema {
  key: keyof HtiDatabaseState;
  sqlName: string;
  label: string;
  endpoint: string;
  pkFields: string[];
  allowUpdate: boolean;
  fields: FieldSpec[];
  note?: string;
  formatCell?: (field: string, value: unknown, db: HtiDatabaseState) => string;
}

const empOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.employees.map((e) => ({
    value: e.Employee_ID,
    label: `${e.Employee_ID} — ${getEmployeeFullName(e)}${e.Employee_Number ? ` (${e.Employee_Number})` : ''}`,
  }));

const deptOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.departments.map((d) => ({
    value: d.Department_ID,
    label: `${d.Department_ID} — ${d.Department_Name}`,
  }));

const adOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.academicDepartments.map((a) => ({
    value: a.AD_ID,
    label: `${a.AD_ID} — ${a.AD_Name}`,
  }));

const adminDeptOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.administrativeDepartments.map((a) => ({
    value: a.Admin_Department_ID,
    label: `${a.Admin_Department_ID} — مكتب ${a.Office_No || 'بدون رقم'}`,
  }));

const studentOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.students.map((s) => ({
    value: s.Student_ID,
    label: `${s.Student_ID} — ${getStudentFullName(s)}`,
  }));

const libraryOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.libraries.map((l) => ({
    value: l.Library_ID,
    label: `مكتبة #${l.Library_ID}${l.Floor !== null ? ` (الدور ${l.Floor})` : ''}`,
  }));

const roomOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.rooms.map((r) => ({
    value: r.Room_ID,
    label: `${r.Room_ID} — ${getRoomLabel(r)}`,
  }));

const courseOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.courses.map((c) => ({
    value: c.Course_ID,
    label: `${c.Course_ID} — ${c.Course_Name}`,
  }));

const roomCourseOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.roomCourses.map((rc) => {
    const course = db.courses.find((c) => c.Course_ID === rc.Course_ID);
    const room = db.rooms.find((r) => r.Room_ID === rc.Room_ID);
    return {
      value: rc.Room_Course_ID,
      label: `#${rc.Room_Course_ID} — ${course?.Course_Name ?? `Course ${rc.Course_ID}`} · ${getRoomLabel(room)} · ${getDayLabel(rc.Day_Of_Week)} ${rc.Start_Time.slice(0, 5)}-${rc.End_Time.slice(0, 5)}`,
    };
  });

const cafeteriaOptions = (db: HtiDatabaseState): FieldOption[] =>
  db.cafeterias.map((c) => ({
    value: c.Cafeteria_ID,
    label: `${c.Cafeteria_ID} — ${c.Cafeteria_Name}`,
  }));

export const HTI_TABLE_SCHEMAS: TableSchema[] = [
  {
    key: 'departments',
    sqlName: 'dbo.Department',
    label: 'Department (الأقسام)',
    endpoint: '/api/departments',
    pkFields: ['Department_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Department_Name', label: 'Department_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Department_Description', label: 'Department_Description', type: 'text', nullable: true, maxLength: 255 },
    ],
  },
  {
    key: 'academicDepartments',
    sqlName: 'dbo.Academic_Department',
    label: 'Academic_Department (الأقسام العلمية)',
    endpoint: '/api/academic-departments',
    pkFields: ['AD_ID'],
    allowUpdate: true,
    fields: [
      { name: 'AD_Name', label: 'AD_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Department_ID', label: 'Department_ID', type: 'fk', required: true, fkOptions: deptOptions },
      { name: 'Head_Employee_ID', label: 'Head_Employee_ID', type: 'fk', nullable: true, fkOptions: empOptions },
    ],
  },
  {
    key: 'administrativeDepartments',
    sqlName: 'dbo.Administrative_Department',
    label: 'Administrative_Department (الإدارة العامة)',
    endpoint: '/api/administrative-departments',
    pkFields: ['Admin_Department_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Employee_ID', label: 'Employee_ID', type: 'fk', nullable: true, fkOptions: empOptions },
      { name: 'Office_No', label: 'Office_No', type: 'text', nullable: true, maxLength: 20 },
      { name: 'Contact_No', label: 'Contact_No', type: 'text', nullable: true, maxLength: 20 },
    ],
  },
  {
    key: 'employees',
    sqlName: 'dbo.Employee',
    label: 'Employee (الموظفون)',
    endpoint: '/api/employees',
    pkFields: ['Employee_ID'],
    allowUpdate: true,
    fields: [
      { name: 'First_Name', label: 'First_Name', type: 'text', required: true, maxLength: 50 },
      { name: 'Last_Name', label: 'Last_Name', type: 'text', nullable: true, maxLength: 50 },
      { name: 'National_ID', label: 'National_ID', type: 'text', nullable: true, maxLength: 30 },
      { name: 'Employee_Number', label: 'Employee_Number', type: 'text', nullable: true, maxLength: 30 },
      { name: 'Email', label: 'Email', type: 'text', nullable: true, maxLength: 100 },
      { name: 'Address_State', label: 'Address_State', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Address_City', label: 'Address_City', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Address_Country', label: 'Address_Country', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Admin_Department_ID', label: 'Admin_Department_ID', type: 'fk', nullable: true, fkOptions: adminDeptOptions },
    ],
  },
  {
    key: 'academicDepartmentStaff',
    sqlName: 'dbo.Academic_Department_Staff',
    label: 'Academic_Department_Staff (أعضاء الأقسام)',
    endpoint: '/api/academic-department-staff',
    pkFields: ['AD_ID', 'Employee_ID'],
    allowUpdate: true,
    fields: [
      { name: 'AD_ID', label: 'AD_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: adOptions },
      { name: 'Employee_ID', label: 'Employee_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: empOptions },
      { name: 'Job_Title', label: 'Job_Title', type: 'text', nullable: true, maxLength: 100 },
      { name: 'Is_Department_Head', label: 'Is_Department_Head', type: 'bool', defaultValue: false },
    ],
  },
  {
    key: 'employeePhones',
    sqlName: 'dbo.Employee_Phone',
    label: 'Employee_Phone (هواتف الموظفين)',
    endpoint: '/api/employee-phones',
    pkFields: ['Employee_ID', 'Phone_Number'],
    allowUpdate: false,
    fields: [
      { name: 'Employee_ID', label: 'Employee_ID', type: 'fk', required: true, fkOptions: empOptions },
      { name: 'Phone_Number', label: 'Phone_Number', type: 'text', required: true, maxLength: 20 },
    ],
  },
  {
    key: 'administrations',
    sqlName: 'dbo.Administration',
    label: 'Administration (الإدارات)',
    endpoint: '/api/administrations',
    pkFields: ['Admin_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Admin_Name', label: 'Admin_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Admin_Type', label: 'Admin_Type', type: 'text', nullable: true, maxLength: 100 },
      { name: 'Location', label: 'Location', type: 'text', nullable: true, maxLength: 150 },
      { name: 'Contact_No', label: 'Contact_No', type: 'text', nullable: true, maxLength: 20 },
      { name: 'Employee_ID', label: 'Employee_ID', type: 'fk', nullable: true, fkOptions: empOptions },
    ],
  },
  {
    key: 'adminDepartmentUnits',
    sqlName: 'dbo.Admin_Department_Units',
    label: 'Admin_Department_Units (الوحدات الإدارية)',
    endpoint: '/api/admin-department-units',
    pkFields: ['Unit_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Admin_Department_ID', label: 'Admin_Department_ID', type: 'fk', required: true, fkOptions: adminDeptOptions },
      { name: 'Unit_Name', label: 'Unit_Name', type: 'text', required: true, maxLength: 100 },
    ],
  },
  {
    key: 'controls',
    sqlName: 'dbo.Control',
    label: 'Control (الكنترول)',
    endpoint: '/api/controls',
    pkFields: ['Control_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Control_Name', label: 'Control_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Floor', label: 'Floor', type: 'int', nullable: true },
      { name: 'AD_ID', label: 'AD_ID', type: 'fk', nullable: true, fkOptions: adOptions },
      { name: 'Total_Students_Processed', label: 'Total_Students_Processed', type: 'int', required: true, min: 0, defaultValue: 0 },
      { name: 'Responsible_Employee_ID', label: 'Responsible_Employee_ID', type: 'fk', nullable: true, fkOptions: empOptions },
    ],
  },
  {
    key: 'students',
    sqlName: 'dbo.Students',
    label: 'Students (الطلاب)',
    endpoint: '/api/students',
    pkFields: ['Student_ID'],
    allowUpdate: true,
    note: 'عند ترك Student_ID فارغاً أثناء الإضافة يتم استدعاء dbo.AddStudent لتوليد الرقم الجامعي تلقائياً (مثل 240001).',
    fields: [
      { name: 'Student_ID', label: 'Student_ID', type: 'int', nullable: true, readOnlyOnEdit: true, min: 10000, max: 999999, placeholder: 'تلقائي عبر AddStudent' },
      { name: 'Admission_Year', label: 'Admission_Year', type: 'int', required: true, min: 2022, max: 2099, defaultValue: 2026 },
      { name: 'First_Name', label: 'First_Name', type: 'text', required: true, maxLength: 50 },
      { name: 'Last_Name', label: 'Last_Name', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Date_of_Birth', label: 'Date_of_Birth', type: 'date', nullable: true },
      { name: 'AD_ID', label: 'AD_ID', type: 'fk', required: true, fkOptions: adOptions },
      { name: 'Academic_Status', label: 'Academic_Status', type: 'text', required: true, maxLength: 50, defaultValue: 'Active' },
      { name: 'Email', label: 'Email', type: 'text', nullable: true, maxLength: 100 },
      { name: 'Gender', label: 'Gender', type: 'text', nullable: true, maxLength: 20 },
      { name: 'Street', label: 'Street', type: 'text', nullable: true, maxLength: 100 },
      { name: 'City', label: 'City', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Country', label: 'Country', type: 'text', nullable: true, maxLength: 50, defaultValue: 'Egypt' },
    ],
  },
  {
    key: 'studentPhones',
    sqlName: 'dbo.Student_Phone',
    label: 'Student_Phone (هواتف الطلاب)',
    endpoint: '/api/student-phones',
    pkFields: ['Student_ID', 'Phone_Number'],
    allowUpdate: false,
    fields: [
      { name: 'Student_ID', label: 'Student_ID', type: 'fk', required: true, fkOptions: studentOptions },
      { name: 'Phone_Number', label: 'Phone_Number', type: 'text', required: true, maxLength: 20 },
    ],
  },
  {
    key: 'alumni',
    sqlName: 'dbo.Alumni',
    label: 'Alumni (الخريجون)',
    endpoint: '/api/alumni',
    pkFields: ['Alumni_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Student_ID', label: 'Student_ID', type: 'fk', required: true, fkOptions: studentOptions },
      { name: 'GPA', label: 'GPA', type: 'decimal', nullable: true, min: 0, max: 4, step: '0.01' },
      { name: 'Graduation_Year', label: 'Graduation_Year', type: 'int', required: true, min: 2022, defaultValue: 2026 },
      { name: 'AD_ID', label: 'AD_ID', type: 'fk', required: true, fkOptions: adOptions },
    ],
  },
  {
    key: 'financials',
    sqlName: 'dbo.Financials',
    label: 'Financials (الحسابات المالية)',
    endpoint: '/api/financials',
    pkFields: ['Account_ID'],
    allowUpdate: true,
    note: 'حقل Remaining_Balance محسوب تلقائياً في SQL Server (Total_Fees - Paid_Amount) للعرض فقط.',
    fields: [
      { name: 'Student_ID', label: 'Student_ID', type: 'fk', required: true, fkOptions: studentOptions },
      { name: 'Total_Fees', label: 'Total_Fees', type: 'decimal', required: true, min: 0, step: '0.01' },
      { name: 'Paid_Amount', label: 'Paid_Amount', type: 'decimal', required: true, min: 0, step: '0.01', defaultValue: 0 },
      { name: 'Remaining_Balance', label: 'Remaining_Balance', type: 'decimal', readOnly: true },
      { name: 'Payment_Status', label: 'Payment_Status', type: 'text', nullable: true, maxLength: 30 },
      {
        name: 'Payment_Method',
        label: 'Payment_Method',
        type: 'select',
        nullable: true,
        options: PAYMENT_METHODS.map((m) => ({ value: m, label: m })),
      },
    ],
  },
  {
    key: 'libraries',
    sqlName: 'dbo.Library',
    label: 'Library (المكتبات)',
    endpoint: '/api/libraries',
    pkFields: ['Library_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Floor', label: 'Floor', type: 'int', nullable: true },
      { name: 'Total_Books', label: 'Total_Books', type: 'int', required: true, min: 0, defaultValue: 0 },
    ],
  },
  {
    key: 'libraryBorrowings',
    sqlName: 'dbo.Library_Borrowing',
    label: 'Library_Borrowing (الاستعارة)',
    endpoint: '/api/library-borrowings',
    pkFields: ['Library_ID', 'Student_ID', 'Borrow_Date'],
    allowUpdate: true,
    fields: [
      { name: 'Library_ID', label: 'Library_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: libraryOptions },
      { name: 'Student_ID', label: 'Student_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: studentOptions },
      { name: 'Borrow_Date', label: 'Borrow_Date', type: 'date', required: true, readOnlyOnEdit: true },
      { name: 'Return_Date', label: 'Return_Date', type: 'date', nullable: true },
    ],
  },
  {
    key: 'rooms',
    sqlName: 'dbo.Rooms',
    label: 'Rooms (القاعات والمعامل)',
    endpoint: '/api/rooms',
    pkFields: ['Room_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Room_Type', label: 'Room_Type', type: 'text', required: true, maxLength: 50, placeholder: 'Lecture / Lab / Classroom' },
      { name: 'Lec_Num', label: 'Lec_Num', type: 'int', nullable: true },
      { name: 'Lab_Num', label: 'Lab_Num', type: 'int', nullable: true },
      { name: 'CR_Num', label: 'CR_Num', type: 'int', nullable: true },
      { name: 'Floor', label: 'Floor', type: 'int', nullable: true },
      { name: 'Capacity', label: 'Capacity', type: 'int', required: true, min: 1, defaultValue: 30 },
      { name: 'Instructor_ID', label: 'Instructor_ID', type: 'fk', nullable: true, fkOptions: empOptions },
    ],
  },
  {
    key: 'courses',
    sqlName: 'dbo.Course',
    label: 'Course (المقررات)',
    endpoint: '/api/courses',
    pkFields: ['Course_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Course_Name', label: 'Course_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Credit_Hours', label: 'Credit_Hours', type: 'int', required: true, min: 1, defaultValue: 3 },
      { name: 'Instructor_ID', label: 'Instructor_ID', type: 'fk', nullable: true, fkOptions: empOptions },
      { name: 'AD_ID', label: 'AD_ID', type: 'fk', required: true, fkOptions: adOptions },
    ],
  },
  {
    key: 'roomCourses',
    sqlName: 'dbo.Room_Course',
    label: 'Room_Course (جدول المحاضرات)',
    endpoint: '/api/room-courses',
    pkFields: ['Room_Course_ID'],
    allowUpdate: true,
    note: 'تمنع Triggers قاعدة البيانات تعارض القاعة أو المدرس في نفس اليوم والوقت.',
    fields: [
      { name: 'Room_ID', label: 'Room_ID', type: 'fk', required: true, fkOptions: roomOptions },
      { name: 'Course_ID', label: 'Course_ID', type: 'fk', required: true, fkOptions: courseOptions },
      {
        name: 'Day_Of_Week',
        label: 'Day_Of_Week',
        type: 'select',
        required: true,
        options: DAYS_OF_WEEK.map((d) => ({ value: d.value, label: `${d.value} — ${d.label}` })),
        defaultValue: 1,
      },
      { name: 'Start_Time', label: 'Start_Time', type: 'time', required: true, defaultValue: '09:00' },
      { name: 'End_Time', label: 'End_Time', type: 'time', required: true, defaultValue: '11:00' },
    ],
  },
  {
    key: 'studentRoomEnrollments',
    sqlName: 'dbo.Student_Room_Enrollment',
    label: 'Student_Room_Enrollment (تسكين الطلاب)',
    endpoint: '/api/student-room-enrollments',
    pkFields: ['Student_ID', 'Room_Course_ID'],
    allowUpdate: true,
    note: 'يمنع Trigger قاعدة البيانات تسكين الطالب في محاضرتين متعارضتين في نفس الوقت.',
    fields: [
      { name: 'Student_ID', label: 'Student_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: studentOptions },
      { name: 'Room_Course_ID', label: 'Room_Course_ID', type: 'fk', required: true, readOnlyOnEdit: true, fkOptions: roomCourseOptions },
      { name: 'Enrollment_Status', label: 'Enrollment_Status', type: 'text', required: true, maxLength: 50, defaultValue: 'Assigned' },
    ],
  },
  {
    key: 'cafeterias',
    sqlName: 'dbo.Cafeteria',
    label: 'Cafeteria (الكافيتريا)',
    endpoint: '/api/cafeterias',
    pkFields: ['Cafeteria_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Cafeteria_Name', label: 'Cafeteria_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Manager_ID', label: 'Manager_ID', type: 'fk', nullable: true, fkOptions: empOptions },
      { name: 'Admin_Department_ID', label: 'Admin_Department_ID', type: 'fk', nullable: true, fkOptions: adminDeptOptions },
    ],
  },
  {
    key: 'products',
    sqlName: 'dbo.Product',
    label: 'Product (المنتجات)',
    endpoint: '/api/products',
    pkFields: ['Product_ID'],
    allowUpdate: true,
    fields: [
      { name: 'Product_Name', label: 'Product_Name', type: 'text', required: true, maxLength: 100 },
      { name: 'Category', label: 'Category', type: 'text', nullable: true, maxLength: 50 },
      { name: 'Price', label: 'Price', type: 'decimal', required: true, min: 0, step: '0.01' },
      { name: 'Availability', label: 'Availability', type: 'bool', defaultValue: true },
      { name: 'Cafeteria_ID', label: 'Cafeteria_ID', type: 'fk', required: true, fkOptions: cafeteriaOptions },
    ],
  },
];

export function buildRecordUrl(schema: TableSchema, row: Record<string, unknown>): string {
  const parts = schema.pkFields.map((pk) => encodeURIComponent(String(row[pk] ?? '')));
  return `${schema.endpoint}/${parts.join('/')}`;
}

export function getRowKey(schema: TableSchema, row: Record<string, unknown>): string {
  return schema.pkFields.map((pk) => String(row[pk] ?? '')).join('|');
}
