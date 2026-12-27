# 1.6 dev · 特别版量子预测

## 核对结果

在新增的 66 个特别版内部型号中，64 个有量子驱动和油箱。与当前基础型档案相比，47 个型号的出厂驱动器不同，17 个相同。64 个油箱容量都与对应基础型一致。剪影复用不参与驱动器选择。

| 型号 | 量子油箱 | 出厂驱动器 |
| --- | ---: | --- |
| Guardian MX | 4.6 SCU | S2 Crossfield |
| Guardian MX Wikelo War Special | 4.6 SCU | S2 XL-1 |
| Guardian QI Wikelo Special | 4.6 SCU | S2 SunFire |
| Guardian Wikelo War Special | 4.6 SCU | S1 VK-00 |
| M80 | 4.6 SCU | S2 Torrent |
| M80 Wikelo Sneak Special | 4.6 SCU | S2 Bolt |
| Pitbull Wikelo Sneak Special、P-72 Archimedes Emerald | 无 | 不生成独立航程或推进阶段 |

**STOCK** 代表按目录中的出厂配置预估。已改装的舰船需要在完整航段中取得足够的距离变化样本，才能识别同尺寸驱动器。识别后按当前航段修正，跨航段的本机记录以完整内部型号隔离。沿用 1.6 驱动器曲线和燃料消耗模型，实际油耗仍需在游戏内验证。

型号优先。完整名称可细分对应基础型，但不可改写不相关的型号。不同型号共用同一显示名且配置相同时，缺少型号的记录可使用共同出厂值，禁止读写改装历史。Cutlass Black PYAM Exec 的 Military 版配 Huracan，Stealth 版配 Odyssey，只见名称时无法区分两者，暂不推算。缺失燃料时保留有充分距离信息的推进阶段，不补造燃料数值。

## 参数来源

按 2026 年 12 月 27 日核对。所有参数为离线数据，运行时不联网。

- [StarCitizenWiki 的 scunpacked-data 固定快照](https://github.com/StarCitizenWiki/scunpacked-data/tree/997c6a2e221c432ab8dfd43cbbca640b4e2e8494/ships) 包含 58 个有驱动型号和 [P-72 Emerald](https://github.com/StarCitizenWiki/scunpacked-data/blob/997c6a2e221c432ab8dfd43cbbca640b4e2e8494/ships/krig_p72_archimedes_emerald.json)。按小写内部型号定位对应 JSON，核对 `Systems.QuantumDrives.Ports`、`Systems.QuantumFuelTanks` 和 `QuantumTravel`。例如 [Guardian MX](https://github.com/StarCitizenWiki/scunpacked-data/blob/997c6a2e221c432ab8dfd43cbbca640b4e2e8494/ships/mrai_guardian_mx.json) 和 [Guardian MX Wikelo](https://github.com/StarCitizenWiki/scunpacked-data/blob/997c6a2e221c432ab8dfd43cbbca640b4e2e8494/ships/mrai_guardian_mx_collector_military.json) 的油箱均为 4,600 单位，驱动器各有独立设备 ID。
- EverArk 5.0.0 提供 [Tiburon](https://everark-sc.com/en/ships/aegs-tiburon-collector-military)、[Ironclad Assault](https://everark-sc.com/en/ships/drak-ironclad-assault-collector-military)、[Ironclad](https://everark-sc.com/en/ships/drak-ironclad-collector-industrial)、[Starlite](https://everark-sc.com/en/ships/misc-starlite-collector-industrial)、[M80](https://everark-sc.com/en/ships/orig-m80-collector-stealth) 的特别版油箱和驱动器，以及 [Pitbull 特别版](https://everark-sc.com/en/ships/drak-pitbull-collector-stealth) 的零量子燃料记录。同时复核了 [Guardian MX Wikelo](https://everark-sc.com/en/ships/mrai-guardian-mx-collector-military)。
- [GrimHEX 的 Valkyrie Liberator 档案](https://grimhex.net/tools/ships/anvil-valkyrie-liberator) 提供该型油箱与出厂驱动器。

完整配置清单与验证用例见 [quantum-editions.cjs](../tests/quantum-editions.cjs)。桌面与移动模型共同验证名称、完整型号和出厂值。合成飞行用例另外验证 Guardian MX 的加速、巡航、减速、燃料缺失和改装学习。
