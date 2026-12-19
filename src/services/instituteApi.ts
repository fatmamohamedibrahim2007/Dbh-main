import {
  DAYS_OF_WEEK,
  type AcademicDepartmentRecord,
  type AcademicDepartmentStaffRecord,
  type AdminDepartmentUnitRecord,
  type AdministrationRecord,
  type AdministrativeDepartmentRecord,
  type AlumniRecord,
  type CafeteriaRecord,
  type ControlRecord,
  type CourseRecord,
  type DepartmentRecord,
  type EmployeePhoneRecord,
  type EmployeeRecord,
  type FinancialRecord,
  type HtiDatabaseState,
  type HtiSummary,
  type LibraryBorrowingRecord,
  type LibraryRecord,
  type ProductRecord,
  type RoomCourseRecord,
  type RoomRecord,
  type StudentPhoneRecord,
  type StudentRecord,
  type StudentRoomEnrollmentRecord,
} from '../types/institute';

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
  return raw.replace(/\/+$/, '');
}

function buildUrl(path: string): string {
  const base = getApiBaseUrl();
  return `${base}${path}`;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (body && typeof body.error === 'string' && body.error.trim()) {
      return body.error;
    }
    if (body && typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  } catch {
    // Fallback to HTTP status text
  }
  return `HTTP ${response.status} ${response.statusText}`.trim();
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(buildUrl(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function fetchHealth(): Promise<{ status: string; database: string }> {
  return apiRequest('/api/health');
}

export async function fetchSummary(): Promise<HtiSummary> {
  return apiRequest('/api/summary');
}

export async function fetchAllData(): Promise<{ db: HtiDatabaseState; summary: HtiSummary }> {
  const [
    departments,
    academicDepartments,
    administrativeDepartments,
    employees,
    academicDepartmentStaff,
    employeePhones,
    administrations,
    adminDepartmentUnits,
    controls,
    students,
    studentPhones,
    alumni,
    financials,
    libraries,
    libraryBorrowings,
    rooms,
    courses,
    roomCourses,
    studentRoomEnrollments,
    cafeterias,
    products,
    summary,
  ] = await Promise.all([
    apiRequest<DepartmentRecord[]>('/api/departments'),
    apiRequest<AcademicDepartmentRecord[]>('/api/academic-departments'),
    apiRequest<AdministrativeDepartmentRecord[]>('/api/administrative-departments'),
    apiRequest<EmployeeRecord[]>('/api/employees'),
    apiRequest<AcademicDepartmentStaffRecord[]>('/api/academic-department-staff'),
    apiRequest<EmployeePhoneRecord[]>('/api/employee-phones'),
    apiRequest<AdministrationRecord[]>('/api/administrations'),
    apiRequest<AdminDepartmentUnitRecord[]>('/api/admin-department-units'),
    apiRequest<ControlRecord[]>('/api/controls'),
    apiRequest<StudentRecord[]>('/api/students'),
    apiRequest<StudentPhoneRecord[]>('/api/student-phones'),
    apiRequest<AlumniRecord[]>('/api/alumni'),
    apiRequest<FinancialRecord[]>('/api/financials'),
    apiRequest<LibraryRecord[]>('/api/libraries'),
    apiRequest<LibraryBorrowingRecord[]>('/api/library-borrowings'),
    apiRequest<RoomRecord[]>('/api/rooms'),
    apiRequest<CourseRecord[]>('/api/courses'),
    apiRequest<RoomCourseRecord[]>('/api/room-courses'),
    apiRequest<StudentRoomEnrollmentRecord[]>('/api/student-room-enrollments'),
    apiRequest<CafeteriaRecord[]>('/api/cafeterias'),
    apiRequest<ProductRecord[]>('/api/products'),
    fetchSummary(),
  ]);

  return {
    db: {
      departments,
      academicDepartments,
      administrativeDepartments,
      employees,
      academicDepartmentStaff,
      employeePhones,
      administrations,
      adminDepartmentUnits,
      controls,
      students,
      studentPhones,
      alumni,
      financials,
      libraries,
      libraryBorrowings,
      rooms,
      courses,
      roomCourses,
      studentRoomEnrollments,
      cafeterias,
      products,
    },
    summary,
  };
}

export async function createRecord<T = Record<string, unknown>>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<T> {
  return apiRequest<T>(endpoint, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateRecord<T = Record<string, unknown>>(
  urlPath: string,
  payload: Record<string, unknown>
): Promise<T> {
  return apiRequest<T>(urlPath, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteRecord(urlPath: string): Promise<void> {
  await apiRequest<void>(urlPath, { method: 'DELETE' });
}

// =========================================================================
// Formatting helpers
// =========================================================================
export function getEmployeeFullName(emp: EmployeeRecord | undefined | null): string {
  if (!emp) return 'غير محدد';
  return [emp.First_Name, emp.Last_Name].filter(Boolean).join(' ');
}

export function getStudentFullName(student: StudentRecord | undefined | null): string {
  if (!student) return 'غير محدد';
  return [student.First_Name, student.Last_Name].filter(Boolean).join(' ');
}

export function formatFloorLabel(floor: number | null | undefined): string {
  if (floor === null || floor === undefined) return 'غير محدد';
  if (floor === 0) return 'الدور الأرضي';
  if (floor === 1) return 'الدور الأول';
  if (floor === 2) return 'الدور الثاني';
  if (floor === 3) return 'الدور الثالث';
  return `الدور ${floor}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const isoDay = String(value).slice(0, 10);
  const parsed = new Date(`${isoDay}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDay;
  return parsed.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  return String(value).slice(0, 5);
}

export function getDayLabel(dayOfWeek: number): string {
  return DAYS_OF_WEEK.find((d) => d.value === dayOfWeek)?.label ?? `يوم ${dayOfWeek}`;
}

export function getRoomLabel(room: RoomRecord | undefined | null): string {
  if (!room) return 'غير محدد';
  const code = room.Lec_Num
    ? `Lec ${room.Lec_Num}`
    : room.Lab_Num
      ? `Lab ${room.Lab_Num}`
      : room.CR_Num
        ? `CR ${room.CR_Num}`
        : `#${room.Room_ID}`;
  return `${room.Room_Type} (${code})`;
}
