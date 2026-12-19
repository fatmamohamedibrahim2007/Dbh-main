// Strict TypeScript definitions aligned 1:1 to dbo.* tables in database/HTI.sql

export type PaymentMethod = 'Cash' | 'Wallet' | 'Credit Card';

export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Wallet', 'Credit Card'];

export const DAYS_OF_WEEK: Array<{ value: number; label: string }> = [
  { value: 1, label: 'السبت' },
  { value: 2, label: 'الأحد' },
  { value: 3, label: 'الإثنين' },
  { value: 4, label: 'الثلاثاء' },
  { value: 5, label: 'الأربعاء' },
  { value: 6, label: 'الخميس' },
  { value: 7, label: 'الجمعة' },
];

export interface DepartmentRecord {
  Department_ID: number;
  Department_Name: string;
  Department_Description: string | null;
}

export interface AcademicDepartmentRecord {
  AD_ID: number;
  AD_Name: string;
  Department_ID: number;
  Head_Employee_ID: number | null;
}

export interface AdministrativeDepartmentRecord {
  Admin_Department_ID: number;
  Employee_ID: number | null;
  Office_No: string | null;
  Contact_No: string | null;
}

export interface EmployeeRecord {
  Employee_ID: number;
  First_Name: string;
  Last_Name: string | null;
  National_ID: string | null;
  Employee_Number: string | null;
  Email: string | null;
  Address_State: string | null;
  Address_City: string | null;
  Address_Country: string | null;
  Admin_Department_ID: number | null;
}

export interface AcademicDepartmentStaffRecord {
  AD_ID: number;
  Employee_ID: number;
  Job_Title: string | null;
  Is_Department_Head: boolean;
}

export interface EmployeePhoneRecord {
  Employee_ID: number;
  Phone_Number: string;
}

export interface AdministrationRecord {
  Admin_ID: number;
  Admin_Name: string;
  Admin_Type: string | null;
  Location: string | null;
  Contact_No: string | null;
  Employee_ID: number | null;
}

export interface AdminDepartmentUnitRecord {
  Unit_ID: number;
  Admin_Department_ID: number;
  Unit_Name: string;
}

export interface ControlRecord {
  Control_ID: number;
  Control_Name: string;
  Floor: number | null;
  AD_ID: number | null;
  Total_Students_Processed: number;
  Responsible_Employee_ID: number | null;
}

export interface StudentRecord {
  Student_ID: number;
  Admission_Year: number;
  First_Name: string;
  Last_Name: string | null;
  Date_of_Birth: string | null;
  AD_ID: number;
  Academic_Status: string;
  Email: string | null;
  Gender: string | null;
  Street: string | null;
  City: string | null;
  Country: string | null;
}

export interface StudentPhoneRecord {
  Student_ID: number;
  Phone_Number: string;
}

export interface AlumniRecord {
  Alumni_ID: number;
  Student_ID: number;
  GPA: number | null;
  Graduation_Year: number;
  AD_ID: number;
}

export interface FinancialRecord {
  Account_ID: number;
  Student_ID: number;
  Total_Fees: number;
  Paid_Amount: number;
  Remaining_Balance: number; // SQL computed PERSISTED column (read-only)
  Payment_Status: string | null;
  Payment_Method: PaymentMethod | null;
}

export interface LibraryRecord {
  Library_ID: number;
  Floor: number | null;
  Total_Books: number;
}

export interface LibraryBorrowingRecord {
  Library_ID: number;
  Student_ID: number;
  Borrow_Date: string;
  Return_Date: string | null;
}

export interface RoomRecord {
  Room_ID: number;
  Room_Type: string;
  Lec_Num: number | null;
  Lab_Num: number | null;
  CR_Num: number | null;
  Floor: number | null;
  Capacity: number;
  Instructor_ID: number | null;
}

export interface CourseRecord {
  Course_ID: number;
  Course_Name: string;
  Credit_Hours: number;
  Instructor_ID: number | null;
  AD_ID: number;
}

export interface RoomCourseRecord {
  Room_Course_ID: number;
  Room_ID: number;
  Course_ID: number;
  Day_Of_Week: number; // 1=Saturday .. 7=Friday
  Start_Time: string; // HH:mm:ss
  End_Time: string; // HH:mm:ss
}

export interface StudentRoomEnrollmentRecord {
  Student_ID: number;
  Room_Course_ID: number;
  Enrollment_Status: string;
}

export interface CafeteriaRecord {
  Cafeteria_ID: number;
  Cafeteria_Name: string;
  Manager_ID: number | null;
  Admin_Department_ID: number | null;
}

export interface ProductRecord {
  Product_ID: number;
  Product_Name: string;
  Category: string | null;
  Price: number;
  Availability: boolean;
  Cafeteria_ID: number;
}

export interface HtiDatabaseState {
  departments: DepartmentRecord[];
  academicDepartments: AcademicDepartmentRecord[];
  administrativeDepartments: AdministrativeDepartmentRecord[];
  employees: EmployeeRecord[];
  academicDepartmentStaff: AcademicDepartmentStaffRecord[];
  employeePhones: EmployeePhoneRecord[];
  administrations: AdministrationRecord[];
  adminDepartmentUnits: AdminDepartmentUnitRecord[];
  controls: ControlRecord[];
  students: StudentRecord[];
  studentPhones: StudentPhoneRecord[];
  alumni: AlumniRecord[];
  financials: FinancialRecord[];
  libraries: LibraryRecord[];
  libraryBorrowings: LibraryBorrowingRecord[];
  rooms: RoomRecord[];
  courses: CourseRecord[];
  roomCourses: RoomCourseRecord[];
  studentRoomEnrollments: StudentRoomEnrollmentRecord[];
  cafeterias: CafeteriaRecord[];
  products: ProductRecord[];
}

export interface HtiSummary {
  Department: number;
  Academic_Department: number;
  Administrative_Department: number;
  Employee: number;
  Academic_Department_Staff: number;
  Employee_Phone: number;
  Administration: number;
  Admin_Department_Units: number;
  Control: number;
  Students: number;
  Student_Phone: number;
  Alumni: number;
  Financials: number;
  Library: number;
  Library_Borrowing: number;
  Rooms: number;
  Course: number;
  Room_Course: number;
  Student_Room_Enrollment: number;
  Cafeteria: number;
  Product: number;
  Total_Room_Capacity: number;
  Total_Library_Books: number;
}

export type PortalPage =
  | 'home'
  | 'departments'
  | 'staff'
  | 'students'
  | 'facilities'
  | 'admin';

export const EMPTY_HTI_DB: HtiDatabaseState = {
  departments: [],
  academicDepartments: [],
  administrativeDepartments: [],
  employees: [],
  academicDepartmentStaff: [],
  employeePhones: [],
  administrations: [],
  adminDepartmentUnits: [],
  controls: [],
  students: [],
  studentPhones: [],
  alumni: [],
  financials: [],
  libraries: [],
  libraryBorrowings: [],
  rooms: [],
  courses: [],
  roomCourses: [],
  studentRoomEnrollments: [],
  cafeterias: [],
  products: [],
};
