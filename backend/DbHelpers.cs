using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace HtiApi;

public static class EnvLoader
{
    public static void Load(string path)
    {
        if (!File.Exists(path)) return;
        foreach (var rawLine in File.ReadAllLines(path))
        {
            var line = rawLine.Trim();
            if (string.IsNullOrEmpty(line) || line.StartsWith('#')) continue;
            var idx = line.IndexOf('=');
            if (idx <= 0) continue;
            var key = line[..idx].Trim();
            var value = line[(idx + 1)..].Trim().Trim('"').Trim('\'');
            if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
            {
                Environment.SetEnvironmentVariable(key, value);
            }
        }
    }
}

public static class SqlScriptRunner
{
    private static readonly Regex GoBatchSplitter = new(@"^\s*GO\s*;?\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public static async Task EnsureDatabaseAsync(string connectionString, string scriptPath, bool forceReset = false)
    {
        var csb = new SqlConnectionStringBuilder(connectionString);
        var targetDb = string.IsNullOrWhiteSpace(csb.InitialCatalog) ? "HTI" : csb.InitialCatalog;

        var masterCsb = new SqlConnectionStringBuilder(connectionString)
        {
            InitialCatalog = "master"
        };

        await using (var masterConn = new SqlConnection(masterCsb.ConnectionString))
        {
            await masterConn.OpenAsync();

            if (forceReset)
            {
                await using var dropCmd = new SqlCommand($@"
IF DB_ID(N'{targetDb.Replace("'", "''")}') IS NOT NULL
BEGIN
    ALTER DATABASE [{targetDb.Replace("]", "]]")}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE [{targetDb.Replace("]", "]]")}];
END;", masterConn);
                await dropCmd.ExecuteNonQueryAsync();
            }

            await using var createDbCmd = new SqlCommand(
                $"IF DB_ID(N'{targetDb.Replace("'", "''")}') IS NULL CREATE DATABASE [{targetDb.Replace("]", "]]")}];",
                masterConn);
            await createDbCmd.ExecuteNonQueryAsync();
        }

        var initCsb = new SqlConnectionStringBuilder(connectionString)
        {
            Pooling = false
        };

        SqlConnection? conn = null;
        for (int attempt = 1; attempt <= 6; attempt++)
        {
            try
            {
                var candidate = new SqlConnection(initCsb.ConnectionString);
                await candidate.OpenAsync();
                conn = candidate;
                break;
            }
            catch (SqlException ex) when (ex.Number == 4060 && attempt < 6)
            {
                await Task.Delay(500);
            }
        }
        if (conn is null)
        {
            throw new InvalidOperationException($"Could not connect to database '{targetDb}' after creation.");
        }
        await using var _ = conn;

        await using (var checkCmd = new SqlCommand(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = 'Department'",
            conn))
        {
            var exists = Convert.ToInt32(await checkCmd.ExecuteScalarAsync()) > 0;
            if (exists && !forceReset)
            {
                return;
            }
        }

        if (!File.Exists(scriptPath))
        {
            throw new FileNotFoundException($"SQL script not found at: {scriptPath}");
        }

        var fullSql = await File.ReadAllTextAsync(scriptPath);
        var batches = GoBatchSplitter.Split(fullSql);
        foreach (var rawBatch in batches)
        {
            var batch = rawBatch.Trim();
            if (string.IsNullOrWhiteSpace(batch)) continue;
            // Skip CREATE DATABASE / USE batches since we already connected directly to target DB
            if (Regex.IsMatch(batch, @"^\s*IF\s+DB_ID\(", RegexOptions.IgnoreCase)) continue;
            if (Regex.IsMatch(batch, @"^\s*USE\s+\[?\w+\]?\s*;?\s*$", RegexOptions.IgnoreCase)) continue;

            await using var cmd = new SqlCommand(batch, conn) { CommandTimeout = 120 };
            await cmd.ExecuteNonQueryAsync();
        }
    }
}

public sealed class FlexibleBody
{
    private readonly Dictionary<string, JsonElement> _normalized = new(StringComparer.OrdinalIgnoreCase);

    public FlexibleBody(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object) return;
        foreach (var prop in root.EnumerateObject())
        {
            _normalized[NormalizeKey(prop.Name)] = prop.Value;
        }
    }

    public static string NormalizeKey(string key) =>
        key.Replace("_", string.Empty, StringComparison.Ordinal)
           .Replace("-", string.Empty, StringComparison.Ordinal)
           .ToLowerInvariant();

    public bool TryGetRaw(string columnName, out JsonElement value) =>
        _normalized.TryGetValue(NormalizeKey(columnName), out value);

    public bool HasKey(string columnName) =>
        _normalized.ContainsKey(NormalizeKey(columnName));

    public string? GetString(string columnName, int? maxLength = null)
    {
        if (!TryGetRaw(columnName, out var el)) return null;
        string? raw = el.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.String => el.GetString(),
            JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False => el.ToString(),
            _ => el.ToString()
        };
        if (raw is null) return null;
        var trimmed = raw.Trim();
        if (trimmed.Length == 0) return null;
        if (maxLength.HasValue && trimmed.Length > maxLength.Value)
        {
            throw new ArgumentException($"Field '{columnName}' exceeds maximum length of {maxLength.Value}.");
        }
        return trimmed;
    }

    public int? GetInt(string columnName)
    {
        if (!TryGetRaw(columnName, out var el)) return null;
        return el.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.Number when el.TryGetInt32(out var i) => i,
            JsonValueKind.Number => Convert.ToInt32(el.GetDouble()),
            JsonValueKind.String => string.IsNullOrWhiteSpace(el.GetString())
                ? null
                : int.TryParse(el.GetString(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var i)
                    ? i
                    : throw new ArgumentException($"Field '{columnName}' must be a valid integer."),
            _ => throw new ArgumentException($"Field '{columnName}' must be a valid integer.")
        };
    }

    public short? GetShort(string columnName)
    {
        var val = GetInt(columnName);
        if (!val.HasValue) return null;
        if (val.Value is < short.MinValue or > short.MaxValue)
            throw new ArgumentException($"Field '{columnName}' is out of range for SMALLINT.");
        return (short)val.Value;
    }

    public byte? GetByte(string columnName)
    {
        var val = GetInt(columnName);
        if (!val.HasValue) return null;
        if (val.Value is < byte.MinValue or > byte.MaxValue)
            throw new ArgumentException($"Field '{columnName}' is out of range for TINYINT.");
        return (byte)val.Value;
    }

    public decimal? GetDecimal(string columnName)
    {
        if (!TryGetRaw(columnName, out var el)) return null;
        return el.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.Number => el.GetDecimal(),
            JsonValueKind.String => string.IsNullOrWhiteSpace(el.GetString())
                ? null
                : decimal.TryParse(el.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var d)
                    ? d
                    : throw new ArgumentException($"Field '{columnName}' must be a valid decimal number."),
            _ => throw new ArgumentException($"Field '{columnName}' must be a valid decimal number.")
        };
    }

    public bool? GetBool(string columnName)
    {
        if (!TryGetRaw(columnName, out var el)) return null;
        return el.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.True => true,
            JsonValueKind.False => false,
            JsonValueKind.Number => el.GetInt32() != 0,
            JsonValueKind.String => ParseBoolString(el.GetString(), columnName),
            _ => throw new ArgumentException($"Field '{columnName}' must be a boolean.")
        };
    }

    private static bool? ParseBoolString(string? raw, string columnName)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var s = raw.Trim().ToLowerInvariant();
        if (s is "true" or "1" or "yes") return true;
        if (s is "false" or "0" or "no") return false;
        throw new ArgumentException($"Field '{columnName}' must be a boolean.");
    }

    public DateTime? GetDate(string columnName)
    {
        var str = GetString(columnName);
        if (str is null) return null;
        if (DateOnly.TryParseExact(str, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
            return d.ToDateTime(TimeOnly.MinValue);
        if (DateTime.TryParse(str, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dt))
            return dt.Date;
        throw new ArgumentException($"Field '{columnName}' must be a valid date (YYYY-MM-DD).");
    }

    public TimeSpan? GetTime(string columnName)
    {
        var str = GetString(columnName);
        if (str is null) return null;
        if (TimeSpan.TryParseExact(str, new[] { @"hh\:mm", @"hh\:mm\:ss", @"h\:mm", @"h\:mm\:ss" }, CultureInfo.InvariantCulture, out var ts))
            return ts;
        if (TimeSpan.TryParse(str, CultureInfo.InvariantCulture, out var ts2))
            return ts2;
        throw new ArgumentException($"Field '{columnName}' must be a valid time (HH:mm or HH:mm:ss).");
    }
}

public static class SqlHelpers
{
    public static async Task<FlexibleBody> ReadBodyAsync(HttpRequest req)
    {
        using var doc = await JsonDocument.ParseAsync(req.Body);
        return new FlexibleBody(doc.RootElement.Clone());
    }

    public static async Task<List<Dictionary<string, object?>>> QueryRowsAsync(
        string connStr,
        string sql,
        params SqlParameter[] parameters)
    {
        await using var conn = new SqlConnection(connStr);
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        if (parameters.Length > 0) cmd.Parameters.AddRange(parameters);
        await using var reader = await cmd.ExecuteReaderAsync();
        var list = new List<Dictionary<string, object?>>();
        while (await reader.ReadAsync())
        {
            list.Add(ReadRow(reader));
        }
        return list;
    }

    public static async Task<Dictionary<string, object?>?> QuerySingleAsync(
        string connStr,
        string sql,
        params SqlParameter[] parameters)
    {
        var rows = await QueryRowsAsync(connStr, sql, parameters);
        return rows.Count > 0 ? rows[0] : null;
    }

    public static async Task<object?> ExecuteScalarAsync(
        string connStr,
        string sql,
        params SqlParameter[] parameters)
    {
        await using var conn = new SqlConnection(connStr);
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        if (parameters.Length > 0) cmd.Parameters.AddRange(parameters);
        return await cmd.ExecuteScalarAsync();
    }

    public static async Task<int> ExecuteNonQueryAsync(
        string connStr,
        string sql,
        params SqlParameter[] parameters)
    {
        await using var conn = new SqlConnection(connStr);
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        if (parameters.Length > 0) cmd.Parameters.AddRange(parameters);
        return await cmd.ExecuteNonQueryAsync();
    }

    private static Dictionary<string, object?> ReadRow(SqlDataReader reader)
    {
        var row = new Dictionary<string, object?>(StringComparer.Ordinal);
        for (int i = 0; i < reader.FieldCount; i++)
        {
            var name = reader.GetName(i);
            if (reader.IsDBNull(i))
            {
                row[name] = null;
                continue;
            }
            var val = reader.GetValue(i);
            var typeName = reader.GetDataTypeName(i);
            row[name] = val switch
            {
                DateTime dt when string.Equals(typeName, "date", StringComparison.OrdinalIgnoreCase)
                    => dt.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                DateTime dt => dt.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture),
                TimeSpan ts => ts.ToString(@"hh\:mm\:ss", CultureInfo.InvariantCulture),
                decimal dec => dec,
                _ => val
            };
        }
        return row;
    }

    public static SqlParameter Param(string name, SqlDbType type, object? value, int? size = null)
    {
        var p = size.HasValue ? new SqlParameter(name, type, size.Value) : new SqlParameter(name, type);
        p.Value = value ?? DBNull.Value;
        return p;
    }

    public static IResult MapSqlException(SqlException ex)
    {
        var status = ex.Number switch
        {
            2627 or 2601 => StatusCodes.Status409Conflict,
            547 => ex.Message.Contains("REFERENCE", StringComparison.OrdinalIgnoreCase)
                ? StatusCodes.Status409Conflict
                : StatusCodes.Status400BadRequest,
            50000 or 50001 or 50002 or 515 => StatusCodes.Status400BadRequest,
            _ => StatusCodes.Status500InternalServerError
        };

        var userMessage = ex.Number switch
        {
            2627 or 2601 => $"Duplicate value violates a unique constraint: {ex.Message}",
            547 when ex.Message.Contains("DELETE", StringComparison.OrdinalIgnoreCase)
                => "Cannot delete this record because it is referenced by other records.",
            547 when ex.Message.Contains("FOREIGN KEY", StringComparison.OrdinalIgnoreCase)
                => $"Invalid foreign key reference: {ex.Message}",
            547 => $"Constraint check failed: {ex.Message}",
            _ => ex.Message
        };

        return Results.Json(new
        {
            error = userMessage,
            sqlNumber = ex.Number
        }, statusCode: status);
    }
}
