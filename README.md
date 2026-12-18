# 司令终端 // COMMANDER TERMINAL

**插件集合体**：一个常驻桌面的速报挂件。母壳只负责窗口、插件图标停靠栏、插件商店、主题容器与托盘；**`HD2 战术终端`、`赛季倒计时`、`备忘录` 以及后续插件一律是附属插件**，平权、可启停、可排序。规划中的新插件是 **`九类异常处理局档案汇编`**（套壳网页插件）。

> **状态说明（v3 规划）**：本 README 已按 v3.0 插件化规划改写。标 **🧭 规划** 的条目尚未实现（图标停靠栏、插件商店、拖动排序、NAA 插件）；标 **✅ 现状** 的是当前安装版（2.x）已经上线的能力，将在 v3.0 迁入插件形态。完整设计、接口、分期见 **[docs/PLAN-v3-plugins.md](docs/PLAN-v3-plugins.md)**。

<p align="center">
  <img src="docs/screenshot-command.png" alt="司令终端 · HD2 战术终端" width="880">
</p>

---

## ▚▚ 部署通告 // FIELD BRIEFING

- **常驻形态 ✅**：380×160 无边框挂件，钉在桌面角落；单击展开为 1440×900 指挥台。
- **插件集合体 🧭**：母壳不认识任何具体插件。已规划 4 个内置插件：`备忘录`（**默认激活**）、`HD2 战术终端`、`赛季倒计时`、`九类异常处理局档案汇编`（套壳网页型：大界面在线嵌入站点，小界面原生速览）。
- **小界面图标停靠栏 🧭**：挂件里以一排**小图标**呈现已激活插件，**点图标**进入该插件界面；图标可**拖动排序**，顺序持久化并与大界面共用。
- **插件商店 🧭**：母壳内置的插件目录，用来**选择激活哪些插件**；全新安装默认只激活 `备忘录`（老用户升级时保留原有激活集合）。
- **双配色 ✅**：母壳蓝白（`#4cc2ff`），HD2 插件保留 2026-12-01 前的黄黑（`#ffe81a`）；整窗随当前插件换肤，不出现上下两套配色拼接。
- **静默 ✅**：所有告警只做视觉提示，不占用声音设备。
- **单实例 ✅**：重复启动只会唤起已有窗口。

## ▚▚ 挂件与托盘 // THE WIDGET

```
┌──────────────────────────────────────────────┐
│ 〔徽记〕 司令终端          ● LIVE  ↻  ⚙  ⛶  ✕ │  品牌头（✅）
├──────────────────────────────────────────────┤
│ [备忘] [HD2] [赛季] [NAA]  ……  [＋商店]        │  🧭 插件图标停靠栏（小图标 · 点击切换 · 拖动排序）
├──────────────────────────────────────────────┤
│              当前插件的小界面内容                │  插件自带 renderSmall，约 380×100
└──────────────────────────────────────────────┘
```

- **图标停靠栏 🧭**：替代现在的文字模块条。每项是 22–24px 单色图标（`plugins/<id>/icon.svg`，`currentColor` 跟随主题），激活项高亮；**单击**切到该插件，**按住拖动**调整顺序；顺序存入 `settings.json → plugins.order`，大界面左侧插件竖栏同步。图标多了横向滚动，不换行；`Alt+←/→` 切换插件、`Alt+Shift+←/→` 移动顺序，作为键盘替代。
- **当前插件的小界面**：由插件自己的 `renderSmall` 渲染，只读取摘要数据（`small_state()`）——例如 HD2 的 MO / 时钟、赛季倒计时的「下一场」大倒计时、备忘录的最近提醒、NAA 的继续阅读卡（见下）。
- **未激活任何插件 🧭**：停靠栏只剩商店图标，内容区提示并给出商店入口。
- **拖动顶部握把 ✅**：移动挂件；位置、层级、透明度、上次停留的插件都会记住。
- **关闭按钮 ✅** 只隐藏到托盘，不退出进程。托盘菜单：`显示` / `设置` / `退出`。
- **现状对照 ✅**：v2.x 目前仍是「品牌头 → 三张文字模块卡 → 内容」且模块为 HD2 / 赛事倒计时 / 备忘录；v3.0 按上图替换。

<p align="center">
  <img src="docs/screenshot-widget.png" alt="桌面挂件 · HD2 时钟（现状）" width="380">
  <img src="docs/screenshot-widget-mo.png" alt="桌面挂件 · 重要指令（现状）" width="380">
</p>

## ▚▚ 插件商店 // PLUGIN STORE（🧭 规划）

- **入口**：停靠栏末端的商店图标、设置面板的「插件商店」。小界面放不下列表，点商店图标会**自动展开指挥台**并打开商店面板。
- **每张插件卡**：图标、名称（中/英）、版本、分类、一句话简介、权限/联网标记、**启用 / 停用开关**、`大 ✓ 小 ✓` 就绪徽章。
- **激活规则**：开关即时生效并写入 `settings.json → plugins.active`，无需重启；未激活插件不加载、不轮询。停用当前正在显示的插件会切到顺序中的下一个；全部停用则显示空状态。不兼容的插件（清单 `api` 不符）灰显并说明原因。
- **默认激活**：全新安装 `active = ["notes"]`（**备忘录默认激活**），其余在商店里可选。老用户升级按原模块开关迁移。
- **范围**：商店 = 随包内置插件目录（+ 以后可扩展远程目录）；**不提供卸载**，内置插件随应用更新；不做第三方任意代码热插拔与付费后端。

## ▚▚ 拖动排序 // DRAG TO REORDER（🧭 规划）

- 指针事件自实现（Pointer Events + `setPointerCapture`，不用 HTML5 DnD）：按住约 6px 位移才算拖动，否则视为单击；插入位置用竖线指示，松手写入 `plugins.order` 并同步另一界面。
- 排序只改顺序，不改激活状态；新的插件默认追加到末尾。
- 大界面同一顺序的**左侧图标竖栏**与挂件停靠栏共用数据。

## ▚▚ 插件目录 // PLUGIN ROSTER

| 插件 id | 名称 | 状态 | 默认激活 | 小界面（380×160） | 大界面（1440×900） |
| --- | --- | --- | --- | --- | --- |
| `notes` | 备忘录 | 🧭 待补 MVP（现为占位页） | ✅ 是 | 最近提醒 / 待办摘要 | 清单、截止倒计时、到期提醒 |
| `hd2` | HD2 战术终端 | ✅ 现有，v3 迁入插件形态 | 否（老用户保留原状） | 重要指令 / 时钟（现 2 页保留） | 战况 / 银河图 / 情报 / 时钟 四页 |
| `events` | 赛季倒计时（现「赛事倒计时」） | ✅ 现有，v3 迁入并统一名称 | 否 | 单条下一场倒计时 | 双列大赛卡、关注标签、队伍检索 |
| `naa-archive` | 九类异常处理局档案汇编 | 🧭 新增规划（套壳网页型） | 否 | 原生「档案速览签」：在册统计 + 今日卷宗 + 九类短签 | 套壳 iframe 载入线上站点，整站交互原样 |

### 九类异常处理局档案汇编（`naa-archive` · 🧭 规划 · 套壳网页插件）

- **内容**：等价于 <https://i-say-wuyun.github.io/NAA-site/> —— 用户本人著作（已确认授权封装，无侵权风险）。
- **站点提供什么**：九类异常（传播种、超越种、生物种、拟人种、附着种、光阴种、位面种、灾害种、概念种）；总则·编例·读法；**在册卷宗**卡片流（卷名/摘要/归档日期/字数/分类/在册人员，按分类、部门、人员、记述员、关键词筛选与搜索，正序/倒序）；**卷宗阅读器**（全文、上一篇/下一卷、重新调取、退出阅读、复制本卷链接、分享本卷）；**阅读进度**（已读到底 / 刚开头 / 继续阅读 / 清除续读记录 / 接上次读到的地方 / 从头读）；**在册人员名册**（调查部 / 执行部 / 信息部 / 工程部 / 医疗部 / 外勤队，按编制·部门筛选，每人名下卷宗与篇名云，类别→篇名云）；原创性声明与页脚署名。
- **不做离线，做套壳网页**：大界面在插件内容区用沙箱 `iframe` 直接加载**线上站点**（`https://i-say-wuyun.github.io/NAA-site/`），站内全部交互原样可用、内容永远是最新；母壳只加很薄的外框：标题行 + `↻ 重新载入` + `在浏览器打开 ↗`，并在加载中显示骨架、失败（断网/站点不可达）显示阻塞层「档案未能调取 · 检查网络后重试」+ 重试/外链。不注入站点、不读站点存储、不随包复制站点资源、不需要同步脚本。站点原有原创性声明与版权署名随页面原样显示，插件「关于」额外标注来源。
- **小界面（380×100，重新设计）= 原生「档案速览签」**：不把网页缩小硬塞，也不展示读不到的「继续阅读进度」（站点是跨域 iframe，母壳拿不到它的 `localStorage`）。三行内容：① 标识行「九类异常处理局 · 档案速览」+ 状态（`ONLINE` / `拉取中…` / `离线 · 显示上次速览`）+ `⟳`；② 数据行「在册 N 卷 · 9 类 · N 人」+「今日卷宗：<卷名> →」；③ 类别行：九类异常短签。点短签 → 打开大界面并优先用站点深链定位类别；点今日卷宗 → 打开大界面（深链支持时打开该卷）；点整卡 → 大界面首页。阅读正文始终在大界面进行。
- **小界面数据从哪来**：插件后端在线获取 —— 拉取站点 `secure/index.enc.json` 并用站点公开的前端算法解密（不下载正文），或优先读取上游未来额外输出的未加密 `meta.json`；每 30 分钟刷新 + 手动刷新，失败时显示离线态/上次摘要快照（仅约 1 KB 摘要，不是离线站点）。
- **主题**：插件声明 `theme.key = "naa"`（取站点纸墨/印章色作令牌，作用于小界面与停靠栏图标）；大界面 iframe 内用站点自身样式。
- **商店元数据**：分类「阅读」、默认不激活、权限 `network`。

## ▚▚ 插件制作标准（v1 · 必须同时满足才能进商店）

完整条款见 [docs/PLAN-v3-plugins.md §7](docs/PLAN-v3-plugins.md)，要点：

1. **一个插件一个文件夹** `plugins/<id>/`：`plugin.json` 清单 + `icon.svg`（24×24 单色 `currentColor`）+ 后端 `PluginBase` 子类 + 前端 `web/view.js`（导出 `renderSmall` / `renderBig` / `update` / `destroy`）+ 测试 + 说明。
2. **两套界面都要有**：`renderSmall` 在 380×100 内容区可用且无横向溢出；`renderBig` 在 1440×900 与 ≥1100×700 可用、长内容插件内部滚动、不遮盖母壳。缺任一 → 不进商店（`大 ✓ 小 ✓` 徽章为硬门槛）。插件分**原生型**与**套壳网页型（web-plugin）**：套壳型的大界面是外部/在线网页的 iframe（`surfaces.expanded = {type:"web", url, sandbox}`，必须有加载骨架、失败重试与外链兜底），**小界面仍必须另行设计为原生速览**，不允许把网页缩进 380×100、也不得依赖跨域页面内部状态。
3. **清单驱动，母壳零特判**：名称、图标、主题、刷新策略、商店元数据全部写在 `plugin.json`；母壳不得出现按插件 id 的特判。
4. **状态与刷新契约**：`bootstrap()` 推初始状态，`small_state()` 给小界面摘要；离线/缓存态必须如实标注；只写 `userdata/plugins/<id>/` 与自己的设置命名空间；`deactivate()` 后不再轮询/推送。
5. **商店可加入**：提供 `store.listed/default_active/category/summary/permissions/publisher` 字段；接口版本 `api` 与母壳兼容；默认激活只给经产品确认的插件（当前仅备忘录）。
6. **主题与无障碍**：颜色走主题变量；图标/按钮有 `title`/`aria-label`；拖动排序有键盘替代。
7. **自动检查**：`memory/tools/static_check.py` 增补清单/图标/入口/作用域 CSS 检查，`tests/test_plugins.py` 覆盖清单校验、启停往返、排序与迁移；不通过不得合并。

## ▚▚ 安装与退出 // ACCESS PROTOCOL（✅ 现状）

- **从开始菜单打开**：`Win` 键 → 输入 `司令终端` → 回车。安装脚本只写开始菜单项与开机启动项，**不创建桌面图标**。
- **藏在托盘里时**：单击右下角托盘图标（可能在 `^` 溢出区）即可召回。
- **真正退出**：托盘菜单 → `退出`。窗口关闭按钮只是收起。
- ⚠ `build\CommanderTerminal\CommanderTerminal.exe` 是 PyInstaller 的中间产物，旁边没有 `_internal`，双击会报「找不到指定模块」。请使用安装目录的 exe、`dist\CommanderTerminal\CommanderTerminal.exe` 或开始菜单入口。

## ▚▚ 指挥台巡礼 // INSPECTION TOUR（✅ 现状 · 待迁入插件形态）

**银河战争地图**：按真实星球坐标绘制 273 个星球、补给线、进攻箭头、MO 目标、活跃事件环与 DSS 轨道；支持拖拽、滚轮缩放、悬停档案、缩放按钮在左下角。四大阵营配色区分明确——超级地球蓝、终结族暗黄、机器人红、光能者紫。

![银河地图](docs/screenshot-map.png)

**民主纪元时钟**：自绘 5×7 像素字形、暖琥珀辉光与玻璃管反射。指挥台常驻 HH:MM，CHRONO 页显示 HH:MM:SS 与所在时区、战季、运行时长。

![民主纪元时钟](docs/screenshot-clock.png)

**情报与告警**：银河通讯全文、行星星防战报、银河级事件与静默告警日志并列；HD2 的四个页面共用同一套黄黑面板，整窗随插件转黄黑；切到赛季/备忘等纸白插件时整窗恢复纸白蓝。

![情报与告警](docs/screenshot-intel.png)

**优先通讯**：新 MO、MO 终局、新行星攻防、银河级事件、战线易手、DSS 换位时，右上角升起通讯浮层并闪烁任务栏——依旧静默。

![优先通讯](docs/screenshot-alert.png)

## ▚▚ 现有功能货架 // MODULE BAY（✅ 现状：v2.x 的「模块」，v3 起为插件）

**HD2 战术终端**（`hd2`）：四个页面（`战况` / `银河图` / `情报` / `时钟`）收在自己的子导航里。子导航、黄黑主题、托盘告警都属于该插件；母壳不再内置任何 HD2 逻辑。

**赛季倒计时**（`events`，现名「赛事倒计时」，v2.1.0 上线、v2.2.0 加关注、v2.4.0 接入自动战队名册）：大窗一行两张大赛卡，卡内是「下一场」大倒计时；点 `+ 关注队伍 / 赛事` 可把队伍或赛事挂成小标签，各自走秒，点标签切换主倒计时，`×` 取消关注。小窗保持单条倒计时。赛程优先取 Liquipedia / lolesports，回落随包 `data/events.json` 并标注「离线赛历」；`↻ 刷新赛程` 手动触发同步，调度器每 30 分钟兜底。关注弹层的队伍名单自动来自 lolesports.com（LoL，58 队 / 6 赛区）与 r6esports.com 全球排名（R6，67 队 / 5 赛区），随刷新赛程更新，按赛区分组可折叠；离线可导入 Liquipedia 存档。

![赛季倒计时（现状）](docs/screenshot-events.png)

![关注选择器（现状）](docs/screenshot-events-picker.png)

**备忘录**（`notes`）：目前仍是占位页 `STATUS OFFLINE · SCHEMA v1 · SPEC ROADMAP 4.1`，地基（SQLite 存储、调度器、限速 HTTP、注册表）已铺好。**v3 规划要求它默认激活并补齐 MVP（清单 + 截止倒计时 + 到期提醒）**，否则默认界面是占位页。

![备忘录占位（现状）](docs/screenshot-notes.png)

## ▚▚ 终端配置 // SETTINGS（✅ 现状）

<p align="center">
  <img src="docs/screenshot-settings.png" alt="设置面板" width="880">
</p>

- **窗口层级**：置底 / 通常 / 置顶。置底适合把挂件钉成桌面背景板；置顶则始终压在其他窗口之上。
- **背景透明度**：35%–100%，拖动即时预览并自动保存。作用对象是整个无边框窗口（`LWA_ALPHA`），所以背景变通透时文字也会同步变淡。
- **🧭 规划新增**：设置面板加「插件商店」入口与已激活插件计数；其余窗口选项保持不变。

配置写入安装目录的 `userdata\settings.json`（1.x 的旧位置 `%LOCALAPPDATA%\HelldiversTactical\settings.json` 会在首次启动时自动迁移）。v3 将新增：

```json
"plugins": { "active": ["notes"], "order": ["notes", "hd2", "events", "naa-archive"], "last_selected": "notes" }
```

旧 `features` 开关与 `widgetModule` 读取时迁移；插件私有数据放 `userdata\plugins\<id>\`。

## ▚▚ 数据链 // DATA UPLINK（✅ 现状）

| 链路 | 端点 | 用途 |
| --- | --- | --- |
| 社区 API | `https://api.helldivers2.dev/api/v1` | 星球、事件、玩家数、战况统计（按对方要求携带 `X-Super-Client` / `X-Super-Contact`） |
| ArrowHead 官方 | `https://api.live.prod.thehelldiversgame.com/api` | 本地化 MO 标题、简报、银河级事件、民主空间站 |
| Companion 中继 | `https://helldiverscompanion.com/api/...` | 前两者不可用时接管，并补全新通讯 |
| 本地快照 | `userdata\cache\snapshot.json` / 内置存档 | 完全离线时显示，标注 `CACHE` / `ARCHIVE` |
| 赛事数据 | Liquipedia / lolesports.com / r6esports.com | 赛程与战队名册（属于 `events` 插件，随刷新赛程更新） |
| NAA 档案 🧭 | `https://i-say-wuyun.github.io/NAA-site/`（套壳 iframe）＋其后端在线拉取的摘要来源 | 大界面直接加载线上站点；后端在线取统计/卷宗目录给小界面；**不做离线** |

右上角 `UPLINK` 实时显示当前数据源与最后同步时间；鼠标悬停可查看主/备端点与错误详情。

## ▚▚ 部署安装 // DEPLOYMENT ORDER（✅ 现状）

### 方式一：安装包（推荐）

1. 解压 `CommanderTerminal-v2.0.0-win64.zip`。
2. 右键 `安装并开机自启.bat` → 以管理员身份运行。
3. 安装到 `D:\工具\CommanderTerminal`（无 D 盘时退回 `%LOCALAPPDATA%\Programs\CommanderTerminal`），同时创建**开始菜单项**与开机启动项，**不建桌面图标**。
4. 启动即出现右下角挂件；用户数据（设置、日志、缓存、WebView2 配置）全部集中在安装目录的 `userdata\`，整个文件夹搬走即可。
5. 左侧 `TERMINAL CONTROL` 面板可随时开关 `开机自启`。

从 1.x 升级时，安装脚本会把 `%LOCALAPPDATA%\HelldiversTactical` 与 `D:\工具\HelldiversTactical\userdata` 里的设置/缓存迁移过来。卸载：运行安装目录的 `卸载.bat`，或 `install.ps1 -Uninstall`。

### 方式二：便携运行

直接双击 `CommanderTerminal\CommanderTerminal.exe`。首次启动在程序目录下创建 `userdata`；若不可写，才退回 `%LOCALAPPDATA%\CommanderTerminal` 或系统临时目录。

> 请保持 `CommanderTerminal.exe`、`CommanderTerminal.exe.config` 与 `_internal` 文件夹同级。`.exe.config` 用于允许 pythonnet 从非主分区加载本地程序集。

## ▚▚ 快捷键 // CONTROLS

| 操作 | 功能 |
| --- | --- |
| 单击停靠栏图标 🧭 | 切到该插件的小界面 |
| 按住图标拖动 🧭 | 调整插件顺序（顺序存 `plugins.order`） |
| `Alt+←/→` 🧭 | 在已激活插件间切换 |
| `Alt+Shift+←/→` 🧭 | 移动当前插件顺序 |
| 单击挂件（品牌头/空白） ✅ | 展开指挥台 |
| 拖动挂件握把 ✅ | 移动挂件 |
| `1` / `2` / `3` / `4` ✅ | HD2 插件内：战况 / 银河地图 / 情报 / 时钟 |
| `5` / `6` ✅ | 切到赛事倒计时 / 备忘录（v3 若对应插件未激活则该键无效） |
| `R` ✅ | 立即刷新当前插件 |
| `Esc` ✅ | 关闭设置 / 商店 / 当前告警 |
| 滚轮 / 拖拽 / 双击 ✅ | 地图缩放 / 平移 / 复位 |
| 右上角 `MINI` ✅ | 收回桌面挂件 |
| 右上角 `×` ✅ | 隐藏到托盘 |
| 托盘菜单 `退出` ✅ | 彻底退出进程 |

## ▚▚ 告警条例 // ALERT DOCTRINE（✅ 现状）

- 首次运行只建立基线，不补发历史告警。
- 新重要指令：`MAJOR_ORDER`，最高级。
- MO 剩余时间 ≤ 6 小时：`MO_EXPIRING`。
- 新行星事件：按事件最大生命值与在线人数评为 `HIGH` / `CRITICAL`。
- 新银河级事件：`GALACTIC_EVENT`。
- 有玩家的星球易手：聚合为一次 `FRONTLINE SHIFT`。
- 民主空间站换位：`DSS`。
- 全部为视觉提醒，**不调用声音设备**。
- 🧭 规划：告警由插件产生（当前仅 HD2），母壳只负责展示；插件停用后不再产生告警。

## ▚▚ 技术档案 // TECH DOSSIER

Python 3.11 · pywebview 6（WebView2 / winforms）· ctypes 直调 User32 / Dwmapi · 原生 HTML/CSS/JS（无框架、无构建步骤）· SQLite（WAL）· Pillow · pystray · PyInstaller（`--onedir`）

- 窗口能力全部走原生 Win32：无边框、隐藏任务栏、DPI 感知、整窗透明度（`LWA_ALPHA`）、窗口层级与「置底保持」看护线程、任务栏闪烁。
- 前端零依赖：像素辉光管字形是手写 5×7 点阵 + CSS 辉光，银河地图是 Canvas 手绘。v3 插件前端为原生 ES 模块（`renderSmall`/`renderBig`/`update`/`destroy`），无打包链。
- **主题机制**：母壳变量在 `web/css/style.css` 的 `:root`；HD2 用 `[data-program="hd2"]` 作用域整组覆写回旧配色；`web/css/shell-light.css` 负责纸白蓝母壳与整窗换肤。`web/css/hd2-legacy.css` 由 `memory/tools/hd2_theme.py` 对比 12-01 前的样式表自动生成，`hd2-overrides.css` 放少量手写修正。v3 起主题由插件清单 `theme.key` 声明（`hd2` / `paper` / `naa`），母壳不再硬编码 `hd2-theme` 特判。
- **插件后端契约 🧭**：`PluginBase`（`activate` / `deactivate` / `bootstrap` / `small_state` / `handle(action,payload)` / `refresh`），`services` 注入 settings、storage、scheduler、netcache、push；前端经 `window.pywebview.api.plugin_call(id, action, payload)` 调用，母壳用 `window.HD2.receive({type:"plugin", id, data})` 推送；旧桥接函数保留薄适配层过渡。
- **插件清单 🧭**：`plugins/<id>/plugin.json`（id、name、version、api、icon、theme、store、surfaces、backend、bus），母壳只读清单；`api` 不兼容的插件在商店灰显并拒绝激活。
- v2 地基已落地：SQLite 存储、单线程调度器、带限速/ETag/退避的 HTTP 层、多游戏模块注册表。赛事倒计时已上线；备忘录 MVP 与赛季提醒尚未开工，见 [docs/ROADMAP-v2.md](docs/ROADMAP-v2.md)。

## ▚▚ 编制目录 // MANIFEST

```
app.py                      应用入口 / pywebview 控制器 / 托盘 / JS Bridge（v3 起只做路由）
hd2/api.py                  HD2 插件的数据源、归一化、缓存
hd2/alerts.py               静默告警状态机
hd2/autostart.py            Windows 启动文件夹快捷方式
hd2/config.py               产品标识、路径、设置、旧数据迁移
hd2/winflash.py             Win32 窗口几何 / 窗口层级 / 透明度 / 托盘闪烁
hd2/store.py                SQLite 地基（WAL，schema v1）
hd2/scheduler.py            单线程任务调度（间隔 + 指数退避）
hd2/netcache.py             带限速 / ETag / 退避的 HTTP 缓存
hd2/modules/                现状：多游戏模块注册表 + HD2/赛事适配器 → v3 迁为 hd2/plugins/
plugins/                    🧭 规划：每插件一目录（plugin.json / icon.svg / backend.py / web/view.js）
plugins/naa-archive/web/    🧭 规划：NAA 原生小界面（速览签）+ 大界面 iframe 壳（不随包复制站点）
web/                        HTML / CSS / JS 前端（style.css + hd2-legacy.css + hd2-overrides.css + shell-light.css）
data/planets.json           281 个星球静态资料（含简中名）
data/games.json             events 插件内部游戏注册表（hd2 / r6 / lol / ow2）
data/events.json            内置离线赛历
data/teams.json             战队名册缓存（不入库）
data/fallback_snapshot.json 内置离线快照
tests/                      M0 地基单元测试（stdlib unittest），v3 增 tests/test_plugins.py
docs/ROADMAP-v2.md          v2 扩展功能规划（赛事/赛季/备忘录）
docs/PLAN-v3-plugins.md     ★ v3 插件化完整规划（架构、清单、商店、标准、NAA 插件、分期）
build.ps1 / install.ps1     PyInstaller 打包 / 安装脚本
dist/, build/, release/     构建产物（不入库）
```

## ▚▚ 公民开发指南 // DEVELOPMENT

环境：Windows 10/11 + Python 3.11（需 WebView2 运行时，Win11 自带）。

```powershell
python -m pip install -r requirements.txt
python app.py                              # 源码方式启动
python -m unittest discover -s tests -t .  # 单元测试
python memory\tools\static_check.py        # 清单 / 结构自检
```

调试 WebView（Chrome DevTools Protocol）：

```powershell
$env:HD2_DEVTOOLS = '1'
python app.py       # http://127.0.0.1:9223/json
# 也可以对冻结版调试：
$env:HD2_DEVTOOLS = '1'; .\CommanderTerminal\CommanderTerminal.exe
```

> 改前端后记得升 `web/index.html` 里的 `?v=` 与 `.widget-build` / `.brand-build` 版本号，否则 WebView2 会继续用缓存；挂件和指挥台都靠它判断新旧。

**做一个新插件**（v3 标准，详见 [docs/PLAN-v3-plugins.md §7](docs/PLAN-v3-plugins.md)）：复制 `plugins/_template/` → 改 `plugin.json`（id/name/version/api/theme/store 元数据）→ 放 `icon.svg`（24×24 `currentColor`）→ 实现 `PluginBase` 子类（`bootstrap`/`small_state`/`handle`）→ 写 `web/view.js` 的 `renderSmall`（380×100）与 `renderBig`（1440×900，最小 1100×700）→ 加测试与截图 → 运行 `static_check` 与 `unittest` 全绿后，插件才会在商店显示 `大 ✓ 小 ✓` 并可被激活。

## ▚▚ 公民问答 // FAQ

**司令终端到底是什么？**
按 v3.0 规划，它是**插件集合体**：母壳只提供挂件窗口、图标停靠栏、插件商店、主题与托盘；HD2、赛季倒计时、备忘录、NAA 档案都是插件。当前安装版（2.x）尚未完成这次迁移，界面里仍叫「模块」。

**为什么小界面变成一排图标了？🧭**
规划如此：挂件只有 380×160，用 22–24px 的小图标停靠栏替代文字模块卡，点图标进入对应插件界面；图标可拖动排序，顺序与指挥台左侧插件竖栏共用。

**插件商店里能做什么？🧭**
选择激活哪些插件（开关即时生效）、看每个插件的图标/版本/简介/权限与「大 ✓ 小 ✓」就绪徽章、搜索和按状态分组。商店不提供卸载，内置插件随应用更新。**备忘录是全新安装默认唯一激活的插件。**

**备忘录不是还没做吗？🧭**
对。所以 v3.0 把「备忘录 MVP」列为前置条件：清单 + 截止倒计时 + 到期提醒；否则默认激活的就是占位页。范围见规划 §11。

**为什么 HD2 页面是黄黑色，别处是蓝白色？**
这是设计：蓝白是司令终端母壳，黄黑是 HD2 插件自己的军规配色。为了不出现「上半蓝白、下半黄黑」的拼接感，整个窗口会随当前插件换肤；v3 起由插件清单的 `theme.key` 决定（`hd2` → 黄黑，`paper` → 纸白蓝，`naa` → 档案纸墨）。

**图标和 HD2 的骷髅是什么关系？**
母程序只用自己的「六边形 + 五角星」徽记；绝地潜兵的骷髅只出现在 HD2 插件的卡片与子导航上——它标记的是插件，不是外壳。安装包里的 `assets/hd2-emblem.ico` 就是这枚骷髅，供 HD2 独立入口使用。v3 起每个插件都有自己的小图标。

**九类异常处理局档案汇编会联网吗？🧭**
会，而且只做联网：它是**套壳网页插件**——大界面直接嵌入线上 <https://i-say-wuyun.github.io/NAA-site/>，不做离线打包，内容随站点更新；小界面是原生的「档案速览签」，数据由插件后端在线获取（在册统计、九类短签、今日卷宗）。断网时小界面显示离线态（有摘要快照则标注显示上次速览），大界面显示「档案未能调取」+ 重试/在浏览器打开。版权归作者本人，站点原创性声明与署名原样保留。

**启动时窗口一闪而过？**
查看 `userdata\logs\app.log`。若提示 `Python.Runtime.Loader.Initialize`，确认 `CommanderTerminal.exe.config` 与 exe 同级。

**数据一直显示 `CACHE` / `ARCHIVE`？**
网络环境可能阻断了社区或官方接口。应用会保留最近快照并明确标注，悬停 `UPLINK` 可查看原因。

**告警没有弹出？**
左侧 `事件告警` 需为 ON；首次运行只建立基线。所有告警都是静默的，请留意任务栏闪烁与右上角通讯浮层。

**开机没有自启？**
检查 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\司令终端.lnk`，或在应用内关闭再开启一次 `开机自启`。

**任务栏里找不到它？**
预期行为。它是无边框工具窗口，入口只有右下角挂件与托盘隐藏图标区。

**怎么彻底退出？**
托盘菜单 → `退出`。关闭按钮与 `Alt+F4` 都只是隐藏到托盘。

---

> **真理部提醒**：本终端播放的全部内容均由超级地球官方核准。如发现异见、虫巢同情言论或未经授权的和平主义倾向，请立即向最近的民主官报告。
> **为超级地球服役，直至银河光复。**
