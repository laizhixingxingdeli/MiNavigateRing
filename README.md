# MiNavigateRing（导航环）

[![Bilibili 演示视频](https://img.shields.io/badge/Bilibili-%E6%BC%94%E7%A4%BA%E8%A7%86%E9%A2%91-FB7299?logo=bilibili&logoColor=white)](https://www.bilibili.com/video/BV1tyxg6VEdi/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Android](https://img.shields.io/badge/Android-8.0%2B%20(minSdk%2026)-3DDC84?logo=android&logoColor=white)](#手机端android)
[![Xiaomi Vela](https://img.shields.io/badge/Xiaomi%20Vela-Band%209%20NFC-FF6900)](#手环端vela-快应用-rpk)

把手机上**高德地图**的步行 / 骑行导航，实时同步到**小米手环 9 NFC** 的独立导航页：显示转向箭头、距下一转向的距离与路名，换转向或临近路口时手环震动提醒，**手机锁屏放兜里也能持续更新**。

> **快速导航**：[视频演示](#视频演示) · [核心特性](#核心特性) · [工作原理](#工作原理) · [界面预览](#界面预览) · [验证状态](#验证状态) · [构建与安装](#构建与安装) · [使用指南](#首次设置) · [常见问题](#常见问题) · [消息协议](#消息协议utf-8-json)

<details>
<summary><b>English Summary</b></summary>

An Android app plus a Xiaomi Vela quick app (RPK) that mirror Amap (AutoNavi) walking / cycling turn-by-turn instructions from a phone to a Xiaomi Smart Band 9 NFC. The phone reads Amap's ongoing-navigation notification (text only), parses direction / distance / road, and sends compact JSON to the band through Xiaomi's official wearable SDK (via the Mi Fitness app). The band page shows the arrow, distance and road name, and vibrates on a new turn or when a turn is close. Personal project, tested on one phone/band combination only (see [Verification status](#验证状态)); not affiliated with or endorsed by Xiaomi or Amap. MIT licensed.

</details>

> [!IMPORTANT]
> **非官方项目**：本项目与小米、高德无关，也未获得其认可。仅供个人学习与自用，使用风险自负（给手环安装第三方快应用存在风险，操作前请先阅读 [小米官方 Vela 文档](https://iot.mi.com/vela/quickapp/)）。

---

## 视频演示

🎬 **Bilibili 实机介绍与演示**：[骑行别再举着手机了：开源「导航环」把高德导航同步到小米手环 9（BV1tyxg6VEdi）](https://www.bilibili.com/video/BV1tyxg6VEdi/)

---

## 核心特性

- **锁屏持续同步**：前台服务维持 5 秒心跳，只在导航期间持有唤醒锁、空闲自动释放，锁屏放口袋也能持续刷新手环导航。
- **不逆向、不联网**：完全通过小米官方 `xms-wearable SDK` 与小米运动健康通信；手机端无任何网络请求，且仅读取高德地图（`com.autonavi.minimap`）通知。
- **安全降级、绝不猜方向**：纯 Kotlin 解析 14 种转向动作、距离与路名；遇到高德通用提示或无法识别的通知时，手环明确显示「暂无导航」，绝不猜测方向误导用户。
- **自动拉起与异常恢复**：导航开始自动拉起手环导航页（可在诊断页关闭）；支持覆盖安装、手机重启及进程被划掉后自动恢复导航桥与通知监听。

---

## 工作原理

```text
高德地图 ──导航通知──▶ AmapNotificationService（通知监听，仅读取高德通知）
                          │  AmapParser：纯文本解析方向 / 距离 / 路名；认不出即标“无法识别”，绝不猜方向
                          ▼
                  导航状态 + 提醒去重（纯 Kotlin，可在 JVM 上独立单测）
                          ▼
           ProbeForegroundService（前台服务，每 5 秒心跳；仅导航期间持有唤醒锁）
                          │  MessageApi.sendMessage（UTF-8 紧凑 JSON）
                          ▼
   小米官方 xms-wearable SDK ──▶ 小米运动健康 ──蓝牙──▶ 手环快应用「导航环」（回执 ack）
```

### 手环端三种显示状态

| 手环显示 | 触发条件 |
|---|---|
| **方向箭头 + 距离 + 路名** | 存在可用的转向信息（14 种标准动作之一） |
| **暂无导航** | 尚未开始、导航已结束，或高德通知中不含可识别方向（具体原因写在手机主页） |
| **连接中** | 超过 15 秒未收到手机端发送的帧 |

手机主页的「导航环」会实时镜像上述内容，并在「信息暂不可用」时按原因给出三种明确说明，详见 [docs/state-copy.md](docs/state-copy.md)。

---

## 界面预览

### 手环端（192×490）

![手环上的几种显示（示意图）](docs/images/band-screens.png)

<sub>示意图：按手环页面实际使用的图标、字号和颜色绘制，并非实机照片；字体与行距在真机上略有差异。</sub>

### 手机端

| 等待导航 | 导航中（示例数据） | 信息暂不可用（写明原因） |
|:---:|:---:|:---:|
| <img src="docs/images/phone-home-waiting.png" width="220" alt="手机主页：等待导航"> | <img src="docs/images/phone-home-navigating.png" width="220" alt="手机主页：导航中"> | <img src="docs/images/phone-home-unavailable.png" width="220" alt="手机主页：信息暂不可用"> |

- 中间大卡片即手环端显示内容的实时镜像。
- 「手环：已发现，尚未确认收到」表示手机已找到手环节点，但不代表手环已回执。
- 点击底部「连接诊断与测试」可进入诊断页，开关「开始导航时自动拉起手环导航页」（默认开启），并查看最近一次自动拉起的结果：

<img src="docs/images/phone-diagnostics-autolaunch.png" width="440" alt="诊断页：自动拉起开关与上一次结果">

<sub>截图来自 Redmi K90 至尊版。「导航中」为应用内置合成示例数据（路名“合成道路”），「信息暂不可用」为真实导航结束后的状态。</sub>

---

## 验证状态

以下验证结论均来自作者本人的一套实机环境：**Redmi K90 至尊版（HyperOS 3.0 / Android 16）+ 小米手环 9 NFC（固件 3.1.32）+ 小米运动健康 3.59.1**（2026 年 10 月）。其余手机、固件及系统版本尚未验证。

| 验证项 | 状态 |
|---|---|
| 读取高德真实导航通知，解析「N 米后左转」「直行 N 米」等样本 | ✅ 已真机确认（步行） |
| 经官方 SDK 发送并收到手环导航页回执 | ✅ 已确认（往返约 0.1–0.5 秒） |
| 导航开始时自动拉起手环导航页 | ✅ 已确认（会顶掉手环当前页面；手环熄屏时不会自行亮屏） |
| 手环显示「暂无导航」及文字居中 | ✅ 已目视确认 |
| 仅在导航期间持有唤醒锁、空闲时不持有 | ✅ 已真机测量 |
| 覆盖安装 / 重启 / 进程被划掉后导航桥与通知监听自动恢复 | ✅ 已观察到（需为本应用与小米运动健康开启自启动、省电“无限制”） |
| 转向与临近提醒的震动手感 | 🚧 已实现，真机体感未专门验证 |
| 骑行模式的真实路线导航 | ⏳ 未真机验证（已完成协议与单元测试） |
| 连续 30 分钟以上锁屏/口袋场景、运动记录中被顶掉、长时空闲后台拉起 | ⏳ 未验证 |
| [PROJECT_SPEC.md](PROJECT_SPEC.md) 第 9 节 A01–A12 验收清单 | ⏳ 尚未完整跑完 |

> [!NOTE]
> 高德地图的通知文本并不固定：有时仅发送「高德地图持续为您导航」这类通用文案而不含方向与距离，此时手环会安全显示「暂无导航」，绝不猜方向。

---

## 构建与安装

目前仓库**不提供预编译的 APK / RPK**，请按以下步骤本地构建。

### 手机端（Android）

**环境要求**：JDK 17、Android SDK（`compileSdk 37`）、Python 3、`keytool`（首次构建自动生成本地调试签名）。

1. **放入小米官方 SDK**：`xms-wearable-lib_1.4_release.aar` 不随仓库分发。请按 [docs/sdk-provenance.md](docs/sdk-provenance.md) 从小米官方示例包获取，放入 `app/libs/`，并运行 `python scripts/check-aar-hash.py` 校验哈希。
2. **编译与单测**：

```bash
# 二选一：设置 ANDROID_HOME 环境变量，或在根目录创建 local.properties（写入 sdk.dir=...，已被 .gitignore 忽略）
export ANDROID_HOME=/path/to/Android/Sdk

./gradlew :app:testDebugUnitTest assembleDebug     # Windows 请使用 gradlew.bat
# 产物：app/build/outputs/apk/debug/app-debug.apk
```

- **技术栈**：Kotlin、Jetpack Compose、AGP 9.4.1、Gradle 9.8.1（使用仓库自带 Wrapper），`minSdk 26` / `targetSdk 36`。
- **本地签名**：首次构建会调用 `scripts/gen-debug-signing.py` 在 `app/signing/` 下生成调试密钥与证书（已加入 `.gitignore`，请妥善保管、切勿提交）。

### 手环端（Vela 快应用 RPK）

**环境要求**：Node.js 20+（作者环境为 Node 24）。

```bash
cd band-app && npm install        # 安装 aiot-toolkit 2.0.5
cd .. && node scripts/build-rpk.js
# 产物：band-app/dist/com.minavigatering.probe.debug.<versionName>.rpk
```

- 手环端与手机端**必须同包名、同签名证书**（小米官方 interconnect 要求），RPK 会复用 `app/signing/` 中的证书，请**先完成一次手机端构建**。详见 [docs/rpk-build.md](docs/rpk-build.md)。
- 手环端基于 UX + JavaScript（`band-app/src`），`designWidth: 192`，适配 `192×490` 屏幕。

### 运行测试

```bash
# 手机端 JVM 单元测试（49 项）
./gradlew :app:testDebugUnitTest

# 手环端协议与会话测试
cd band-app && npm install
cd .. && node --test band-app/test/startup.test.js band-app/test/session.test.js band-app/test/codec.test.js
```

> `scripts/test-product-runtime.js` 依赖作者本机只读快应用运行层（硬编码路径），外部环境无法直接运行；`tests/` 下的 Python 测试与作者实机探针环境相关。

### 安装步骤

1. **手机端**：`adb install -r app/build/outputs/apk/debug/app-debug.apk`
2. **手环端**：手动将 RPK 安装到手环。可参考小米官方资料中的「Debug → 第三方应用 → 安装 RPK」路径（需匹配版本的小米运动健康，见 [PROJECT_SPEC.md](PROJECT_SPEC.md) 第 10 节），或使用第三方蓝牙安装工具。安装前请务必核对文件哈希。

---

## 首次设置

打开手机上的「导航环」，按主页底部的「设置清单」完成三步（全部完成后清单会自动隐藏）：

1. **允许「通知读取」**：点击「允许」跳转系统设置，为「导航环」开启权限（应用仅读取高德通知）。
2. **防止后台冻结**（小米 / HyperOS）：将**本应用**与**小米运动健康**均设为「允许自启动」、省电策略「无限制」，并豁免电池优化（清单内提供快捷入口）。否则息屏后系统会冻结后台导致手环断更。
3. **选择模式并开启**：选择「步行」或「骑行」，点击「开启导航桥」。

## 日常使用

1. 保持手机端「导航桥」开启（重启手机或覆盖安装后会自动恢复，无需每次手动打开）。
2. 在高德地图中发起步行或骑行导航。
3. 手环上的「导航环」页面会自动拉起（熄屏时不会自行亮屏，抬腕即见），展示转向箭头、动作名、距离及路名（高德提供时显示）。
4. 出现新转向时震动提醒一次；步行距转弯 **30 米**、骑行距转弯 **100 米**时再提醒一次（同一转向最多提醒两次）。
5. 导航结束后手环自动切回「暂无导航」，手机主页会说明原因。

> 如不希望手环页自动拉起，可在手机主页底部进入「连接诊断与测试」，关闭「开始导航时自动拉起手环导航页」开关。

---

## 常见问题

| 现象 | 排查与解决 |
|---|---|
| **开始导航后手环页没自动打开** | 进入诊断页查看「最近一次自动拉起」：`skipped:PAGE_ALIVE`（手环页已打开）、`skipped:ALREADY_LAUNCHED`（本次导航已拉起过一次）、`skipped:SETTING_OFF`（开关已关）、`skipped:BRIDGE_OFF`（导航桥未开）、`skipped:NO_NODE`（未找到手环）、`not-installed`（手环未装应用）。单次导航最多自动拉起一次。 |
| **高德在导航，但手环显示「暂无导航」** | 高德偶尔仅发送「正在为您步行导航」等无方向通用通知，应用不会猜方向，等待下一条带转向的通知即可；手机主页会显示具体原因。 |
| **手环一直显示「连接中」** | 超过 15 秒未收到手机帧。请检查导航桥是否开启、小米运动健康与手环连接是否正常、后台是否被省电策略限制。 |
| **息屏一会儿后不再更新** | 通常为系统冻结后台：请将本应用和小米运动健康设为自启动且省电策略「无限制」。 |
| **手机主页提示「通知读取未连接」** | 前往系统设置将「导航环」的通知读取权限关闭后重新打开即可触发重绑。 |

---

## 消息协议（UTF-8 JSON）

- `state` 字段固定顺序：`v, kind, id, sentAtMs, link, navStatus, action, exitNumber, distanceM, roadName, actionId, mode, heartbeat`
- `ack` 字段：`v, kind, id, refId, sentAtMs`

| 字段 | 取值说明 |
|---|---|
| `kind` | `state` \| `ack` |
| `navStatus` | `idle` \| `active` \| `unrecognized` \| `ended` |
| `action` | `left`, `right`, `straight`, `slight-left`, `slight-right`, `sharp-left`, `sharp-right`, `keep-left`, `keep-right`, `uturn-left`, `uturn-right`, `roundabout-enter`, `roundabout-exit`, `arrive`；其余值一律判为“无法识别”，**绝不回退为 `straight`** |
| `mode` | `walk` \| `cycle` |
| `exitNumber` | 缺省为 `null`，不推断 |

**核心规则（均有单元测试覆盖）**：
- 心跳帧（`heartbeat=true`）每 5 秒发送一次，仅刷新连接存活时间，不修改方向/距离，也不触发震动提醒。
- 手环超过 15 秒未收到有效帧时切为「连接中」，且不依据旧指令产生新提醒。
- 仅在新 `actionId` 出现时提醒一次，单纯距离递减不重复提醒；步行 30 米 / 骑行 100 米临近阈值再提醒一次（同一 `actionId` 最多一次）；若新指令首次出现时已在阈值内，两次提醒合并为一次。

完整需求、状态机表与验收标准见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。

---

## 项目结构与文档索引

```text
app/                  Android 手机端（Kotlin / Jetpack Compose）
  src/main/java/com/minavigatering/probe/
    protocol/         消息结构与 JSON 编解码（纯 Kotlin）
    engine/           导航状态机与提醒去重（纯 Kotlin）
    navigation/       高德通知监听与解析、主页状态映射、设置、开机恢复
    transport/        官方 SDK 通信、前台服务、唤醒锁策略、手环页自动拉起
  libs/               小米官方手机端 SDK（AAR，需自行放入，不入库）
band-app/             手环端 Vela 快应用（UX / JavaScript）
scripts/              RPK 构建、签名生成、包身份核验与实机探针脚本
tests/                探针脚本的 Python 测试
design/               界面设计稿与图标规范（HTML / SVG）
docs/                 功能说明与实机调试记录
PROJECT_SPEC.md       首版需求、状态表与验收标准
```

<details>
<summary><b>展开 <code>docs/</code> 文档索引</b></summary>

| 文档 | 内容 |
|---|---|
| [state-copy.md](docs/state-copy.md) | 手环三种显示与手机端各原因的原句 |
| [auto-launch-band.md](docs/auto-launch-band.md) | 导航开始时自动拉起手环页：规则、日志与限制 |
| [wear-launch-experiment.md](docs/wear-launch-experiment.md) | 拉起接口的实机实验方法 |
| [lockscreen-minimal.md](docs/lockscreen-minimal.md) | 锁屏后的发送链路、唤醒锁规则与自测步骤 |
| [phone-ui-redesign.md](docs/phone-ui-redesign.md) | 手机主页设计说明 |
| [band-readability.md](docs/band-readability.md) | 手环页的可读性设计 |
| [rpk-build.md](docs/rpk-build.md)、[package-identity.md](docs/package-identity.md) | RPK 构建与签名包身份核验 |
| [sdk-provenance.md](docs/sdk-provenance.md) | 官方 SDK 的来源、版本与哈希 |

<sub>其余实机记录与诊断文档细节均以代码与单元测试为准。</sub>

</details>

---

## 开发方式

本仓库大部分代码由多智能体平台 **CoAgentHub** 按「规划 → 拆单 → 执行 → 验收」流程协作完成，每张任务票均包含契约、验证命令与复核记录（`.coagent/` 目录存有流程说明）；需求定义、架构决策与真机验证均由作者本人完成。

## 许可

本仓库的代码、文档与设计稿采用 [MIT 许可证](LICENSE)。第三方组件遵循其各自条款：小米官方手机端 SDK 不随仓库分发（见 [docs/sdk-provenance.md](docs/sdk-provenance.md)），`gradle/wrapper/gradle-wrapper.jar` 来自 Gradle 项目（Apache-2.0）。
