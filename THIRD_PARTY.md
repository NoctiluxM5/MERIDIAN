# 来源与许可

MERIDIAN 是独立制作的副屏与移动端仪表。Star Citizen 等名称仅用于说明适配对象。本项目未声明受到游戏厂商、设备厂商或任何第三方的认可、授权或背书。

## 项目许可

除另有说明外，本项目原创的源代码、文档、测试、构建脚本和随附应用资源采用 [Apache License 2.0](LICENSE)。版权与归属声明见 [NOTICE](NOTICE)。`MERIDIAN` 名称、双峰标志和品牌素材的商标使用边界见 [TRADEMARK.md](TRADEMARK.md)。

第三方组件不因本项目的许可而改变其原有许可；本项目的许可也不覆盖下列第三方材料。

## 第三方组成

| 组成 | 许可与位置 |
| --- | --- |
| 主程序与仪表 | 本项目原创部分，Apache-2.0。保留上游 v5 模块目录。 |
| 双峰标志、字标与品牌素材 | 本版为 MERIDIAN 绘制或制作，随项目按 Apache-2.0 分发；商标使用边界见 TRADEMARK.md。源路径位于 `app/src/renderer/v5/meridian.js`、`app/assets` 和 `docs`。 |
| 舰影与 Origin 标志 | `app/src/renderer/v5/fleet-data.js` 与 `app/src/renderer/v5/executive-hulls.js` 使用项目提供的舰船图、C 版侧视和俯视矢量素材（原包标注来源为 FleetYards）、带武器的 Idris-M 补充图和 Origin Jumpworks 标志，转换为矢量路径。项目代码许可不包含这些第三方图形。 |
| 遥测定义 | 完整版的两份文件与 [CIG SDK sc-5.0.5](https://github.com/cig-oss/starcitizen-sdk/tree/00ce583d9a1788de2fa23da08b6840db21c7c2a0) 中的定义逐字节一致。上游的 LICENSE 与 NOTICE 原文附于源码 third_party/starcitizen-sdk 和完整版 licenses/starcitizen-sdk，供核对。项目的 Apache-2.0 许可不覆盖这些定义。 `app/src/telemetry/proto` 下的 `api.proto` 与 `types.proto` 沿用原测试版本随附的 Star Citizen 遥测接口定义，仅用于读取和互操作。它们不属于本项目原创代码，本项目不为其主张独占权利；如原提供方另有许可或使用条款，从其条款。 |
| Barlow、Barlow Condensed、Inter、Manrope | SIL Open Font License 1.1。字体在 `app/src/renderer/fonts`，各自的 OFL 文本在 `app/licenses`。 |
| ws 8.23.4 | 手机和平板连接的 WebSocket 服务端与客户端，MIT 许可。许可见便携包 `runtime/resources/app/node_modules/ws/LICENSE`；源码仓库通过 `npm ci` 获取。 |
| qrcode-terminal 0.12.0 | 仅使用其中的本地 QRCode 编码模块生成配对二维码，MIT 许可。见便携包 `runtime/resources/app/node_modules/qrcode-terminal/LICENSE` 和 `vendor/QRCode/index.js` 中的原作者声明；本文件末尾保留其许可全文。 |
| gRPC 与 Node 依赖 | `app/package-lock.json` 锁定版本。`@grpc/grpc-js`、`@grpc/proto-loader` 为 Apache-2.0，`protobufjs` 为 BSD-3-Clause，其余传递依赖以 MIT、ISC、BSD 等宽松许可为主，确切文本在各已安装包的 `LICENSE*` 文件及锁文件元数据中。源码仓库通过 `npm ci` 获取；便携包的 `runtime/resources/app/node_modules` 保留对应许可文件。 |
| Electron 45.8.2 及 Chromium | Electron 为 MIT；Chromium 及随附组件为各自的开源许可。便携版 `runtime/LICENSE` 与 `runtime/LICENSES.chromium.html` 保留原文。源码归档本身不包含 Electron 二进制；若从源码启动，需要使用本机已有的匹配版本。 |
| 可选传感器桥（`SensorBridge.exe`） | MERIDIAN 原创桥接程序，Apache-2.0；源码为 `app/tools/sensors/SensorBridge.cs`。 |
| 可选传感器运行库 | LibreHardwareMonitor、BlackSharp、DiskInfoToolkit、RAMSPDToolkit 为 MPL-2.0；HidSharp 为 Apache-2.0；OxyPlot、TaskScheduler（`Microsoft.Win32.TaskScheduler.dll`）和随附的 Microsoft .NET 库为 MIT；Aga.Controls 为 BSD-3-Clause。完整清单、版本、源码链接和许可全文见 [third_party/sensor-runtime/README.md](third_party/sensor-runtime/README.md)；便携包将其放在 `licenses/sensor-runtime/`。这些二进制不进入 Git 历史，而由 `tools/base-runtime.json` 固定哈希。 |
| PawnIO | 可选的外部内核驱动；LibreHardwareMonitor 在机器已经安装它时可能使用它。本项目不随包分发 PawnIO，单独安装的副本遵循其自身许可。 |

便携包内现有的 `runtime/LICENSE`、`runtime/LICENSES.chromium.html`、`app/licenses/*-OFL.txt`、`node_modules` 各包的许可文件以及新增的 `LICENSE`、`NOTICE`、`TRADEMARK.md` 和 `licenses/sensor-runtime/` 应随包保留。

## QRCode for JavaScript

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 离线天体和地点观测表

[VerseTime](https://github.com/dydrmr/VerseTime) 的 dydrmr 及贡献者提供了两份 CSV 原始数据，项目致谢 Murphy Exploration Group。保留原始数据文件和 GNU GPL v3 许可，来源与原文见 源码目录 `app/data/sky` 和便携包 `runtime/resources/app/data/sky` 中的 `README.md` 与 `LICENSE`。仪表离线读取数据，太阳时为估算值。

## Sources and licences · English

MERIDIAN is independent. The original code, documentation, tests, build tools and original assets are distributed under [Apache 2.0](LICENSE). See [NOTICE](NOTICE) for credits and [TRADEMARK.md](TRADEMARK.md) for the name and twin peaks. Third-party rights remain with their respective owners.

| Component | Source and terms |
| --- | --- |
| Ship art and Origin mark | The supplied artwork includes FleetYards-attributed side and overhead views, an armed Idris-M reference and the Origin Jumpworks mark. The paths in `fleet-data.js` and `executive-hulls.js` carry no grant of rights to the underlying third-party artwork. |
| Telemetry and sky data | The two unmodified protocol definitions in the full edition match [CIG SDK sc-5.0.5](https://github.com/cig-oss/starcitizen-sdk/tree/00ce583d9a1788de2fa23da08b6840db21c7c2a0) under crates/sc-telemetry-proto/proto. See the upstream LICENSE and NOTICE in third_party/starcitizen-sdk (source) or licenses/starcitizen-sdk (full package). The current upstream terms restrict use to free, non-commercial Star Citizen projects. These definitions are outside MERIDIAN’s Apache-2.0 grant. Performance excludes both files. See the sky data sources above and the attribution and licence under `app/data/sky`. |
| Fonts | Barlow, Barlow Condensed, Inter and Manrope use SIL OFL 1.1. See `app/licenses`. |
| Networking | ws and qrcode-terminal use MIT. The original QR notice is reproduced above. The gRPC packages use Apache 2.0 and protobufjs uses BSD-3-Clause. See `app/package-lock.json` and the bundled dependency licences. |
| Windows runtime | Electron 45.8.2 uses MIT. Chromium notices are in `runtime/LICENSES.chromium.html`. The optional sensor bridge is original code. Its bundled libraries retain their separate terms in `licenses/sensor-runtime`. |
