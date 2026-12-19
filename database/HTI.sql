/*==============================================================
  HTI DATABASE
==============================================================*/
IF DB_ID(N'HTI') IS NULL
BEGIN
    CREATE DATABASE HTI;
END;
GO

USE HTI;
GO

SET NOCOUNT ON;
GO

/*==============================================================
  1. DEPARTMENTS
==============================================================*/
CREATE TABLE dbo.Department (
    Department_ID INT IDENTITY(1,1) CONSTRAINT PK_Department PRIMARY KEY,
    Department_Name NVARCHAR(100) NOT NULL CONSTRAINT UQ_Department_Name UNIQUE,
    Department_Description NVARCHAR(255) NULL
);
GO

CREATE TABLE dbo.Academic_Department (
    AD_ID INT IDENTITY(1,1) CONSTRAINT PK_Academic_Department PRIMARY KEY,
    AD_Name NVARCHAR(100) NOT NULL CONSTRAINT UQ_Academic_Department_Name UNIQUE,
    Department_ID INT NOT NULL CONSTRAINT UQ_Academic_Department_Department UNIQUE,
    Head_Employee_ID INT NULL,
    CONSTRAINT FK_AcademicDepartment_Department FOREIGN KEY (Department_ID)
        REFERENCES dbo.Department(Department_ID)
);
GO

/*==============================================================
  2. ADMINISTRATIVE DEPARTMENT AND EMPLOYEES
==============================================================*/
CREATE TABLE dbo.Administrative_Department (
    Admin_Department_ID INT IDENTITY(1,1) CONSTRAINT PK_Administrative_Department PRIMARY KEY,
    Employee_ID INT NULL,
    Office_No NVARCHAR(20) NULL,
    Contact_No NVARCHAR(20) NULL
);
GO

CREATE TABLE dbo.Employee (
    Employee_ID INT IDENTITY(1,1) CONSTRAINT PK_Employee PRIMARY KEY,
    First_Name NVARCHAR(50) NOT NULL,
    Last_Name NVARCHAR(50) NULL,
    National_ID NVARCHAR(30) NULL CONSTRAINT UQ_Employee_National_ID UNIQUE,
    Employee_Number NVARCHAR(30) NULL CONSTRAINT UQ_Employee_Number UNIQUE,
    Email NVARCHAR(100) NULL,
    Address_State NVARCHAR(50) NULL,
    Address_City NVARCHAR(50) NULL,
    Address_Country NVARCHAR(50) NULL,
    Admin_Department_ID INT NULL,
    CONSTRAINT FK_Employee_AdminDepartment FOREIGN KEY (Admin_Department_ID)
        REFERENCES dbo.Administrative_Department(Admin_Department_ID)
);
GO

/* The administrative department can identify its responsible employee.
   This FK is added after Employee exists to avoid a creation-order cycle. */
ALTER TABLE dbo.Administrative_Department
ADD CONSTRAINT FK_AdminDepartment_Employee FOREIGN KEY (Employee_ID)
    REFERENCES dbo.Employee(Employee_ID);
GO

/* One employee may work in more than one academic department. */
CREATE TABLE dbo.Academic_Department_Staff (
    AD_ID INT NOT NULL,
    Employee_ID INT NOT NULL,
    Job_Title NVARCHAR(100) NULL,
    Is_Department_Head BIT NOT NULL CONSTRAINT DF_ADStaff_IsHead DEFAULT (0),
    CONSTRAINT PK_Academic_Department_Staff PRIMARY KEY (AD_ID, Employee_ID),
    CONSTRAINT FK_ADStaff_AcademicDepartment FOREIGN KEY (AD_ID)
        REFERENCES dbo.Academic_Department(AD_ID),
    CONSTRAINT FK_ADStaff_Employee FOREIGN KEY (Employee_ID)
        REFERENCES dbo.Employee(Employee_ID)
);
GO

ALTER TABLE dbo.Academic_Department
ADD CONSTRAINT FK_AcademicDepartment_Head FOREIGN KEY (Head_Employee_ID)
    REFERENCES dbo.Employee(Employee_ID);
GO

CREATE TABLE dbo.Employee_Phone (
    Employee_ID INT NOT NULL,
    Phone_Number NVARCHAR(20) NOT NULL,
    CONSTRAINT PK_Employee_Phone PRIMARY KEY (Employee_ID, Phone_Number),
    CONSTRAINT FK_EmployeePhone_Employee FOREIGN KEY (Employee_ID)
        REFERENCES dbo.Employee(Employee_ID)
);
GO

/*==============================================================
  3. ADMINISTRATION / ADMINISTRATIVE UNITS / CONTROL
==============================================================*/
CREATE TABLE dbo.Administration (
    Admin_ID INT IDENTITY(1,1) CONSTRAINT PK_Administration PRIMARY KEY,
    Admin_Name NVARCHAR(100) NOT NULL,
    Admin_Type NVARCHAR(100) NULL,
    Location NVARCHAR(150) NULL,
    Contact_No NVARCHAR(20) NULL,
    Employee_ID INT NULL,
    CONSTRAINT FK_Administration_Employee FOREIGN KEY (Employee_ID)
        REFERENCES dbo.Employee(Employee_ID)
);
GO

CREATE TABLE dbo.Admin_Department_Units (
    Unit_ID INT IDENTITY(1,1) CONSTRAINT PK_Admin_Department_Units PRIMARY KEY,
    Admin_Department_ID INT NOT NULL,
    Unit_Name NVARCHAR(100) NOT NULL,
    CONSTRAINT FK_AdminUnits_AdminDepartment FOREIGN KEY (Admin_Department_ID)
        REFERENCES dbo.Administrative_Department(Admin_Department_ID)
);
GO

CREATE TABLE dbo.Control (
    Control_ID INT IDENTITY(1,1) CONSTRAINT PK_Control PRIMARY KEY,
    Control_Name NVARCHAR(100) NOT NULL,
    Floor INT NULL,
    AD_ID INT NULL,
    Total_Students_Processed INT NOT NULL CONSTRAINT DF_Control_Total DEFAULT (0),
    Responsible_Employee_ID INT NULL,
    CONSTRAINT FK_Control_AcademicDepartment FOREIGN KEY (AD_ID)
        REFERENCES dbo.Academic_Department(AD_ID),
    CONSTRAINT FK_Control_Employee FOREIGN KEY (Responsible_Employee_ID)
        REFERENCES dbo.Employee(Employee_ID),
    CONSTRAINT CK_Control_Total CHECK (Total_Students_Processed >= 0)
);
GO

/*==============================================================
  4. STUDENTS AND ALUMNI
==============================================================*/
CREATE TABLE dbo.Students (
    Student_ID INT NOT NULL CONSTRAINT PK_Students PRIMARY KEY,
    Admission_Year SMALLINT NOT NULL,
    First_Name NVARCHAR(50) NOT NULL,
    Last_Name NVARCHAR(50) NULL,
    Date_of_Birth DATE NULL,
    AD_ID INT NOT NULL,
    Academic_Status NVARCHAR(50) NOT NULL CONSTRAINT DF_Students_Status DEFAULT (N'Active'),
    Email NVARCHAR(100) NULL,
    Gender NVARCHAR(20) NULL,
    Street NVARCHAR(100) NULL,
    City NVARCHAR(50) NULL,
    Country NVARCHAR(50) NULL,
    CONSTRAINT FK_Students_AcademicDepartment FOREIGN KEY (AD_ID)
        REFERENCES dbo.Academic_Department(AD_ID),
    CONSTRAINT CK_Students_AdmissionYear CHECK (Admission_Year BETWEEN 2022 AND 2099),
    CONSTRAINT CK_Students_StudentID CHECK (Student_ID BETWEEN 10000 AND 999999)
);
GO

CREATE TABLE dbo.Student_Phone (
    Student_ID INT NOT NULL,
    Phone_Number NVARCHAR(20) NOT NULL,
    CONSTRAINT PK_Student_Phone PRIMARY KEY (Student_ID, Phone_Number),
    CONSTRAINT FK_StudentPhone_Student FOREIGN KEY (Student_ID)
        REFERENCES dbo.Students(Student_ID)
);
GO

CREATE TABLE dbo.Alumni (
    Alumni_ID INT IDENTITY(1,1) CONSTRAINT PK_Alumni PRIMARY KEY,
    Student_ID INT NOT NULL CONSTRAINT UQ_Alumni_Student UNIQUE,
    GPA DECIMAL(4,2) NULL,
    Graduation_Year SMALLINT NOT NULL,
    AD_ID INT NOT NULL,
    CONSTRAINT FK_Alumni_Student FOREIGN KEY (Student_ID)
        REFERENCES dbo.Students(Student_ID),
    CONSTRAINT FK_Alumni_AcademicDepartment FOREIGN KEY (AD_ID)
        REFERENCES dbo.Academic_Department(AD_ID),
    CONSTRAINT CK_Alumni_GPA CHECK (GPA IS NULL OR GPA BETWEEN 0 AND 4),
    CONSTRAINT CK_Alumni_GraduationYear CHECK (Graduation_Year >= 2022)
);
GO

/*==============================================================
  5. FINANCIALS
==============================================================*/
CREATE TABLE dbo.Financials (
    Account_ID INT IDENTITY(1,1) CONSTRAINT PK_Financials PRIMARY KEY,
    Student_ID INT NOT NULL,
    Total_Fees DECIMAL(10,2) NOT NULL,
    Paid_Amount DECIMAL(10,2) NOT NULL CONSTRAINT DF_Financials_Paid DEFAULT (0),
    Remaining_Balance AS (Total_Fees - Paid_Amount) PERSISTED,
    Payment_Status NVARCHAR(30) NULL,
    Payment_Method NVARCHAR(30) NULL,
    CONSTRAINT FK_Financials_Student FOREIGN KEY (Student_ID)
        REFERENCES dbo.Students(Student_ID),
    CONSTRAINT CK_Financials_Amounts CHECK
        (Total_Fees >= 0 AND Paid_Amount >= 0 AND Paid_Amount <= Total_Fees),
    CONSTRAINT CK_Financials_Method CHECK
        (Payment_Method IS NULL OR Payment_Method IN (N'Cash', N'Wallet', N'Credit Card'))
);
GO

/*==============================================================
  6. LIBRARY AND BORROWING
==============================================================*/
CREATE TABLE dbo.Library (
    Library_ID INT IDENTITY(1,1) CONSTRAINT PK_Library PRIMARY KEY,
    Floor INT NULL,
    Total_Books INT NOT NULL CONSTRAINT DF_Library_TotalBooks DEFAULT (0),
    CONSTRAINT CK_Library_TotalBooks CHECK (Total_Books >= 0)
);
GO

CREATE TABLE dbo.Library_Borrowing (
    Library_ID INT NOT NULL,
    Student_ID INT NOT NULL,
    Borrow_Date DATE NOT NULL,
    Return_Date DATE NULL,
    CONSTRAINT PK_Library_Borrowing PRIMARY KEY (Library_ID, Student_ID, Borrow_Date),
    CONSTRAINT FK_LibraryBorrowing_Library FOREIGN KEY (Library_ID)
        REFERENCES dbo.Library(Library_ID),
    CONSTRAINT FK_LibraryBorrowing_Student FOREIGN KEY (Student_ID)
        REFERENCES dbo.Students(Student_ID),
    CONSTRAINT CK_LibraryBorrowing_Dates CHECK
        (Return_Date IS NULL OR Return_Date >= Borrow_Date)
);
GO

/*==============================================================
  7. ROOMS, COURSES AND FIXED TIMETABLE
==============================================================*/
CREATE TABLE dbo.Rooms (
    Room_ID INT IDENTITY(1,1) CONSTRAINT PK_Rooms PRIMARY KEY,
    Room_Type NVARCHAR(50) NOT NULL,
    Lec_Num INT NULL,
    Lab_Num INT NULL,
    CR_Num INT NULL,
    Floor INT NULL,
    Capacity INT NOT NULL,
    Instructor_ID INT NULL,
    CONSTRAINT FK_Rooms_Instructor FOREIGN KEY (Instructor_ID)
        REFERENCES dbo.Employee(Employee_ID),
    CONSTRAINT CK_Rooms_Capacity CHECK (Capacity > 0)
);
GO

CREATE TABLE dbo.Course (
    Course_ID INT IDENTITY(1,1) CONSTRAINT PK_Course PRIMARY KEY,
    Course_Name NVARCHAR(100) NOT NULL,
    Credit_Hours INT NOT NULL,
    Instructor_ID INT NULL,
    AD_ID INT NOT NULL,
    CONSTRAINT FK_Course_Instructor FOREIGN KEY (Instructor_ID)
        REFERENCES dbo.Employee(Employee_ID),
    CONSTRAINT FK_Course_AcademicDepartment FOREIGN KEY (AD_ID)
        REFERENCES dbo.Academic_Department(AD_ID),
    CONSTRAINT CK_Course_CreditHours CHECK (Credit_Hours > 0)
);
GO

/* A row represents a course's official scheduled room and time.
   Students are assigned by the institute; they do not self-register courses. */
CREATE TABLE dbo.Room_Course (
    Room_Course_ID INT IDENTITY(1,1) CONSTRAINT PK_Room_Course PRIMARY KEY,
    Room_ID INT NOT NULL,
    Course_ID INT NOT NULL,
    Day_Of_Week TINYINT NOT NULL, -- 1=Saturday ... 6=Thursday; 7=Friday
    Start_Time TIME(0) NOT NULL,
    End_Time TIME(0) NOT NULL,
    CONSTRAINT FK_RoomCourse_Room FOREIGN KEY (Room_ID)
        REFERENCES dbo.Rooms(Room_ID),
    CONSTRAINT FK_RoomCourse_Course FOREIGN KEY (Course_ID)
        REFERENCES dbo.Course(Course_ID),
    CONSTRAINT UQ_RoomCourse_CourseDay UNIQUE (Course_ID, Day_Of_Week),
    CONSTRAINT CK_RoomCourse_Day CHECK (Day_Of_Week BETWEEN 1 AND 7),
    CONSTRAINT CK_RoomCourse_Time CHECK (End_Time > Start_Time)
);
GO

CREATE TABLE dbo.Student_Room_Enrollment (
    Student_ID INT NOT NULL,
    Room_Course_ID INT NOT NULL,
    Enrollment_Status NVARCHAR(50) NOT NULL CONSTRAINT DF_StudentRoom_Status DEFAULT (N'Assigned'),
    CONSTRAINT PK_Student_Room_Enrollment PRIMARY KEY (Student_ID, Room_Course_ID),
    CONSTRAINT FK_StudentRoom_Student FOREIGN KEY (Student_ID)
        REFERENCES dbo.Students(Student_ID),
    CONSTRAINT FK_StudentRoom_RoomCourse FOREIGN KEY (Room_Course_ID)
        REFERENCES dbo.Room_Course(Room_Course_ID)
);
GO

/* Prevent the same room from being scheduled in overlapping periods
   on the same day, and prevent an instructor from teaching two classes
   at overlapping times on the same day. */
CREATE TRIGGER dbo.TR_RoomCourse_NoRoomOrInstructorOverlap
ON dbo.Room_Course
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.Room_Course rc
          ON rc.Day_Of_Week = i.Day_Of_Week
         AND rc.Room_Course_ID <> i.Room_Course_ID
         AND i.Start_Time < rc.End_Time
         AND i.End_Time > rc.Start_Time
         AND rc.Room_ID = i.Room_ID
    )
    BEGIN
        RAISERROR(N'This room is already scheduled during an overlapping time.', 16, 1);
        ROLLBACK TRANSACTION;
        RETURN;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.Course ci ON ci.Course_ID = i.Course_ID
        JOIN dbo.Room_Course rc
          ON rc.Day_Of_Week = i.Day_Of_Week
         AND rc.Room_Course_ID <> i.Room_Course_ID
         AND i.Start_Time < rc.End_Time
         AND i.End_Time > rc.Start_Time
        JOIN dbo.Course cr ON cr.Course_ID = rc.Course_ID
        WHERE ci.Instructor_ID IS NOT NULL
          AND ci.Instructor_ID = cr.Instructor_ID
    )
    BEGIN
        RAISERROR(N'This instructor is already scheduled during an overlapping time.', 16, 1);
        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO

/* Prevent assigning one student to two different classes/rooms at
   overlapping times on the same day. */
CREATE TRIGGER dbo.TR_StudentRoom_NoTimeOverlap
ON dbo.Student_Room_Enrollment
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.Room_Course newrc ON newrc.Room_Course_ID = i.Room_Course_ID
        JOIN dbo.Student_Room_Enrollment sre
          ON sre.Student_ID = i.Student_ID
         AND sre.Room_Course_ID <> i.Room_Course_ID
        JOIN dbo.Room_Course oldrc ON oldrc.Room_Course_ID = sre.Room_Course_ID
        WHERE newrc.Day_Of_Week = oldrc.Day_Of_Week
          AND newrc.Start_Time < oldrc.End_Time
          AND newrc.End_Time > oldrc.Start_Time
    )
    BEGIN
        RAISERROR(N'The student cannot be assigned to two rooms/classes at overlapping times.', 16, 1);
        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO

/*==============================================================
  8. CAFETERIA AND PRODUCTS
==============================================================*/
CREATE TABLE dbo.Cafeteria (
    Cafeteria_ID INT IDENTITY(1,1) CONSTRAINT PK_Cafeteria PRIMARY KEY,
    Cafeteria_Name NVARCHAR(100) NOT NULL,
    Manager_ID INT NULL,
    Admin_Department_ID INT NULL CONSTRAINT UQ_Cafeteria_AdminDepartment UNIQUE,
    CONSTRAINT FK_Cafeteria_Manager FOREIGN KEY (Manager_ID)
        REFERENCES dbo.Employee(Employee_ID),
    CONSTRAINT FK_Cafeteria_AdminDepartment FOREIGN KEY (Admin_Department_ID)
        REFERENCES dbo.Administrative_Department(Admin_Department_ID)
);
GO

CREATE TABLE dbo.Product (
    Product_ID INT IDENTITY(1,1) CONSTRAINT PK_Product PRIMARY KEY,
    Product_Name NVARCHAR(100) NOT NULL,
    Category NVARCHAR(50) NULL,
    Price DECIMAL(10,2) NOT NULL,
    Availability BIT NOT NULL CONSTRAINT DF_Product_Availability DEFAULT (1),
    Cafeteria_ID INT NOT NULL,
    CONSTRAINT FK_Product_Cafeteria FOREIGN KEY (Cafeteria_ID)
        REFERENCES dbo.Cafeteria(Cafeteria_ID),
    CONSTRAINT CK_Product_Price CHECK (Price >= 0)
);
GO

/*==============================================================
  9. SAMPLE DATA: FOUR ACADEMIC DEPARTMENTS
==============================================================*/
INSERT INTO dbo.Department (Department_Name, Department_Description)
VALUES
(N'برمجة', N'قسم البرمجة'),
(N'ميكاترونيكس', N'قسم الميكاترونيكس'),
(N'شبكات', N'قسم الشبكات'),
(N'طاقة جديدة ومتجددة', N'قسم الطاقة الجديدة والمتجددة');
GO

INSERT INTO dbo.Academic_Department (AD_Name, Department_ID)
SELECT d.Department_Name, d.Department_ID
FROM dbo.Department AS d;
GO

/*==============================================================
  10. SAMPLE EMPLOYEES
==============================================================*/
INSERT INTO dbo.Employee
(First_Name, Last_Name, National_ID, Employee_Number, Email)
VALUES
(N'حاتم', N'الخشاب', N'TEST-NID-001', N'EMP001', N'employee001@example.edu'),
(N'محمد', N'أبو عقيل', N'TEST-NID-002', N'EMP002', N'employee002@example.edu'),
(N'محمد', N'جمال', N'TEST-NID-003', N'EMP003', N'employee003@example.edu'),
(N'محمد', N'غالب', N'TEST-NID-004', N'EMP004', N'employee004@example.edu'),
(N'شيماء', N'جميل', N'TEST-NID-005', N'EMP005', N'employee005@example.edu'),
(N'سميحة', NULL, N'TEST-NID-006', N'EMP006', N'employee006@example.edu'),
(N'أحمد', N'أبو عقيل', N'TEST-NID-007', N'EMP007', N'employee007@example.edu'),
(N'رانيا', N'عبد الحميد', N'TEST-NID-008', N'EMP008', N'employee008@example.edu'),
(N'حاتم', NULL, N'TEST-NID-009', N'EMP009', N'employee009@example.edu'),
(N'هناء', N'غريب', N'TEST-NID-010', N'EMP010', N'employee010@example.edu'),
(N'إسراء', N'رسلان', N'TEST-NID-011', N'EMP011', N'employee011@example.edu'),
(N'هاجر', N'محمد', N'TEST-NID-012', N'EMP012', N'employee012@example.edu'),
(N'نبيل', N'الداخلي', N'TEST-NID-013', N'EMP013', N'employee013@example.edu'),
(N'هناء', NULL, N'TEST-NID-014', N'EMP014', N'employee014@example.edu'),
(N'إبراهيم', N'علي', N'TEST-NID-015', N'EMP015', N'employee015@example.edu'),
(N'أحمد', N'عثمان', N'TEST-NID-016', N'EMP016', N'employee016@example.edu'),
(N'ياسر', N'رجائي', N'TEST-NID-017', N'EMP017', N'employee017@example.edu'),
(N'عبد الفتاح', N'رجائي', N'TEST-NID-018', N'EMP018', N'employee018@example.edu'),
(N'محمد', N'جابر', N'TEST-NID-019', N'EMP019', N'employee019@example.edu');
GO

/* Link the four academic departments to their heads. */
UPDATE ad SET Head_Employee_ID = e.Employee_ID
FROM dbo.Academic_Department ad
JOIN dbo.Employee e ON
    (ad.AD_Name = N'برمجة' AND e.Employee_Number = N'EMP001') OR
    (ad.AD_Name = N'ميكاترونيكس' AND e.Employee_Number = N'EMP002') OR
    (ad.AD_Name = N'شبكات' AND e.Employee_Number = N'EMP003') OR
    (ad.AD_Name = N'طاقة جديدة ومتجددة' AND e.Employee_Number = N'EMP004');
GO

/* Staff memberships. Israa is intentionally assigned to two departments. */
INSERT INTO dbo.Academic_Department_Staff (AD_ID, Employee_ID, Job_Title, Is_Department_Head)
SELECT ad.AD_ID, e.Employee_ID, v.Job_Title, v.Is_Head
FROM (VALUES
 (N'برمجة', N'EMP001', N'رئيس قسم', 1),
 (N'ميكاترونيكس', N'EMP002', N'رئيس قسم', 1),
 (N'شبكات', N'EMP003', N'رئيس قسم', 1),
 (N'طاقة جديدة ومتجددة', N'EMP004', N'رئيس قسم', 1),
 (N'طاقة جديدة ومتجددة', N'EMP005', N'موظفة بالقسم', 0),
 (N'طاقة جديدة ومتجددة', N'EMP006', N'موظفة بالقسم', 0),
 (N'ميكاترونيكس', N'EMP007', N'موظف بالقسم', 0),
 (N'ميكاترونيكس', N'EMP008', N'موظفة بالقسم', 0),
 (N'شبكات', N'EMP009', N'موظف بالقسم', 0),
 (N'شبكات', N'EMP010', N'موظفة بالقسم', 0),
 (N'شبكات', N'EMP011', N'موظفة بالقسم', 0),
 (N'برمجة', N'EMP012', N'موظفة بالقسم', 0),
 (N'برمجة', N'EMP013', N'موظف بالقسم', 0),
 (N'برمجة', N'EMP014', N'موظفة بالقسم', 0),
 (N'برمجة', N'EMP011', N'موظفة بالقسم', 0)
) v(AD_Name, Employee_Number, Job_Title, Is_Head)
JOIN dbo.Academic_Department ad ON ad.AD_Name = v.AD_Name
JOIN dbo.Employee e ON e.Employee_Number = v.Employee_Number;
GO

/*==============================================================
  11. ADMINISTRATIVE SAMPLE DATA
==============================================================*/
INSERT INTO dbo.Administrative_Department (Office_No, Contact_No, Employee_ID)
SELECT N'A-101', N'01000000001', Employee_ID
FROM dbo.Employee WHERE Employee_Number = N'EMP015';
GO

UPDATE dbo.Employee
SET Admin_Department_ID = (SELECT TOP (1) Admin_Department_ID
                           FROM dbo.Administrative_Department)
WHERE Employee_Number IN (N'EMP015', N'EMP016', N'EMP017', N'EMP018', N'EMP019');
GO

INSERT INTO dbo.Administration (Admin_Name, Admin_Type, Location, Contact_No, Employee_ID)
SELECT N'إدارة المعهد', N'إدارة رئيسية', N'المبنى الإداري', N'01000000001', Employee_ID
FROM dbo.Employee WHERE Employee_Number = N'EMP015';
GO

INSERT INTO dbo.Admin_Department_Units (Admin_Department_ID, Unit_Name)
SELECT Admin_Department_ID, v.Unit_Name
FROM dbo.Administrative_Department
CROSS JOIN (VALUES (N'شؤون الطلاب'), (N'رعاية الشباب'), (N'الدعم الفني'),
                   (N'الموارد البشرية'), (N'مكاتب أعضاء هيئة التدريس')) v(Unit_Name);
GO

INSERT INTO dbo.Control (Control_Name, Floor, AD_ID, Total_Students_Processed, Responsible_Employee_ID)
SELECT N'كنترول ' + ad.AD_Name, 1, ad.AD_ID, 0, ad.Head_Employee_ID
FROM dbo.Academic_Department ad;
GO

INSERT INTO dbo.Employee_Phone (Employee_ID, Phone_Number)
SELECT Employee_ID, N'010000000' + RIGHT(Employee_Number, 3)
FROM dbo.Employee;
GO

/*==============================================================
  12. STUDENT ID GENERATION PROCEDURE
==============================================================*/
CREATE PROCEDURE dbo.AddStudent
    @Admission_Year SMALLINT,
    @First_Name NVARCHAR(50),
    @Last_Name NVARCHAR(50) = NULL,
    @AD_ID INT,
    @Date_of_Birth DATE = NULL,
    @Academic_Status NVARCHAR(50) = N'Active',
    @Email NVARCHAR(100) = NULL,
    @Gender NVARCHAR(20) = NULL,
    @Street NVARCHAR(100) = NULL,
    @City NVARCHAR(50) = NULL,
    @Country NVARCHAR(50) = N'Egypt'
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Admission_Year < 2022 OR @Admission_Year > 2099
        THROW 50001, 'Admission year must be between 2022 and 2099.', 1;

    DECLARE @Student_ID INT;
    DECLARE @Prefix INT = (@Admission_Year % 100) * 10000;

    BEGIN TRANSACTION;

    SELECT @Student_ID = ISNULL(MAX(Student_ID), @Prefix) + 1
    FROM dbo.Students WITH (UPDLOCK, HOLDLOCK)
    WHERE Admission_Year = @Admission_Year;

    IF @Student_ID > @Prefix + 9999
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50002, 'The admission year has reached the 9999 student limit.', 1;
    END;

    INSERT INTO dbo.Students
    (Student_ID, Admission_Year, First_Name, Last_Name, Date_of_Birth,
     AD_ID, Academic_Status, Email, Gender, Street, City, Country)
    VALUES
    (@Student_ID, @Admission_Year, @First_Name, @Last_Name, @Date_of_Birth,
     @AD_ID, @Academic_Status, @Email, @Gender, @Street, @City, @Country);

    COMMIT TRANSACTION;
    SELECT @Student_ID AS New_Student_ID;
END;
GO

PRINT N'HTI database schema and sample staff data created successfully.';
GO
