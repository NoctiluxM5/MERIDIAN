using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Diagnostics;
using LibreHardwareMonitor.Hardware;

// MERIDIAN // read-only local hardware sensor bridge.
// Runs elevated (to access EC/SuperIO through the already-installed PawnIO driver),
// samples CPU package temperature / power / CPU fan RPM via LibreHardwareMonitorLib,
// and writes one tiny JSON snapshot per second. It never writes hardware settings.
class SensorBridge
{
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);
    static string outputPath;
    static string errorLog;
    static string timingLog;

    static void AppendError(string message)
    {
        try { File.AppendAllText(errorLog, DateTime.Now.ToString("o", Inv) + " " + message + Environment.NewLine, Utf8); } catch { }
    }

    static string Num(double? value)
    {
        if (!value.HasValue) return "null";
        double v = value.Value;
        if (double.IsNaN(v) || double.IsInfinity(v)) return "null";
        return v.ToString("0.###", Inv);
    }

    static double? Read(Dictionary<string, ISensor> sensors, string id)
    {
        ISensor s;
        if (sensors.TryGetValue(id, out s) && s.Value.HasValue)
        {
            double v = s.Value.Value;
            if (!double.IsNaN(v) && !double.IsInfinity(v)) return v;
        }
        return null;
    }

    static bool Valid(double? value)
    {
        return value.HasValue && !double.IsNaN(value.Value) && !double.IsInfinity(value.Value);
    }

    // LHM identifiers are version/driver dependent. Prefer a human-readable semantic match, with
    // the long-standing known identifiers kept as an explicit fallback for older library versions.
    static ISensor Pick(List<ISensor> sensors, SensorType type, string[] preferredNames, string legacyId)
    {
        for (int hint = 0; hint < preferredNames.Length; hint++)
        {
            string want = preferredNames[hint];
            foreach (ISensor s in sensors)
            {
                if (s.SensorType != type || !Valid(s.Value)) continue;
                if (s.Name != null && s.Name.IndexOf(want, StringComparison.OrdinalIgnoreCase) >= 0) return s;
            }
        }
        ISensor legacy = null;
        foreach (ISensor s in sensors)
        {
            if (s.SensorType == type && Valid(s.Value) && s.Identifier.ToString() == legacyId) legacy = s;
        }
        if (legacy != null) return legacy;
        foreach (ISensor s in sensors)
        {
            if (s.SensorType == type && Valid(s.Value)) return s;
        }
        return null;
    }

    static string SensorName(ISensor sensor, string fallback)
    {
        return sensor != null && !String.IsNullOrEmpty(sensor.Name) ? sensor.Name : fallback;
    }

    static double? SensorValue(ISensor sensor)
    {
        return sensor == null ? (double?)null : sensor.Value;
    }

    static void Dump(Computer computer, string path)
    {
        StringBuilder sb = new StringBuilder(8192);
        foreach (IHardware hw in computer.Hardware) DumpHardware(hw, sb);
        File.WriteAllText(path, sb.ToString(), Utf8);
    }

    static void DumpHardware(IHardware hw, StringBuilder sb)
    {
        try { hw.Update(); } catch { }
        sb.AppendLine("HW\t" + hw.Identifier + "\t" + hw.HardwareType + "\t" + hw.Name);
        foreach (ISensor s in hw.Sensors)
        {
            sb.AppendLine("  " + s.SensorType + "\t" + s.Identifier + "\t" + s.Name + "\t" + Num(s.Value));
        }
        foreach (IHardware sub in hw.SubHardware) DumpHardware(sub, sb);
    }

    static void Collect(IHardware hw, Dictionary<string, ISensor> sensors)
    {
        // Some EmbeddedController Update() calls block for ~42s (returning only
        // stale zeroes), while CPU Update takes ~10ms. Polling EC made every useful sample 40s
        // late and HardwareSampler's 5s freshness gate rejected it. Do not touch that EC channel.
        if (hw.HardwareType == HardwareType.EmbeddedController) return;
        Stopwatch sw = Stopwatch.StartNew();
        try { hw.Update(); } catch (Exception e) { AppendError("update " + hw.Identifier + ": " + e.Message); }
        sw.Stop();
        if (timingLog != null) { try { File.AppendAllText(timingLog, DateTime.Now.ToString("HH:mm:ss", Inv) + " " + hw.Identifier + " update=" + sw.ElapsedMilliseconds + "ms\n", Utf8); } catch { } }
        foreach (ISensor s in hw.Sensors) sensors[s.Identifier.ToString()] = s;
        foreach (IHardware sub in hw.SubHardware) Collect(sub, sensors);
    }

    static void WriteAtomic(string path, string content)
    {
        string tmp = path + ".tmp";
        File.WriteAllText(tmp, content, Utf8);
        try
        {
            if (File.Exists(path)) File.Replace(tmp, path, null);
            else File.Move(tmp, path);
        }
        catch
        {
            File.Copy(tmp, path, true);
            try { File.Delete(tmp); } catch { }
        }
    }

    // Keep the packaging probe outside Run so it never acquires the mutex,
    // opens hardware, requests elevation or touches a sensor report.
    static int Main(string[] args)
    {
        if (Array.IndexOf(args, "--self-test") >= 0)
        {
            if (args.Length != 1 || !Environment.Is64BitProcess || Num(12.5) != "12.5") return 2;
            var title = typeof(SensorBridge).Assembly.GetCustomAttribute<AssemblyTitleAttribute>();
            if (title == null) return 3;
            Console.WriteLine(title.Title + " OK");
            return 0;
        }
        Run(args);
        return 0;
    }

    static void Run(string[] args)
    {
        bool once = false;
        bool dump = false;
        string dumpPath = null;
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        outputPath = Path.Combine(baseDir, "sensor-live.json");
        errorLog = Path.Combine(baseDir, "sensor-bridge-errors.log");
        timingLog = null; // set to a path only for temporary timing diagnostics
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == "--once") once = true;
            else if (args[i] == "--dump") dump = true;
            else if (args[i].StartsWith("--dump=")) dumpPath = args[i].Substring(7);
            else if (args[i].StartsWith("--out=")) outputPath = args[i].Substring(6);
        }
        if (dumpPath == null) dumpPath = Path.Combine(Path.GetDirectoryName(outputPath), "sensor-inventory.txt");
        string stopPath = Path.Combine(Path.GetDirectoryName(outputPath), "sensor-stop.flag");

        bool createdNew;
        using (Mutex mutex = new Mutex(true, "StarDeckSensorBridge", out createdNew))
        {
            if (!createdNew && !dump) return;
            try { if (File.Exists(stopPath)) File.Delete(stopPath); } catch { }

            Computer computer = new Computer();
            computer.IsCpuEnabled = true;
            computer.IsMotherboardEnabled = true;
            computer.IsControllerEnabled = false;
            computer.IsGpuEnabled = false;
            computer.IsMemoryEnabled = false;
            computer.IsStorageEnabled = false;
            computer.IsNetworkEnabled = false;

            try
            {
                computer.Open();
                if (dump)
                {
                    Dump(computer, dumpPath);
                    if (!once) { try { computer.Close(); } catch { } return; }
                }
                while (true)
                {
                    Dictionary<string, ISensor> sensors = new Dictionary<string, ISensor>();
                    List<ISensor> all = new List<ISensor>();
                    foreach (IHardware hw in computer.Hardware) Collect(hw, sensors);
                    foreach (KeyValuePair<string, ISensor> pair in sensors) all.Add(pair.Value);

                    // Hard-coded identifiers can change between library builds and systems.
                    // Select the actual reported sensors by type + semantic name, then keep a known
                    // identifier as a fallback. This remains read-only.
                    ISensor tempSensor = Pick(all, SensorType.Temperature, new string[] { "Tctl/Tdie", "CPU Package", "Core (Tctl", "Tdie", "Tctl", "Package", "Core Max", "Core Average" }, "/amdcpu/0/temperature/2");
                    ISensor powerSensor = Pick(all, SensorType.Power, new string[] { "CPU Package", "Package", "CPU Power", "PPT" }, "/amdcpu/0/power/0");
                    ISensor fanSensor = Pick(all, SensorType.Fan, new string[] { "CPU Fan", "CPU_FAN", "CPU Opt", "CPU", "Fan #1", "Fan" }, "/lpc/nct6701d/0/fan/1");
                    double? cpuTemp = SensorValue(tempSensor);
                    double? cpuPower = SensorValue(powerSensor);
                    double? cpuLoad = Read(sensors, "/amdcpu/0/load/0");
                    if (!cpuLoad.HasValue)
                    {
                        ISensor loadSensor = Pick(all, SensorType.Load, new string[] { "CPU Total", "Total CPU", "CPU" }, "/amdcpu/0/load/0");
                        cpuLoad = SensorValue(loadSensor);
                    }
                    double? cpuFan = SensorValue(fanSensor);
                    string cpuName = "";
                    foreach (IHardware hw in computer.Hardware)
                    {
                        if (hw.HardwareType == HardwareType.Cpu) { cpuName = hw.Name; break; }
                    }
                    // Treat zero temperature/power as "not available" (driver not elevated / sensor asleep).
                    if (cpuTemp.HasValue && cpuTemp.Value <= 0) cpuTemp = null;
                    if (cpuPower.HasValue && cpuPower.Value <= 0) cpuPower = null;
                    if (cpuFan.HasValue && cpuFan.Value < 0) cpuFan = null;

                    StringBuilder sb = new StringBuilder(320);
                    sb.Append("{\"at\":").Append(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
                    sb.Append(",\"ok\":true,\"source\":\"LibreHardwareMonitorLib 0.9.7-pre795\"");
                    sb.Append(",\"pid\":").Append(System.Diagnostics.Process.GetCurrentProcess().Id);
                    sb.Append(",\"cpuName\":\"").Append(cpuName.Replace("\\", "\\\\").Replace("\"", "\\\"")).Append("\"");
                    sb.Append(",\"cpuTempC\":").Append(Num(cpuTemp));
                    sb.Append(",\"cpuPowerW\":").Append(Num(cpuPower));
                    sb.Append(",\"cpuLoadPct\":").Append(Num(cpuLoad));
                    sb.Append(",\"cpuFanRpm\":").Append(Num(cpuFan));
                    sb.Append(",\"cpuFanName\":\"").Append(SensorName(fanSensor, "CPU Fan").Replace("\\", "\\\\").Replace("\"", "\\\"")).Append("\"");
                    sb.Append(",\"cpuTempName\":\"").Append(SensorName(tempSensor, "CPU temperature").Replace("\\", "\\\\").Replace("\"", "\\\"")).Append("\"");
                    sb.Append(",\"cpuPowerName\":\"").Append(SensorName(powerSensor, "CPU package power").Replace("\\", "\\\\").Replace("\"", "\\\"")).Append("\"");
                    sb.Append(",\"mapping\":\"adaptive-v2\"}");
                    WriteAtomic(outputPath, sb.ToString());
                    if (once) break;
                    if (File.Exists(stopPath)) { try { File.Delete(stopPath); } catch { } break; }
                    Thread.Sleep(1000);
                }
            }
            catch (Exception e)
            {
                AppendError("fatal: " + e.ToString());
                try { WriteAtomic(outputPath, "{\"at\":" + DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + ",\"ok\":false,\"error\":\"" + e.Message.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"}"); } catch { }
            }
            finally { try { computer.Close(); } catch { } }
        }
    }
}
