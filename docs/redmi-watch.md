# Redmi Watch 5 / Redmi Watch 6 方屏适配

## 结论与状态

- **支持方式**：同一份 Android APK + 同一个 RPK，不需要为 Redmi Watch 另建包或另用签名。手机端代码没有按设备型号分支。
- **状态**：方屏布局按小米官方 Vela 文档修改，并有单测 `band-app/test/watch-layout.test.js` 锁定尺寸；**没有在 Redmi Watch 5 / 6 真机上安装或运行过**，不能视为实机验收。

## 设备差异

| | 小米手环 9 | Redmi Watch 5 / 6 |
|---|---|---|
| 屏幕 | 192×490，胶囊形（`pill-shaped`） | 432×514，矩形（`rect`），2.07" AMOLED |
| PPI / DPR | 325 / 2.0 | 324 / 2.0（官方多屏表取值） |
| 屏幕宽度（dp） | 96 | 216 |
| manifest `designWidth` | 192 | 192（同一份 manifest） |
| 1 设计 px 对应物理 px | 1.0 | 432 / 192 = 2.25 |
| 设计 px 下的可见高度 | 490 | 514 / 2.25 ≈ 228.4 |

数据来源：小米官方 Vela 文档 [多屏适配](https://iot.mi.com/vela/quickapp/zh/guide/multi-screens/) 与 [媒体查询](https://iot.mi.com/vela/quickapp/zh/guide/framework/style/media-query.html)（后者的“支持明细”表明确列出 REDMI Watch 5、REDMI Watch 6 支持媒体查询）。

## 改动

### 1. 页面布局（`band-app/src/pages/index/index.ux`）

manifest 的 `designWidth` 保持 192 不变，小米手环 9 的基础样式一个数值都没改。仅在样式末尾增加：

```css
@media (shape: rect) { ... }
```

| 元素 | 手环 9 基准（设计 px） | Redmi Watch 5/6（设计 px） | Watch 上物理 px |
|---|---|---|---|
| 方向图标 | 140×140 | 68×68 | 153 |
| 方向文字 `.title` | 42 | 24 | 54 |
| 距离（4 位及以上）`.distance` | 52 | 36 | 81 |
| 距离（≤3 位）`.distance-short` | 64 | 40 | 90 |
| 路名 `.road` | 34 | 19 | 42.75 |
| 环岛出口 `.exit` | 26 | 13 | 29.25 |
| 诊断行 `.diag-line` | 15 | 10 | 22.5 |

高度预算（五行同时显示、行高按 1.5 估算）：

```
68 + (24 + 40 + 19 + 13) × 1.5 = 212 设计 px ≤ 228.4 设计 px
```

距离字号仍按数字位数分档：`<=3` 位用 `.distance-short`，`>=4` 位回落到 `.distance`；由于 `designWidth` 不变，内容宽度仍是 176 设计 px，原来 4 位单行、5 位以上可能换行的档位约束在 Watch 上只会更宽松。

隐藏诊断块（长按方向文字展开）在 Watch 上仍可能超出屏幕高度，这是调试入口，正常导航界面不受影响。

### 2. 清单版本号（`band-app/src/manifest.json`）

- `versionCode`：11 → 12（让设备把新 RPK 当作更新；`versionName` 保持 `0.2.0-navigation`，现有门禁按它派生 RPK 文件名）。
- `package`、`designWidth`、`deviceTypeList`、`features`、`minPlatformVersion` 均未改。

### 3. 手机端

未改代码。`XiaomiWearableTransport` 通过 `NodeApi.getConnectedNodes()` 取节点，不区分手环 / 手表；消息通道与权限检查仍走官方 SDK。导航开始时自动拉起使用同一个 `launchWearApp(node, "pages/index")`。

## 接口兼容性依据

均为官方文档 / 社区资料层面的依据，不是本项目的实机结果：

- `system.interconnect`：快应用与同包名、同签名的 Android 应用通信；官方文档未按设备型号区分。`app.ux` 已按官方文档实现 `instance` / `onmessage` / `onopen` / `onclose` / `onerror` / `getReadyState` / `diagnosis`。
- `system.vibrator` 的 `vibrate`：官方文档“不支持设备产品”一栏为空，支持列表包含 REDMI Watch 5、REDMI Watch 6。
- `@media (shape: rect)`：官方媒体查询支持明细列出 REDMI Watch 5、REDMI Watch 6。
- `deviceTypeList: ["watch"]`：官方 manifest 文档说明当前只支持 `watch`，手环 9 与 Redmi Watch 都使用该值。

## 安装说明

- 与手环 9 使用同一个 RPK；手环端必须与手机端同包名 `com.minavigatering.probe`、同签名证书。
- 安装入口与官方文档一致（小米运动健康 Debug → 第三方应用 → 安装 RPK），或第三方蓝牙安装工具。安装前核对 RPK 哈希。
- 需要跑 Vela 快应用的标准版 Redmi Watch 5 / 5 eSIM / Redmi Watch 6；社区资料称 Redmi Watch 5 Active 等型号不支持安装第三方快应用，安装前请确认自己的型号。
- 社区资料提到 Redmi Watch 5 快应用数量有上限（约 20 个），装太多应用可能触发安装失败，与本项目无关但值得留意。

## 仍未验证

- RPK 能否在 Redmi Watch 5 / 6 上安装并打开。
- 设备实际上报 `screenShape=rect`，`@media (shape: rect)` 是否生效，页面是否无裁切、文字可读。
- 手机端 `getConnectedNodes()` 是否返回手表节点、`Permission.DEVICE_MANAGER` 是否按预期授予。
- `system.interconnect` 双向收发、心跳、15 秒断连超时。
- 新转向 / 30 米 / 100 米提醒及 `vibrator.vibrate({ mode: "long" })` 的实际体感（Vela API 在 Redmi Watch 5/6 上只提供 long / short 两种预定义模式，没有振幅参数；long 是快应用能请求的最强单次振动）。
- 自动拉起 `launchWearApp` 在手表上的行为（失败时会记录到诊断页的“最近一次自动拉起”）。
- 熄屏、退到表盘、锁屏长期运行及后台存活。

## 测试

```bash
node --test band-app/test/watch-layout.test.js
```

该测试只读取 `index.ux` 的 `<style>` 与 `manifest.json`，校验：手环 9 基准字号未被改动、`@media (shape: rect)` 存在、方屏尺寸在 432×514 屏幕内不溢出。
