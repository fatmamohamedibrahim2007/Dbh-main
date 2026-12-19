using System.Data;
using System.Globalization;
using System.Text.Json;
using HtiApi;
using Microsoft.Data.SqlClient;

// Load .env from backend directory if present
var contentRoot = Directory.GetCurrentDirectory();
EnvLoader.Load(Path.Combine(contentRoot, ".env"));

var connStr = Environment.GetEnvironmentVariable("DB_CONNECTION_STRING")
    ?? "Server=(localdb)\\MSSQLLocalDB;Database=HTI;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;";
var sqlScriptPath = Environment.GetEnvironmentVariable("SQL_SCRIPT_PATH")
    ?? Path.Combine(contentRoot, "..", "database", "HTI.sql");
if (!Path.IsPathRooted(sqlScriptPath))
{
    sqlScriptPath = Path.GetFullPath(Path.Combine(contentRoot, sqlScriptPath));
}

// Optional CLI modes: --init-db or --reset-db
if (args.Contains("--reset-db", StringComparer.OrdinalIgnoreCase))
{
    await SqlScriptRunner.EnsureDatabaseAsync(connStr, sqlScriptPath, forceReset: true);
    Console.WriteLine("HTI database recreated and seeded successfully.");
    return;
}
if (args.Contains("--init-db", StringComparer.OrdinalIgnoreCase))
{
    await SqlScriptRunner.EnsureDatabaseAsync(connStr, sqlScriptPath, forceReset: false);
    Console.WriteLine("HTI database verified and seeded if empty.");
    return;
}

// Ensure HTI database exists on startup
await SqlScriptRunner.EnsureDatabaseAsync(connStr, sqlScriptPath, forceReset: false);

var port = Environment.GetEnvironmentVariable("PORT") ?? "5050";
var corsOrigins = (Environment.GetEnvironmentVariable("CORS_ORIGINS")
    ?? "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

builder.Services.ConfigureHttpJsonOptions(opts =>
{
    // Preserve exact SQL column casing (e.g. Department_ID, First_Name)
    opts.SerializerOptions.PropertyNamingPolicy = null;
    opts.SerializerOptions.DictionaryKeyPolicy = null;
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy.WithOrigins(corsOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();
app.UseCors("FrontendCors");

// Global JSON error handler for clean API responses
app.Use(async (ctx, next) =>
{
    try
    {
        await next();
    }
    catch (ArgumentException ex)
    {
        ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
        await ctx.Response.WriteAsJsonAsync(new { error = ex.Message });
    }
    catch (JsonException)
    {
        ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
        await ctx.Response.WriteAsJsonAsync(new { error = "Invalid JSON payload." });
    }
    catch (SqlException ex)
    {
        await SqlHelpers.MapSqlException(ex).ExecuteAsync(ctx);
    }
});

static object Required(object? val, string name) =>
    val ?? throw new ArgumentException($"Field '{name}' is required.");

// =========================================================================
// Health & Summary
// =========================================================================
app.MapGet("/api/health", async () =>
{
    var val = await SqlHelpers.ExecuteScalarAsync(connStr, "SELECT DB_NAME()");
    return Results.Ok(new { status = "ok", database = val?.ToString() });
});

app.MapGet("/api/summary", async () =>
{
    var sql = @"
SELECT
  (SELECT COUNT(*) FROM dbo.Department) AS Department,
  (SELECT COUNT(*) FROM dbo.Academic_Department) AS Academic_Department,
  (SELECT COUNT(*) FROM dbo.Administrative_Department) AS Administrative_Department,
  (SELECT COUNT(*) FROM dbo.Employee) AS Employee,
  (SELECT COUNT(*) FROM dbo.Academic_Department_Staff) AS Academic_Department_Staff,
  (SELECT COUNT(*) FROM dbo.Employee_Phone) AS Employee_Phone,
  (SELECT COUNT(*) FROM dbo.Administration) AS Administration,
  (SELECT COUNT(*) FROM dbo.Admin_Department_Units) AS Admin_Department_Units,
  (SELECT COUNT(*) FROM dbo.Control) AS Control,
  (SELECT COUNT(*) FROM dbo.Students) AS Students,
  (SELECT COUNT(*) FROM dbo.Student_Phone) AS Student_Phone,
  (SELECT COUNT(*) FROM dbo.Alumni) AS Alumni,
  (SELECT COUNT(*) FROM dbo.Financials) AS Financials,
  (SELECT COUNT(*) FROM dbo.Library) AS Library,
  (SELECT COUNT(*) FROM dbo.Library_Borrowing) AS Library_Borrowing,
  (SELECT COUNT(*) FROM dbo.Rooms) AS Rooms,
  (SELECT COUNT(*) FROM dbo.Course) AS Course,
  (SELECT COUNT(*) FROM dbo.Room_Course) AS Room_Course,
  (SELECT COUNT(*) FROM dbo.Student_Room_Enrollment) AS Student_Room_Enrollment,
  (SELECT COUNT(*) FROM dbo.Cafeteria) AS Cafeteria,
  (SELECT COUNT(*) FROM dbo.Product) AS Product,
  (SELECT ISNULL(SUM(Capacity), 0) FROM dbo.Rooms) AS Total_Room_Capacity,
  (SELECT ISNULL(SUM(Total_Books), 0) FROM dbo.Library) AS Total_Library_Books;";
    var row = await SqlHelpers.QuerySingleAsync(connStr, sql);
    return Results.Ok(row);
});

// =========================================================================
// 1. Department
// =========================================================================
app.MapGet("/api/departments", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Department_ID, Department_Name, Department_Description FROM dbo.Department ORDER BY Department_ID")));

app.MapGet("/api/departments/{id:int}", async (int id) =>
{
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        "SELECT Department_ID, Department_Name, Department_Description FROM dbo.Department WHERE Department_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return row is null ? Results.NotFound(new { error = "Department not found." }) : Results.Ok(row);
});

app.MapPost("/api/departments", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Department (Department_Name, Department_Description)
          OUTPUT INSERTED.Department_ID, INSERTED.Department_Name, INSERTED.Department_Description
          VALUES (@name, @desc)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Department_Name", 100), "Department_Name"), 100),
        SqlHelpers.Param("@desc", SqlDbType.NVarChar, b.GetString("Department_Description", 255), 255));
    return Results.Created($"/api/departments/{row!["Department_ID"]}", row);
});

app.MapPut("/api/departments/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Department
          SET Department_Name = @name, Department_Description = @desc
          OUTPUT INSERTED.Department_ID, INSERTED.Department_Name, INSERTED.Department_Description
          WHERE Department_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Department_Name", 100), "Department_Name"), 100),
        SqlHelpers.Param("@desc", SqlDbType.NVarChar, b.GetString("Department_Description", 255), 255));
    return row is null ? Results.NotFound(new { error = "Department not found." }) : Results.Ok(row);
});

app.MapDelete("/api/departments/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Department WHERE Department_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Department not found." }) : Results.NoContent();
});

// =========================================================================
// 2. Academic_Department
// =========================================================================
app.MapGet("/api/academic-departments", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT AD_ID, AD_Name, Department_ID, Head_Employee_ID FROM dbo.Academic_Department ORDER BY AD_ID")));

app.MapPost("/api/academic-departments", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Academic_Department (AD_Name, Department_ID, Head_Employee_ID)
          OUTPUT INSERTED.AD_ID, INSERTED.AD_Name, INSERTED.Department_ID, INSERTED.Head_Employee_ID
          VALUES (@name, @deptId, @headId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("AD_Name", 100), "AD_Name"), 100),
        SqlHelpers.Param("@deptId", SqlDbType.Int, Required(b.GetInt("Department_ID"), "Department_ID")),
        SqlHelpers.Param("@headId", SqlDbType.Int, b.GetInt("Head_Employee_ID")));
    return Results.Created($"/api/academic-departments/{row!["AD_ID"]}", row);
});

app.MapPut("/api/academic-departments/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Academic_Department
          SET AD_Name = @name, Department_ID = @deptId, Head_Employee_ID = @headId
          OUTPUT INSERTED.AD_ID, INSERTED.AD_Name, INSERTED.Department_ID, INSERTED.Head_Employee_ID
          WHERE AD_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("AD_Name", 100), "AD_Name"), 100),
        SqlHelpers.Param("@deptId", SqlDbType.Int, Required(b.GetInt("Department_ID"), "Department_ID")),
        SqlHelpers.Param("@headId", SqlDbType.Int, b.GetInt("Head_Employee_ID")));
    return row is null ? Results.NotFound(new { error = "Academic department not found." }) : Results.Ok(row);
});

app.MapDelete("/api/academic-departments/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Academic_Department WHERE AD_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Academic department not found." }) : Results.NoContent();
});

// =========================================================================
// 3. Administrative_Department
// =========================================================================
app.MapGet("/api/administrative-departments", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Admin_Department_ID, Employee_ID, Office_No, Contact_No FROM dbo.Administrative_Department ORDER BY Admin_Department_ID")));

app.MapPost("/api/administrative-departments", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Administrative_Department (Employee_ID, Office_No, Contact_No)
          OUTPUT INSERTED.Admin_Department_ID, INSERTED.Employee_ID, INSERTED.Office_No, INSERTED.Contact_No
          VALUES (@empId, @officeNo, @contactNo)",
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Employee_ID")),
        SqlHelpers.Param("@officeNo", SqlDbType.NVarChar, b.GetString("Office_No", 20), 20),
        SqlHelpers.Param("@contactNo", SqlDbType.NVarChar, b.GetString("Contact_No", 20), 20));
    return Results.Created($"/api/administrative-departments/{row!["Admin_Department_ID"]}", row);
});

app.MapPut("/api/administrative-departments/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Administrative_Department
          SET Employee_ID = @empId, Office_No = @officeNo, Contact_No = @contactNo
          OUTPUT INSERTED.Admin_Department_ID, INSERTED.Employee_ID, INSERTED.Office_No, INSERTED.Contact_No
          WHERE Admin_Department_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Employee_ID")),
        SqlHelpers.Param("@officeNo", SqlDbType.NVarChar, b.GetString("Office_No", 20), 20),
        SqlHelpers.Param("@contactNo", SqlDbType.NVarChar, b.GetString("Contact_No", 20), 20));
    return row is null ? Results.NotFound(new { error = "Administrative department not found." }) : Results.Ok(row);
});

app.MapDelete("/api/administrative-departments/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Administrative_Department WHERE Admin_Department_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Administrative department not found." }) : Results.NoContent();
});

// =========================================================================
// 4. Employee
// =========================================================================
const string EmployeeCols = "Employee_ID, First_Name, Last_Name, National_ID, Employee_Number, Email, Address_State, Address_City, Address_Country, Admin_Department_ID";
app.MapGet("/api/employees", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    $"SELECT {EmployeeCols} FROM dbo.Employee ORDER BY Employee_ID")));

app.MapPost("/api/employees", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Employee
            (First_Name, Last_Name, National_ID, Employee_Number, Email, Address_State, Address_City, Address_Country, Admin_Department_ID)
          OUTPUT INSERTED.Employee_ID, INSERTED.First_Name, INSERTED.Last_Name, INSERTED.National_ID, INSERTED.Employee_Number,
                 INSERTED.Email, INSERTED.Address_State, INSERTED.Address_City, INSERTED.Address_Country, INSERTED.Admin_Department_ID
          VALUES (@fn, @ln, @nid, @eno, @email, @state, @city, @country, @adminDeptId)",
        SqlHelpers.Param("@fn", SqlDbType.NVarChar, Required(b.GetString("First_Name", 50), "First_Name"), 50),
        SqlHelpers.Param("@ln", SqlDbType.NVarChar, b.GetString("Last_Name", 50), 50),
        SqlHelpers.Param("@nid", SqlDbType.NVarChar, b.GetString("National_ID", 30), 30),
        SqlHelpers.Param("@eno", SqlDbType.NVarChar, b.GetString("Employee_Number", 30), 30),
        SqlHelpers.Param("@email", SqlDbType.NVarChar, b.GetString("Email", 100), 100),
        SqlHelpers.Param("@state", SqlDbType.NVarChar, b.GetString("Address_State", 50), 50),
        SqlHelpers.Param("@city", SqlDbType.NVarChar, b.GetString("Address_City", 50), 50),
        SqlHelpers.Param("@country", SqlDbType.NVarChar, b.GetString("Address_Country", 50), 50),
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, b.GetInt("Admin_Department_ID")));
    return Results.Created($"/api/employees/{row!["Employee_ID"]}", row);
});

app.MapPut("/api/employees/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Employee
          SET First_Name = @fn, Last_Name = @ln, National_ID = @nid, Employee_Number = @eno,
              Email = @email, Address_State = @state, Address_City = @city,
              Address_Country = @country, Admin_Department_ID = @adminDeptId
          OUTPUT INSERTED.Employee_ID, INSERTED.First_Name, INSERTED.Last_Name, INSERTED.National_ID, INSERTED.Employee_Number,
                 INSERTED.Email, INSERTED.Address_State, INSERTED.Address_City, INSERTED.Address_Country, INSERTED.Admin_Department_ID
          WHERE Employee_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@fn", SqlDbType.NVarChar, Required(b.GetString("First_Name", 50), "First_Name"), 50),
        SqlHelpers.Param("@ln", SqlDbType.NVarChar, b.GetString("Last_Name", 50), 50),
        SqlHelpers.Param("@nid", SqlDbType.NVarChar, b.GetString("National_ID", 30), 30),
        SqlHelpers.Param("@eno", SqlDbType.NVarChar, b.GetString("Employee_Number", 30), 30),
        SqlHelpers.Param("@email", SqlDbType.NVarChar, b.GetString("Email", 100), 100),
        SqlHelpers.Param("@state", SqlDbType.NVarChar, b.GetString("Address_State", 50), 50),
        SqlHelpers.Param("@city", SqlDbType.NVarChar, b.GetString("Address_City", 50), 50),
        SqlHelpers.Param("@country", SqlDbType.NVarChar, b.GetString("Address_Country", 50), 50),
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, b.GetInt("Admin_Department_ID")));
    return row is null ? Results.NotFound(new { error = "Employee not found." }) : Results.Ok(row);
});

app.MapDelete("/api/employees/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Employee WHERE Employee_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Employee not found." }) : Results.NoContent();
});

// =========================================================================
// 5. Academic_Department_Staff (composite PK: AD_ID, Employee_ID)
// =========================================================================
app.MapGet("/api/academic-department-staff", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT AD_ID, Employee_ID, Job_Title, Is_Department_Head FROM dbo.Academic_Department_Staff ORDER BY AD_ID, Employee_ID")));

app.MapPost("/api/academic-department-staff", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Academic_Department_Staff (AD_ID, Employee_ID, Job_Title, Is_Department_Head)
          OUTPUT INSERTED.AD_ID, INSERTED.Employee_ID, INSERTED.Job_Title, INSERTED.Is_Department_Head
          VALUES (@adId, @empId, @jobTitle, @isHead)",
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")),
        SqlHelpers.Param("@empId", SqlDbType.Int, Required(b.GetInt("Employee_ID"), "Employee_ID")),
        SqlHelpers.Param("@jobTitle", SqlDbType.NVarChar, b.GetString("Job_Title", 100), 100),
        SqlHelpers.Param("@isHead", SqlDbType.Bit, b.GetBool("Is_Department_Head") ?? false));
    return Results.Created($"/api/academic-department-staff/{row!["AD_ID"]}/{row["Employee_ID"]}", row);
});

app.MapPut("/api/academic-department-staff/{adId:int}/{employeeId:int}", async (int adId, int employeeId, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Academic_Department_Staff
          SET Job_Title = @jobTitle, Is_Department_Head = @isHead
          OUTPUT INSERTED.AD_ID, INSERTED.Employee_ID, INSERTED.Job_Title, INSERTED.Is_Department_Head
          WHERE AD_ID = @adId AND Employee_ID = @empId",
        SqlHelpers.Param("@adId", SqlDbType.Int, adId),
        SqlHelpers.Param("@empId", SqlDbType.Int, employeeId),
        SqlHelpers.Param("@jobTitle", SqlDbType.NVarChar, b.GetString("Job_Title", 100), 100),
        SqlHelpers.Param("@isHead", SqlDbType.Bit, b.GetBool("Is_Department_Head") ?? false));
    return row is null ? Results.NotFound(new { error = "Staff membership not found." }) : Results.Ok(row);
});

app.MapDelete("/api/academic-department-staff/{adId:int}/{employeeId:int}", async (int adId, int employeeId) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Academic_Department_Staff WHERE AD_ID = @adId AND Employee_ID = @empId",
        SqlHelpers.Param("@adId", SqlDbType.Int, adId),
        SqlHelpers.Param("@empId", SqlDbType.Int, employeeId));
    return affected == 0 ? Results.NotFound(new { error = "Staff membership not found." }) : Results.NoContent();
});

// =========================================================================
// 6. Employee_Phone (composite PK: Employee_ID, Phone_Number)
// =========================================================================
app.MapGet("/api/employee-phones", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Employee_ID, Phone_Number FROM dbo.Employee_Phone ORDER BY Employee_ID, Phone_Number")));

app.MapPost("/api/employee-phones", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Employee_Phone (Employee_ID, Phone_Number)
          OUTPUT INSERTED.Employee_ID, INSERTED.Phone_Number
          VALUES (@empId, @phone)",
        SqlHelpers.Param("@empId", SqlDbType.Int, Required(b.GetInt("Employee_ID"), "Employee_ID")),
        SqlHelpers.Param("@phone", SqlDbType.NVarChar, Required(b.GetString("Phone_Number", 20), "Phone_Number"), 20));
    return Results.Created($"/api/employee-phones/{row!["Employee_ID"]}/{Uri.EscapeDataString(row["Phone_Number"]!.ToString()!)}", row);
});

app.MapDelete("/api/employee-phones/{employeeId:int}/{phoneNumber}", async (int employeeId, string phoneNumber) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Employee_Phone WHERE Employee_ID = @empId AND Phone_Number = @phone",
        SqlHelpers.Param("@empId", SqlDbType.Int, employeeId),
        SqlHelpers.Param("@phone", SqlDbType.NVarChar, Uri.UnescapeDataString(phoneNumber), 20));
    return affected == 0 ? Results.NotFound(new { error = "Employee phone not found." }) : Results.NoContent();
});

// =========================================================================
// 7. Administration
// =========================================================================
app.MapGet("/api/administrations", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Admin_ID, Admin_Name, Admin_Type, Location, Contact_No, Employee_ID FROM dbo.Administration ORDER BY Admin_ID")));

app.MapPost("/api/administrations", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Administration (Admin_Name, Admin_Type, Location, Contact_No, Employee_ID)
          OUTPUT INSERTED.Admin_ID, INSERTED.Admin_Name, INSERTED.Admin_Type, INSERTED.Location, INSERTED.Contact_No, INSERTED.Employee_ID
          VALUES (@name, @type, @loc, @contact, @empId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Admin_Name", 100), "Admin_Name"), 100),
        SqlHelpers.Param("@type", SqlDbType.NVarChar, b.GetString("Admin_Type", 100), 100),
        SqlHelpers.Param("@loc", SqlDbType.NVarChar, b.GetString("Location", 150), 150),
        SqlHelpers.Param("@contact", SqlDbType.NVarChar, b.GetString("Contact_No", 20), 20),
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Employee_ID")));
    return Results.Created($"/api/administrations/{row!["Admin_ID"]}", row);
});

app.MapPut("/api/administrations/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Administration
          SET Admin_Name = @name, Admin_Type = @type, Location = @loc, Contact_No = @contact, Employee_ID = @empId
          OUTPUT INSERTED.Admin_ID, INSERTED.Admin_Name, INSERTED.Admin_Type, INSERTED.Location, INSERTED.Contact_No, INSERTED.Employee_ID
          WHERE Admin_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Admin_Name", 100), "Admin_Name"), 100),
        SqlHelpers.Param("@type", SqlDbType.NVarChar, b.GetString("Admin_Type", 100), 100),
        SqlHelpers.Param("@loc", SqlDbType.NVarChar, b.GetString("Location", 150), 150),
        SqlHelpers.Param("@contact", SqlDbType.NVarChar, b.GetString("Contact_No", 20), 20),
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Employee_ID")));
    return row is null ? Results.NotFound(new { error = "Administration not found." }) : Results.Ok(row);
});

app.MapDelete("/api/administrations/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Administration WHERE Admin_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Administration not found." }) : Results.NoContent();
});

// =========================================================================
// 8. Admin_Department_Units
// =========================================================================
app.MapGet("/api/admin-department-units", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Unit_ID, Admin_Department_ID, Unit_Name FROM dbo.Admin_Department_Units ORDER BY Unit_ID")));

app.MapPost("/api/admin-department-units", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Admin_Department_Units (Admin_Department_ID, Unit_Name)
          OUTPUT INSERTED.Unit_ID, INSERTED.Admin_Department_ID, INSERTED.Unit_Name
          VALUES (@adminDeptId, @name)",
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, Required(b.GetInt("Admin_Department_ID"), "Admin_Department_ID")),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Unit_Name", 100), "Unit_Name"), 100));
    return Results.Created($"/api/admin-department-units/{row!["Unit_ID"]}", row);
});

app.MapPut("/api/admin-department-units/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Admin_Department_Units
          SET Admin_Department_ID = @adminDeptId, Unit_Name = @name
          OUTPUT INSERTED.Unit_ID, INSERTED.Admin_Department_ID, INSERTED.Unit_Name
          WHERE Unit_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, Required(b.GetInt("Admin_Department_ID"), "Admin_Department_ID")),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Unit_Name", 100), "Unit_Name"), 100));
    return row is null ? Results.NotFound(new { error = "Admin department unit not found." }) : Results.Ok(row);
});

app.MapDelete("/api/admin-department-units/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Admin_Department_Units WHERE Unit_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Admin department unit not found." }) : Results.NoContent();
});

// =========================================================================
// 9. Control
// =========================================================================
app.MapGet("/api/controls", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Control_ID, Control_Name, Floor, AD_ID, Total_Students_Processed, Responsible_Employee_ID FROM dbo.Control ORDER BY Control_ID")));

app.MapPost("/api/controls", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var total = b.GetInt("Total_Students_Processed") ?? 0;
    if (total < 0) throw new ArgumentException("Total_Students_Processed must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Control (Control_Name, Floor, AD_ID, Total_Students_Processed, Responsible_Employee_ID)
          OUTPUT INSERTED.Control_ID, INSERTED.Control_Name, INSERTED.Floor, INSERTED.AD_ID,
                 INSERTED.Total_Students_Processed, INSERTED.Responsible_Employee_ID
          VALUES (@name, @floor, @adId, @total, @empId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Control_Name", 100), "Control_Name"), 100),
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@adId", SqlDbType.Int, b.GetInt("AD_ID")),
        SqlHelpers.Param("@total", SqlDbType.Int, total),
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Responsible_Employee_ID")));
    return Results.Created($"/api/controls/{row!["Control_ID"]}", row);
});

app.MapPut("/api/controls/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var total = b.GetInt("Total_Students_Processed") ?? 0;
    if (total < 0) throw new ArgumentException("Total_Students_Processed must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Control
          SET Control_Name = @name, Floor = @floor, AD_ID = @adId,
              Total_Students_Processed = @total, Responsible_Employee_ID = @empId
          OUTPUT INSERTED.Control_ID, INSERTED.Control_Name, INSERTED.Floor, INSERTED.AD_ID,
                 INSERTED.Total_Students_Processed, INSERTED.Responsible_Employee_ID
          WHERE Control_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Control_Name", 100), "Control_Name"), 100),
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@adId", SqlDbType.Int, b.GetInt("AD_ID")),
        SqlHelpers.Param("@total", SqlDbType.Int, total),
        SqlHelpers.Param("@empId", SqlDbType.Int, b.GetInt("Responsible_Employee_ID")));
    return row is null ? Results.NotFound(new { error = "Control not found." }) : Results.Ok(row);
});

app.MapDelete("/api/controls/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Control WHERE Control_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Control not found." }) : Results.NoContent();
});

// =========================================================================
// 10. Students (uses dbo.AddStudent stored procedure when Student_ID omitted)
// =========================================================================
const string StudentCols = "Student_ID, Admission_Year, First_Name, Last_Name, Date_of_Birth, AD_ID, Academic_Status, Email, Gender, Street, City, Country";
app.MapGet("/api/students", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    $"SELECT {StudentCols} FROM dbo.Students ORDER BY Student_ID")));

app.MapPost("/api/students", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var admissionYear = (short)Required(b.GetShort("Admission_Year"), "Admission_Year");
    if (admissionYear < 2022 || admissionYear > 2099)
        throw new ArgumentException("Admission_Year must be between 2022 and 2099.");

    var firstName = (string)Required(b.GetString("First_Name", 50), "First_Name");
    var lastName = b.GetString("Last_Name", 50);
    var adId = (int)Required(b.GetInt("AD_ID"), "AD_ID");
    var dob = b.GetDate("Date_of_Birth");
    var status = b.GetString("Academic_Status", 50) ?? "Active";
    var email = b.GetString("Email", 100);
    var gender = b.GetString("Gender", 20);
    var street = b.GetString("Street", 100);
    var city = b.GetString("City", 50);
    var country = b.GetString("Country", 50) ?? "Egypt";
    var manualStudentId = b.GetInt("Student_ID");

    int createdId;
    if (manualStudentId.HasValue)
    {
        if (manualStudentId.Value < 10000 || manualStudentId.Value > 999999)
            throw new ArgumentException("Student_ID must be between 10000 and 999999.");
        await SqlHelpers.ExecuteNonQueryAsync(connStr,
            @"INSERT INTO dbo.Students
                (Student_ID, Admission_Year, First_Name, Last_Name, Date_of_Birth, AD_ID, Academic_Status, Email, Gender, Street, City, Country)
              VALUES (@id, @year, @fn, @ln, @dob, @adId, @status, @email, @gender, @street, @city, @country)",
            SqlHelpers.Param("@id", SqlDbType.Int, manualStudentId.Value),
            SqlHelpers.Param("@year", SqlDbType.SmallInt, admissionYear),
            SqlHelpers.Param("@fn", SqlDbType.NVarChar, firstName, 50),
            SqlHelpers.Param("@ln", SqlDbType.NVarChar, lastName, 50),
            SqlHelpers.Param("@dob", SqlDbType.Date, dob),
            SqlHelpers.Param("@adId", SqlDbType.Int, adId),
            SqlHelpers.Param("@status", SqlDbType.NVarChar, status, 50),
            SqlHelpers.Param("@email", SqlDbType.NVarChar, email, 100),
            SqlHelpers.Param("@gender", SqlDbType.NVarChar, gender, 20),
            SqlHelpers.Param("@street", SqlDbType.NVarChar, street, 100),
            SqlHelpers.Param("@city", SqlDbType.NVarChar, city, 50),
            SqlHelpers.Param("@country", SqlDbType.NVarChar, country, 50));
        createdId = manualStudentId.Value;
    }
    else
    {
        await using var conn = new SqlConnection(connStr);
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("dbo.AddStudent", conn) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add(SqlHelpers.Param("@Admission_Year", SqlDbType.SmallInt, admissionYear));
        cmd.Parameters.Add(SqlHelpers.Param("@First_Name", SqlDbType.NVarChar, firstName, 50));
        cmd.Parameters.Add(SqlHelpers.Param("@Last_Name", SqlDbType.NVarChar, lastName, 50));
        cmd.Parameters.Add(SqlHelpers.Param("@AD_ID", SqlDbType.Int, adId));
        cmd.Parameters.Add(SqlHelpers.Param("@Date_of_Birth", SqlDbType.Date, dob));
        cmd.Parameters.Add(SqlHelpers.Param("@Academic_Status", SqlDbType.NVarChar, status, 50));
        cmd.Parameters.Add(SqlHelpers.Param("@Email", SqlDbType.NVarChar, email, 100));
        cmd.Parameters.Add(SqlHelpers.Param("@Gender", SqlDbType.NVarChar, gender, 20));
        cmd.Parameters.Add(SqlHelpers.Param("@Street", SqlDbType.NVarChar, street, 100));
        cmd.Parameters.Add(SqlHelpers.Param("@City", SqlDbType.NVarChar, city, 50));
        cmd.Parameters.Add(SqlHelpers.Param("@Country", SqlDbType.NVarChar, country, 50));
        createdId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
    }

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        $"SELECT {StudentCols} FROM dbo.Students WHERE Student_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, createdId));
    return Results.Created($"/api/students/{createdId}", row);
});

app.MapPut("/api/students/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var admissionYear = (short)Required(b.GetShort("Admission_Year"), "Admission_Year");
    if (admissionYear < 2022 || admissionYear > 2099)
        throw new ArgumentException("Admission_Year must be between 2022 and 2099.");

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Students
          SET Admission_Year = @year, First_Name = @fn, Last_Name = @ln, Date_of_Birth = @dob,
              AD_ID = @adId, Academic_Status = @status, Email = @email, Gender = @gender,
              Street = @street, City = @city, Country = @country
          OUTPUT INSERTED.Student_ID, INSERTED.Admission_Year, INSERTED.First_Name, INSERTED.Last_Name,
                 INSERTED.Date_of_Birth, INSERTED.AD_ID, INSERTED.Academic_Status, INSERTED.Email,
                 INSERTED.Gender, INSERTED.Street, INSERTED.City, INSERTED.Country
          WHERE Student_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@year", SqlDbType.SmallInt, admissionYear),
        SqlHelpers.Param("@fn", SqlDbType.NVarChar, Required(b.GetString("First_Name", 50), "First_Name"), 50),
        SqlHelpers.Param("@ln", SqlDbType.NVarChar, b.GetString("Last_Name", 50), 50),
        SqlHelpers.Param("@dob", SqlDbType.Date, b.GetDate("Date_of_Birth")),
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")),
        SqlHelpers.Param("@status", SqlDbType.NVarChar, b.GetString("Academic_Status", 50) ?? "Active", 50),
        SqlHelpers.Param("@email", SqlDbType.NVarChar, b.GetString("Email", 100), 100),
        SqlHelpers.Param("@gender", SqlDbType.NVarChar, b.GetString("Gender", 20), 20),
        SqlHelpers.Param("@street", SqlDbType.NVarChar, b.GetString("Street", 100), 100),
        SqlHelpers.Param("@city", SqlDbType.NVarChar, b.GetString("City", 50), 50),
        SqlHelpers.Param("@country", SqlDbType.NVarChar, b.GetString("Country", 50), 50));
    return row is null ? Results.NotFound(new { error = "Student not found." }) : Results.Ok(row);
});

app.MapDelete("/api/students/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Students WHERE Student_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Student not found." }) : Results.NoContent();
});

// =========================================================================
// 11. Student_Phone (composite PK: Student_ID, Phone_Number)
// =========================================================================
app.MapGet("/api/student-phones", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Student_ID, Phone_Number FROM dbo.Student_Phone ORDER BY Student_ID, Phone_Number")));

app.MapPost("/api/student-phones", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Student_Phone (Student_ID, Phone_Number)
          OUTPUT INSERTED.Student_ID, INSERTED.Phone_Number
          VALUES (@studentId, @phone)",
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@phone", SqlDbType.NVarChar, Required(b.GetString("Phone_Number", 20), "Phone_Number"), 20));
    return Results.Created($"/api/student-phones/{row!["Student_ID"]}/{Uri.EscapeDataString(row["Phone_Number"]!.ToString()!)}", row);
});

app.MapDelete("/api/student-phones/{studentId:int}/{phoneNumber}", async (int studentId, string phoneNumber) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Student_Phone WHERE Student_ID = @studentId AND Phone_Number = @phone",
        SqlHelpers.Param("@studentId", SqlDbType.Int, studentId),
        SqlHelpers.Param("@phone", SqlDbType.NVarChar, Uri.UnescapeDataString(phoneNumber), 20));
    return affected == 0 ? Results.NotFound(new { error = "Student phone not found." }) : Results.NoContent();
});

// =========================================================================
// 12. Alumni
// =========================================================================
app.MapGet("/api/alumni", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Alumni_ID, Student_ID, GPA, Graduation_Year, AD_ID FROM dbo.Alumni ORDER BY Alumni_ID")));

app.MapPost("/api/alumni", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var gpa = b.GetDecimal("GPA");
    if (gpa.HasValue && (gpa.Value < 0 || gpa.Value > 4))
        throw new ArgumentException("GPA must be between 0 and 4.");
    var gradYear = (short)Required(b.GetShort("Graduation_Year"), "Graduation_Year");
    if (gradYear < 2022)
        throw new ArgumentException("Graduation_Year must be >= 2022.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Alumni (Student_ID, GPA, Graduation_Year, AD_ID)
          OUTPUT INSERTED.Alumni_ID, INSERTED.Student_ID, INSERTED.GPA, INSERTED.Graduation_Year, INSERTED.AD_ID
          VALUES (@studentId, @gpa, @gradYear, @adId)",
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@gpa", SqlDbType.Decimal, gpa),
        SqlHelpers.Param("@gradYear", SqlDbType.SmallInt, gradYear),
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")));
    return Results.Created($"/api/alumni/{row!["Alumni_ID"]}", row);
});

app.MapPut("/api/alumni/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var gpa = b.GetDecimal("GPA");
    if (gpa.HasValue && (gpa.Value < 0 || gpa.Value > 4))
        throw new ArgumentException("GPA must be between 0 and 4.");
    var gradYear = (short)Required(b.GetShort("Graduation_Year"), "Graduation_Year");
    if (gradYear < 2022)
        throw new ArgumentException("Graduation_Year must be >= 2022.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Alumni
          SET Student_ID = @studentId, GPA = @gpa, Graduation_Year = @gradYear, AD_ID = @adId
          OUTPUT INSERTED.Alumni_ID, INSERTED.Student_ID, INSERTED.GPA, INSERTED.Graduation_Year, INSERTED.AD_ID
          WHERE Alumni_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@gpa", SqlDbType.Decimal, gpa),
        SqlHelpers.Param("@gradYear", SqlDbType.SmallInt, gradYear),
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")));
    return row is null ? Results.NotFound(new { error = "Alumni record not found." }) : Results.Ok(row);
});

app.MapDelete("/api/alumni/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Alumni WHERE Alumni_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Alumni record not found." }) : Results.NoContent();
});

// =========================================================================
// 13. Financials (Remaining_Balance is PERSISTED computed column)
// =========================================================================
string[] AllowedPaymentMethods = ["Cash", "Wallet", "Credit Card"];
app.MapGet("/api/financials", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Account_ID, Student_ID, Total_Fees, Paid_Amount, Remaining_Balance, Payment_Status, Payment_Method FROM dbo.Financials ORDER BY Account_ID")));

app.MapPost("/api/financials", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var totalFees = (decimal)Required(b.GetDecimal("Total_Fees"), "Total_Fees");
    var paidAmount = b.GetDecimal("Paid_Amount") ?? 0m;
    var method = b.GetString("Payment_Method", 30);
    if (totalFees < 0 || paidAmount < 0 || paidAmount > totalFees)
        throw new ArgumentException("Amounts must satisfy: Total_Fees >= 0, Paid_Amount >= 0, Paid_Amount <= Total_Fees.");
    if (method is not null && !AllowedPaymentMethods.Contains(method))
        throw new ArgumentException("Payment_Method must be one of: Cash, Wallet, Credit Card.");

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Financials (Student_ID, Total_Fees, Paid_Amount, Payment_Status, Payment_Method)
          OUTPUT INSERTED.Account_ID, INSERTED.Student_ID, INSERTED.Total_Fees, INSERTED.Paid_Amount,
                 INSERTED.Remaining_Balance, INSERTED.Payment_Status, INSERTED.Payment_Method
          VALUES (@studentId, @totalFees, @paidAmount, @status, @method)",
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@totalFees", SqlDbType.Decimal, totalFees),
        SqlHelpers.Param("@paidAmount", SqlDbType.Decimal, paidAmount),
        SqlHelpers.Param("@status", SqlDbType.NVarChar, b.GetString("Payment_Status", 30), 30),
        SqlHelpers.Param("@method", SqlDbType.NVarChar, method, 30));
    return Results.Created($"/api/financials/{row!["Account_ID"]}", row);
});

app.MapPut("/api/financials/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var totalFees = (decimal)Required(b.GetDecimal("Total_Fees"), "Total_Fees");
    var paidAmount = b.GetDecimal("Paid_Amount") ?? 0m;
    var method = b.GetString("Payment_Method", 30);
    if (totalFees < 0 || paidAmount < 0 || paidAmount > totalFees)
        throw new ArgumentException("Amounts must satisfy: Total_Fees >= 0, Paid_Amount >= 0, Paid_Amount <= Total_Fees.");
    if (method is not null && !AllowedPaymentMethods.Contains(method))
        throw new ArgumentException("Payment_Method must be one of: Cash, Wallet, Credit Card.");

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Financials
          SET Student_ID = @studentId, Total_Fees = @totalFees, Paid_Amount = @paidAmount,
              Payment_Status = @status, Payment_Method = @method
          OUTPUT INSERTED.Account_ID, INSERTED.Student_ID, INSERTED.Total_Fees, INSERTED.Paid_Amount,
                 INSERTED.Remaining_Balance, INSERTED.Payment_Status, INSERTED.Payment_Method
          WHERE Account_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@totalFees", SqlDbType.Decimal, totalFees),
        SqlHelpers.Param("@paidAmount", SqlDbType.Decimal, paidAmount),
        SqlHelpers.Param("@status", SqlDbType.NVarChar, b.GetString("Payment_Status", 30), 30),
        SqlHelpers.Param("@method", SqlDbType.NVarChar, method, 30));
    return row is null ? Results.NotFound(new { error = "Financial account not found." }) : Results.Ok(row);
});

app.MapDelete("/api/financials/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Financials WHERE Account_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Financial account not found." }) : Results.NoContent();
});

// =========================================================================
// 14. Library
// =========================================================================
app.MapGet("/api/libraries", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Library_ID, Floor, Total_Books FROM dbo.Library ORDER BY Library_ID")));

app.MapPost("/api/libraries", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var totalBooks = b.GetInt("Total_Books") ?? 0;
    if (totalBooks < 0) throw new ArgumentException("Total_Books must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Library (Floor, Total_Books)
          OUTPUT INSERTED.Library_ID, INSERTED.Floor, INSERTED.Total_Books
          VALUES (@floor, @totalBooks)",
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@totalBooks", SqlDbType.Int, totalBooks));
    return Results.Created($"/api/libraries/{row!["Library_ID"]}", row);
});

app.MapPut("/api/libraries/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var totalBooks = b.GetInt("Total_Books") ?? 0;
    if (totalBooks < 0) throw new ArgumentException("Total_Books must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Library
          SET Floor = @floor, Total_Books = @totalBooks
          OUTPUT INSERTED.Library_ID, INSERTED.Floor, INSERTED.Total_Books
          WHERE Library_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@totalBooks", SqlDbType.Int, totalBooks));
    return row is null ? Results.NotFound(new { error = "Library not found." }) : Results.Ok(row);
});

app.MapDelete("/api/libraries/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Library WHERE Library_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Library not found." }) : Results.NoContent();
});

// =========================================================================
// 15. Library_Borrowing (composite PK: Library_ID, Student_ID, Borrow_Date)
// =========================================================================
app.MapGet("/api/library-borrowings", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Library_ID, Student_ID, Borrow_Date, Return_Date FROM dbo.Library_Borrowing ORDER BY Borrow_Date DESC, Library_ID, Student_ID")));

app.MapPost("/api/library-borrowings", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var borrowDate = (DateTime)Required(b.GetDate("Borrow_Date"), "Borrow_Date");
    var returnDate = b.GetDate("Return_Date");
    if (returnDate.HasValue && returnDate.Value < borrowDate)
        throw new ArgumentException("Return_Date must be on or after Borrow_Date.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Library_Borrowing (Library_ID, Student_ID, Borrow_Date, Return_Date)
          OUTPUT INSERTED.Library_ID, INSERTED.Student_ID, INSERTED.Borrow_Date, INSERTED.Return_Date
          VALUES (@libId, @studentId, @borrowDate, @returnDate)",
        SqlHelpers.Param("@libId", SqlDbType.Int, Required(b.GetInt("Library_ID"), "Library_ID")),
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@borrowDate", SqlDbType.Date, borrowDate),
        SqlHelpers.Param("@returnDate", SqlDbType.Date, returnDate));
    return Results.Created($"/api/library-borrowings/{row!["Library_ID"]}/{row["Student_ID"]}/{row["Borrow_Date"]}", row);
});

app.MapPut("/api/library-borrowings/{libraryId:int}/{studentId:int}/{borrowDate}", async (int libraryId, int studentId, string borrowDate, HttpRequest req) =>
{
    if (!DateOnly.TryParseExact(borrowDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var bd))
        throw new ArgumentException("borrowDate must be in YYYY-MM-DD format.");
    var b = await SqlHelpers.ReadBodyAsync(req);
    var returnDate = b.GetDate("Return_Date");
    var bdDt = bd.ToDateTime(TimeOnly.MinValue);
    if (returnDate.HasValue && returnDate.Value < bdDt)
        throw new ArgumentException("Return_Date must be on or after Borrow_Date.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Library_Borrowing
          SET Return_Date = @returnDate
          OUTPUT INSERTED.Library_ID, INSERTED.Student_ID, INSERTED.Borrow_Date, INSERTED.Return_Date
          WHERE Library_ID = @libId AND Student_ID = @studentId AND Borrow_Date = @borrowDate",
        SqlHelpers.Param("@libId", SqlDbType.Int, libraryId),
        SqlHelpers.Param("@studentId", SqlDbType.Int, studentId),
        SqlHelpers.Param("@borrowDate", SqlDbType.Date, bdDt),
        SqlHelpers.Param("@returnDate", SqlDbType.Date, returnDate));
    return row is null ? Results.NotFound(new { error = "Borrowing record not found." }) : Results.Ok(row);
});

app.MapDelete("/api/library-borrowings/{libraryId:int}/{studentId:int}/{borrowDate}", async (int libraryId, int studentId, string borrowDate) =>
{
    if (!DateOnly.TryParseExact(borrowDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var bd))
        throw new ArgumentException("borrowDate must be in YYYY-MM-DD format.");
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Library_Borrowing WHERE Library_ID = @libId AND Student_ID = @studentId AND Borrow_Date = @borrowDate",
        SqlHelpers.Param("@libId", SqlDbType.Int, libraryId),
        SqlHelpers.Param("@studentId", SqlDbType.Int, studentId),
        SqlHelpers.Param("@borrowDate", SqlDbType.Date, bd.ToDateTime(TimeOnly.MinValue)));
    return affected == 0 ? Results.NotFound(new { error = "Borrowing record not found." }) : Results.NoContent();
});

// =========================================================================
// 16. Rooms
// =========================================================================
app.MapGet("/api/rooms", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Room_ID, Room_Type, Lec_Num, Lab_Num, CR_Num, Floor, Capacity, Instructor_ID FROM dbo.Rooms ORDER BY Room_ID")));

app.MapPost("/api/rooms", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var cap = (int)Required(b.GetInt("Capacity"), "Capacity");
    if (cap <= 0) throw new ArgumentException("Capacity must be > 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Rooms (Room_Type, Lec_Num, Lab_Num, CR_Num, Floor, Capacity, Instructor_ID)
          OUTPUT INSERTED.Room_ID, INSERTED.Room_Type, INSERTED.Lec_Num, INSERTED.Lab_Num,
                 INSERTED.CR_Num, INSERTED.Floor, INSERTED.Capacity, INSERTED.Instructor_ID
          VALUES (@type, @lec, @lab, @cr, @floor, @cap, @instId)",
        SqlHelpers.Param("@type", SqlDbType.NVarChar, Required(b.GetString("Room_Type", 50), "Room_Type"), 50),
        SqlHelpers.Param("@lec", SqlDbType.Int, b.GetInt("Lec_Num")),
        SqlHelpers.Param("@lab", SqlDbType.Int, b.GetInt("Lab_Num")),
        SqlHelpers.Param("@cr", SqlDbType.Int, b.GetInt("CR_Num")),
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@cap", SqlDbType.Int, cap),
        SqlHelpers.Param("@instId", SqlDbType.Int, b.GetInt("Instructor_ID")));
    return Results.Created($"/api/rooms/{row!["Room_ID"]}", row);
});

app.MapPut("/api/rooms/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var cap = (int)Required(b.GetInt("Capacity"), "Capacity");
    if (cap <= 0) throw new ArgumentException("Capacity must be > 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Rooms
          SET Room_Type = @type, Lec_Num = @lec, Lab_Num = @lab, CR_Num = @cr,
              Floor = @floor, Capacity = @cap, Instructor_ID = @instId
          OUTPUT INSERTED.Room_ID, INSERTED.Room_Type, INSERTED.Lec_Num, INSERTED.Lab_Num,
                 INSERTED.CR_Num, INSERTED.Floor, INSERTED.Capacity, INSERTED.Instructor_ID
          WHERE Room_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@type", SqlDbType.NVarChar, Required(b.GetString("Room_Type", 50), "Room_Type"), 50),
        SqlHelpers.Param("@lec", SqlDbType.Int, b.GetInt("Lec_Num")),
        SqlHelpers.Param("@lab", SqlDbType.Int, b.GetInt("Lab_Num")),
        SqlHelpers.Param("@cr", SqlDbType.Int, b.GetInt("CR_Num")),
        SqlHelpers.Param("@floor", SqlDbType.Int, b.GetInt("Floor")),
        SqlHelpers.Param("@cap", SqlDbType.Int, cap),
        SqlHelpers.Param("@instId", SqlDbType.Int, b.GetInt("Instructor_ID")));
    return row is null ? Results.NotFound(new { error = "Room not found." }) : Results.Ok(row);
});

app.MapDelete("/api/rooms/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Rooms WHERE Room_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Room not found." }) : Results.NoContent();
});

// =========================================================================
// 17. Course
// =========================================================================
app.MapGet("/api/courses", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Course_ID, Course_Name, Credit_Hours, Instructor_ID, AD_ID FROM dbo.Course ORDER BY Course_ID")));

app.MapPost("/api/courses", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var hours = (int)Required(b.GetInt("Credit_Hours"), "Credit_Hours");
    if (hours <= 0) throw new ArgumentException("Credit_Hours must be > 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Course (Course_Name, Credit_Hours, Instructor_ID, AD_ID)
          OUTPUT INSERTED.Course_ID, INSERTED.Course_Name, INSERTED.Credit_Hours, INSERTED.Instructor_ID, INSERTED.AD_ID
          VALUES (@name, @hours, @instId, @adId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Course_Name", 100), "Course_Name"), 100),
        SqlHelpers.Param("@hours", SqlDbType.Int, hours),
        SqlHelpers.Param("@instId", SqlDbType.Int, b.GetInt("Instructor_ID")),
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")));
    return Results.Created($"/api/courses/{row!["Course_ID"]}", row);
});

app.MapPut("/api/courses/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var hours = (int)Required(b.GetInt("Credit_Hours"), "Credit_Hours");
    if (hours <= 0) throw new ArgumentException("Credit_Hours must be > 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Course
          SET Course_Name = @name, Credit_Hours = @hours, Instructor_ID = @instId, AD_ID = @adId
          OUTPUT INSERTED.Course_ID, INSERTED.Course_Name, INSERTED.Credit_Hours, INSERTED.Instructor_ID, INSERTED.AD_ID
          WHERE Course_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Course_Name", 100), "Course_Name"), 100),
        SqlHelpers.Param("@hours", SqlDbType.Int, hours),
        SqlHelpers.Param("@instId", SqlDbType.Int, b.GetInt("Instructor_ID")),
        SqlHelpers.Param("@adId", SqlDbType.Int, Required(b.GetInt("AD_ID"), "AD_ID")));
    return row is null ? Results.NotFound(new { error = "Course not found." }) : Results.Ok(row);
});

app.MapDelete("/api/courses/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Course WHERE Course_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Course not found." }) : Results.NoContent();
});

// =========================================================================
// 18. Room_Course (with SQL overlap trigger)
// =========================================================================
app.MapGet("/api/room-courses", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Room_Course_ID, Room_ID, Course_ID, Day_Of_Week, Start_Time, End_Time FROM dbo.Room_Course ORDER BY Day_Of_Week, Start_Time, Room_Course_ID")));

app.MapPost("/api/room-courses", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var day = (byte)Required(b.GetByte("Day_Of_Week"), "Day_Of_Week");
    if (day < 1 || day > 7) throw new ArgumentException("Day_Of_Week must be between 1 and 7.");
    var start = (TimeSpan)Required(b.GetTime("Start_Time"), "Start_Time");
    var end = (TimeSpan)Required(b.GetTime("End_Time"), "End_Time");
    if (end <= start) throw new ArgumentException("End_Time must be after Start_Time.");

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Room_Course (Room_ID, Course_ID, Day_Of_Week, Start_Time, End_Time)
          OUTPUT INSERTED.Room_Course_ID, INSERTED.Room_ID, INSERTED.Course_ID, INSERTED.Day_Of_Week,
                 INSERTED.Start_Time, INSERTED.End_Time
          VALUES (@roomId, @courseId, @day, @start, @end)",
        SqlHelpers.Param("@roomId", SqlDbType.Int, Required(b.GetInt("Room_ID"), "Room_ID")),
        SqlHelpers.Param("@courseId", SqlDbType.Int, Required(b.GetInt("Course_ID"), "Course_ID")),
        SqlHelpers.Param("@day", SqlDbType.TinyInt, day),
        SqlHelpers.Param("@start", SqlDbType.Time, start),
        SqlHelpers.Param("@end", SqlDbType.Time, end));
    return Results.Created($"/api/room-courses/{row!["Room_Course_ID"]}", row);
});

app.MapPut("/api/room-courses/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var day = (byte)Required(b.GetByte("Day_Of_Week"), "Day_Of_Week");
    if (day < 1 || day > 7) throw new ArgumentException("Day_Of_Week must be between 1 and 7.");
    var start = (TimeSpan)Required(b.GetTime("Start_Time"), "Start_Time");
    var end = (TimeSpan)Required(b.GetTime("End_Time"), "End_Time");
    if (end <= start) throw new ArgumentException("End_Time must be after Start_Time.");

    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Room_Course
          SET Room_ID = @roomId, Course_ID = @courseId, Day_Of_Week = @day, Start_Time = @start, End_Time = @end
          OUTPUT INSERTED.Room_Course_ID, INSERTED.Room_ID, INSERTED.Course_ID, INSERTED.Day_Of_Week,
                 INSERTED.Start_Time, INSERTED.End_Time
          WHERE Room_Course_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@roomId", SqlDbType.Int, Required(b.GetInt("Room_ID"), "Room_ID")),
        SqlHelpers.Param("@courseId", SqlDbType.Int, Required(b.GetInt("Course_ID"), "Course_ID")),
        SqlHelpers.Param("@day", SqlDbType.TinyInt, day),
        SqlHelpers.Param("@start", SqlDbType.Time, start),
        SqlHelpers.Param("@end", SqlDbType.Time, end));
    return row is null ? Results.NotFound(new { error = "Scheduled class not found." }) : Results.Ok(row);
});

app.MapDelete("/api/room-courses/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Room_Course WHERE Room_Course_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Scheduled class not found." }) : Results.NoContent();
});

// =========================================================================
// 19. Student_Room_Enrollment (composite PK: Student_ID, Room_Course_ID)
// =========================================================================
app.MapGet("/api/student-room-enrollments", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Student_ID, Room_Course_ID, Enrollment_Status FROM dbo.Student_Room_Enrollment ORDER BY Student_ID, Room_Course_ID")));

app.MapPost("/api/student-room-enrollments", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Student_Room_Enrollment (Student_ID, Room_Course_ID, Enrollment_Status)
          OUTPUT INSERTED.Student_ID, INSERTED.Room_Course_ID, INSERTED.Enrollment_Status
          VALUES (@studentId, @roomCourseId, @status)",
        SqlHelpers.Param("@studentId", SqlDbType.Int, Required(b.GetInt("Student_ID"), "Student_ID")),
        SqlHelpers.Param("@roomCourseId", SqlDbType.Int, Required(b.GetInt("Room_Course_ID"), "Room_Course_ID")),
        SqlHelpers.Param("@status", SqlDbType.NVarChar, b.GetString("Enrollment_Status", 50) ?? "Assigned", 50));
    return Results.Created($"/api/student-room-enrollments/{row!["Student_ID"]}/{row["Room_Course_ID"]}", row);
});

app.MapPut("/api/student-room-enrollments/{studentId:int}/{roomCourseId:int}", async (int studentId, int roomCourseId, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Student_Room_Enrollment
          SET Enrollment_Status = @status
          OUTPUT INSERTED.Student_ID, INSERTED.Room_Course_ID, INSERTED.Enrollment_Status
          WHERE Student_ID = @studentId AND Room_Course_ID = @roomCourseId",
        SqlHelpers.Param("@studentId", SqlDbType.Int, studentId),
        SqlHelpers.Param("@roomCourseId", SqlDbType.Int, roomCourseId),
        SqlHelpers.Param("@status", SqlDbType.NVarChar, Required(b.GetString("Enrollment_Status", 50), "Enrollment_Status"), 50));
    return row is null ? Results.NotFound(new { error = "Enrollment not found." }) : Results.Ok(row);
});

app.MapDelete("/api/student-room-enrollments/{studentId:int}/{roomCourseId:int}", async (int studentId, int roomCourseId) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Student_Room_Enrollment WHERE Student_ID = @studentId AND Room_Course_ID = @roomCourseId",
        SqlHelpers.Param("@studentId", SqlDbType.Int, studentId),
        SqlHelpers.Param("@roomCourseId", SqlDbType.Int, roomCourseId));
    return affected == 0 ? Results.NotFound(new { error = "Enrollment not found." }) : Results.NoContent();
});

// =========================================================================
// 20. Cafeteria
// =========================================================================
app.MapGet("/api/cafeterias", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Cafeteria_ID, Cafeteria_Name, Manager_ID, Admin_Department_ID FROM dbo.Cafeteria ORDER BY Cafeteria_ID")));

app.MapPost("/api/cafeterias", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Cafeteria (Cafeteria_Name, Manager_ID, Admin_Department_ID)
          OUTPUT INSERTED.Cafeteria_ID, INSERTED.Cafeteria_Name, INSERTED.Manager_ID, INSERTED.Admin_Department_ID
          VALUES (@name, @mgrId, @adminDeptId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Cafeteria_Name", 100), "Cafeteria_Name"), 100),
        SqlHelpers.Param("@mgrId", SqlDbType.Int, b.GetInt("Manager_ID")),
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, b.GetInt("Admin_Department_ID")));
    return Results.Created($"/api/cafeterias/{row!["Cafeteria_ID"]}", row);
});

app.MapPut("/api/cafeterias/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Cafeteria
          SET Cafeteria_Name = @name, Manager_ID = @mgrId, Admin_Department_ID = @adminDeptId
          OUTPUT INSERTED.Cafeteria_ID, INSERTED.Cafeteria_Name, INSERTED.Manager_ID, INSERTED.Admin_Department_ID
          WHERE Cafeteria_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Cafeteria_Name", 100), "Cafeteria_Name"), 100),
        SqlHelpers.Param("@mgrId", SqlDbType.Int, b.GetInt("Manager_ID")),
        SqlHelpers.Param("@adminDeptId", SqlDbType.Int, b.GetInt("Admin_Department_ID")));
    return row is null ? Results.NotFound(new { error = "Cafeteria not found." }) : Results.Ok(row);
});

app.MapDelete("/api/cafeterias/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Cafeteria WHERE Cafeteria_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Cafeteria not found." }) : Results.NoContent();
});

// =========================================================================
// 21. Product
// =========================================================================
app.MapGet("/api/products", async () => Results.Ok(await SqlHelpers.QueryRowsAsync(connStr,
    "SELECT Product_ID, Product_Name, Category, Price, Availability, Cafeteria_ID FROM dbo.Product ORDER BY Product_ID")));

app.MapPost("/api/products", async (HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var price = (decimal)Required(b.GetDecimal("Price"), "Price");
    if (price < 0) throw new ArgumentException("Price must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"INSERT INTO dbo.Product (Product_Name, Category, Price, Availability, Cafeteria_ID)
          OUTPUT INSERTED.Product_ID, INSERTED.Product_Name, INSERTED.Category, INSERTED.Price,
                 INSERTED.Availability, INSERTED.Cafeteria_ID
          VALUES (@name, @cat, @price, @avail, @cafeId)",
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Product_Name", 100), "Product_Name"), 100),
        SqlHelpers.Param("@cat", SqlDbType.NVarChar, b.GetString("Category", 50), 50),
        SqlHelpers.Param("@price", SqlDbType.Decimal, price),
        SqlHelpers.Param("@avail", SqlDbType.Bit, b.GetBool("Availability") ?? true),
        SqlHelpers.Param("@cafeId", SqlDbType.Int, Required(b.GetInt("Cafeteria_ID"), "Cafeteria_ID")));
    return Results.Created($"/api/products/{row!["Product_ID"]}", row);
});

app.MapPut("/api/products/{id:int}", async (int id, HttpRequest req) =>
{
    var b = await SqlHelpers.ReadBodyAsync(req);
    var price = (decimal)Required(b.GetDecimal("Price"), "Price");
    if (price < 0) throw new ArgumentException("Price must be >= 0.");
    var row = await SqlHelpers.QuerySingleAsync(connStr,
        @"UPDATE dbo.Product
          SET Product_Name = @name, Category = @cat, Price = @price, Availability = @avail, Cafeteria_ID = @cafeId
          OUTPUT INSERTED.Product_ID, INSERTED.Product_Name, INSERTED.Category, INSERTED.Price,
                 INSERTED.Availability, INSERTED.Cafeteria_ID
          WHERE Product_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id),
        SqlHelpers.Param("@name", SqlDbType.NVarChar, Required(b.GetString("Product_Name", 100), "Product_Name"), 100),
        SqlHelpers.Param("@cat", SqlDbType.NVarChar, b.GetString("Category", 50), 50),
        SqlHelpers.Param("@price", SqlDbType.Decimal, price),
        SqlHelpers.Param("@avail", SqlDbType.Bit, b.GetBool("Availability") ?? true),
        SqlHelpers.Param("@cafeId", SqlDbType.Int, Required(b.GetInt("Cafeteria_ID"), "Cafeteria_ID")));
    return row is null ? Results.NotFound(new { error = "Product not found." }) : Results.Ok(row);
});

app.MapDelete("/api/products/{id:int}", async (int id) =>
{
    var affected = await SqlHelpers.ExecuteNonQueryAsync(connStr,
        "DELETE FROM dbo.Product WHERE Product_ID = @id",
        SqlHelpers.Param("@id", SqlDbType.Int, id));
    return affected == 0 ? Results.NotFound(new { error = "Product not found." }) : Results.NoContent();
});

app.Run();
