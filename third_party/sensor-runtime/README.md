# Optional sensor runtime · third-party notices

This directory records the third-party components redistributed in the optional
hardware-sensor runtime of the MERIDIAN 1.5.0 LIVE Windows x64 package. The same
files are placed in the portable package under `licenses/sensor-runtime/`.

The third-party libraries are shipped unmodified and remain under their own
licenses; the project's Apache-2.0 license does not override them. The native
`SensorBridge.exe` is part of MERIDIAN (source: `app/tools/sensors/SensorBridge.cs`)
and is covered by the project license.

## Component inventory

| Component / files in `tools/sensors/runtime` | Version | License | Upstream / source |
| --- | --- | --- | --- |
| `LibreHardwareMonitor.exe`, `LibreHardwareMonitorLib.dll`, `.xml`, `.exe.config` | 0.9.7-pre795 | MPL-2.0 | https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/tree/825536d1f9fbee053c1bd93a3f43dc3d562bcf88 |
| `BlackSharp.Core.dll` | 1.3.3 | MPL-2.0 | https://github.com/Blacktempel/BlackSharp/tree/b6b5d1b9c3f859bfcbd3e2082b29b2a2ed008b94 |
| `BlackSharp.Driver.dll` | 1.0.0 | MPL-2.0 | https://github.com/Blacktempel/BlackSharp.Driver/tree/93be4756c4918f81dd69fa23a112a39d57f39133 |
| `BlackSharp.Hardware.Abstractions.dll`, `BlackSharp.Hardware.Localization*.dll`, `BlackSharp.Hardware.Memory*.dll`, `BlackSharp.Hardware.Storage*.dll` | 1.0.0 | MPL-2.0 | https://github.com/Blacktempel/BlackSharp.Hardware/tree/8aa8767c6ba6ae57b966498a82d048848ea8e448 |
| `DiskInfoToolkit.dll` | 1.1.2 | MPL-2.0 | https://github.com/Blacktempel/DiskInfoToolkit/tree/25319eae5781e75bcf141e844ceab2afe94d40ea |
| `RAMSPDToolkit-NDD.dll` | 1.5.0 | MPL-2.0 | https://github.com/Blacktempel/RAMSPDToolkit/tree/3b47b960e0830fef344624ad5e389675d5f0a1ce |
| `HidSharp.dll` | 2.6.4 | Apache-2.0 | https://www.nuget.org/packages/HidSharp/2.6.4 · https://software.seekye.com/hidsharp |
| `OxyPlot.dll`, `OxyPlot.WindowsForms.dll` | 2.2.0 | MIT | https://github.com/oxyplot/oxyplot/tree/74d1600e66199bbf8630c79929e1d0fa46e4101d |
| `Microsoft.Win32.TaskScheduler.dll` and the culture-specific `Microsoft.Win32.TaskScheduler.resources.dll` satellites | TaskScheduler 2.12.2 | MIT | https://github.com/dahall/TaskScheduler/tree/8f4803cf060b35f8299db26b45bfd6ff0f599c3c |
| `Aga.Controls.dll` | 1.7.0.0 (as distributed with LibreHardwareMonitor) | BSD-3-Clause | https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/tree/825536d1f9fbee053c1bd93a3f43dc3d562bcf88/Aga.Controls |
| `Microsoft.Bcl.AsyncInterfaces.dll`, `Microsoft.Bcl.HashCode.dll`, `System.Buffers.dll`, `System.CodeDom.dll`, `System.Collections.Immutable.dll`, `System.Formats.Nrbf.dll`, `System.IO.Pipelines.dll`, `System.Memory.dll`, `System.Numerics.Vectors.dll`, `System.Reflection.Metadata.dll`, `System.Resources.Extensions.dll`, `System.Runtime.CompilerServices.Unsafe.dll`, `System.Security.AccessControl.dll`, `System.Security.Principal.Windows.dll`, `System.Text.Encodings.Web.dll`, `System.Text.Json.dll`, `System.Threading.AccessControl.dll`, `System.Threading.Tasks.Extensions.dll` | .NET / BCL packages as resolved by LibreHardwareMonitorLib 0.9.7-pre795 for .NET Framework 4.7.2 | MIT | https://github.com/dotnet/runtime · https://www.nuget.org/packages/ |

Source for the MPL-2.0 components is available at the pinned repository links
above. Packaged versions were resolved from NuGet; the exact binary hashes are
recorded in the portable package's `INTEGRITY-SHA256.txt` and in
`tools/base-runtime.json` in the source repository.

`PawnIO` is an optional kernel driver that LibreHardwareMonitor may use when it
is already installed on the machine. It is not included in this package; any
separately installed copy is governed by its own license.

## Included license texts

- `MPL-2.0.txt` — Mozilla Public License 2.0 (LibreHardwareMonitor, BlackSharp, DiskInfoToolkit, RAMSPDToolkit).
- `HidSharp-LICENSE.txt` — HidSharp copyright notice and Apache License 2.0.
- `OxyPlot-LICENSE.txt` — MIT license, OxyPlot contributors.
- `TaskScheduler-LICENSE.txt` — MIT license, David Hall.
- `Aga.Controls-LICENSE.txt` — BSD 3-Clause license, Andrey Gliznetsov.
- `dotnet-LICENSE.txt` — MIT license, .NET Foundation and Contributors.
- `dotnet-THIRD-PARTY-NOTICES.txt` — third-party notices shipped with the .NET packages.

The project's own Apache-2.0 license is in `LICENSE` at the package root.

## 可选传感器运行库

本目录列出 Windows x64 便携版所附的第三方传感器组件，便携包中对应 `licenses/sensor-runtime/`。各库未经修改，保留上列作者声明、许可原文与源码地址。MERIDIAN 的 Apache-2.0 许可仅适用于项目原创部分。
