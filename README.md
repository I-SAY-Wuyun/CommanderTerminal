# 司令终端 // COMMANDER TERMINAL

多程序速报外壳：一个常驻桌面的速报挂件，旗下挂着 `HD2 战术终端`、`赛事倒计时`、`备忘录` 三个平级子程序。母壳是蓝白配色，HD2 子程序保留 2026-12-01 之前的黄黑军规配色——它只是外壳里的一个模块，不是外壳本身。窗口会随模块整体换肤：停在 HD2 时连顶栏都是黄黑，切到赛事/备忘则整窗回到纸白蓝。

<p align="center">
  <img src="docs/screenshot-command.png" alt="司令终端 · HD2 战术终端" width="880">
</p>

---

## ▚▚ 部署通告 // FIELD BRIEFING

- **常驻形态**：380×160 无边框挂件，钉在桌面角落；单击展开为 1440×900 指挥台。
- **三个平级模块**：顶栏是三张模块卡，HD2 的四个页面收在它自己的子导航里。
- **双配色**：母壳蓝白（`#4cc2ff`），HD2 作用域（`data-program="hd2"`）回到黄黑（`#ffe81a`）；`body.hd2-theme` 让整个窗口随模块切换，避免上下两块不同配色拼接。
- **静默**：所有告警只做视觉提示，不占用声音设备。
- **单实例**：重复启动只会唤起已有窗口。

## ▚▚ 挂件与托盘 // THE WIDGET

挂件分三层：品牌头 → 模块条 → 内容区。点 `HD2 战术终端` 时左侧出现 40px 子栏（`战况` / `时钟`），点 `赛事` 或 `备忘` 时子栏自动收起，内容直接占满。

<p align="center">
  <img src="docs/screenshot-widget.png" alt="桌面挂件 · HD2 时钟" width="380">
  <img src="docs/screenshot-widget-mo.png" alt="桌面挂件 · 重要指令" width="380">
</p>

<p align="center">
  <img src="docs/screenshot-widget-notes.png" alt="桌面挂件 · 备忘录模块" width="380">
</p>

- 拖动顶部握把移动；位置、层级、透明度、当前模块与子页都会记住。
- 关闭按钮只隐藏到托盘，不退出进程。
- 托盘菜单：`显示` / `设置` / `退出`。

## ▚▚ 打开与退出 // ACCESS PROTOCOL

- **从开始菜单打开**：`Win` 键 → 输入 `司令终端` → 回车。安装脚本只写开始菜单项与开机启动项，**不创建桌面图标**。
- **藏在托盘里时**：单击右下角托盘图标（可能在 `^` 溢出区）即可召回。
- **真正退出**：托盘菜单 → `退出`。窗口关闭按钮只是收起。
- ⚠ `build\CommanderTerminal\CommanderTerminal.exe` 是 PyInstaller 的中间产物，旁边没有 `_internal`，双击会报「找不到指定模块」。请使用安装目录的 exe、`dist\CommanderTerminal\CommanderTerminal.exe` 或开始菜单入口。

## ▚▚ 指挥台巡礼 // INSPECTION TOUR

**银河战争地图**：按真实星球坐标绘制 273 个星球、补给线、进攻箭头、MO 目标、活跃事件环与 DSS 轨道；支持拖拽、滚轮缩放、悬停档案。四大阵营配色区分明确——超级地球蓝、终结族暗黄、机器人红、光能者紫。

![银河地图](docs/screenshot-map.png)

**民主纪元时钟**：自绘 5×7 像素字形、暖琥珀辉光与玻璃管反射。指挥台常驻 HH:MM，CHRONO 页显示 HH:MM:SS 与所在时区、战季、运行时长。

![民主纪元时钟](docs/screenshot-clock.png)

**情报与告警**：银河通讯全文、行星星防战报、银河级事件与静默告警日志并列；HD2 的四个页面共用同一套黄黑面板，并且整窗（含顶栏与模块条）一起转为黄黑；切到赛事/备忘时整窗恢复纸白蓝。

![情报与告警](docs/screenshot-intel.png)

**优先通讯**：新 MO、MO 终局、新行星攻防、银河级事件、战线易手、DSS 换位时，右上角升起通讯浮层并闪烁任务栏——依旧静默。

![优先通讯](docs/screenshot-alert.png)

## ▚▚ 模块货架 // MODULE BAY

指挥台顶栏是三个平级模块：`HD2 战术终端`、`赛事倒计时`、`备忘录`。HD2 的四个页面（`战况` / `银河图` / `情报` / `时钟`）收在它自己的子导航里——HD2 只是程序里的一个模块，不是外壳本身。

**赛事倒计时**（v2.1.0 上线，v2.2.0 加关注）：大窗一行两张大赛卡片，卡内是「下一场」大倒计时；点 `+ 关注队伍 / 赛事` 可以把队伍或赛事单独挂成小标签，标签各自走秒，点标签即切换卡片的主倒计时，`×` 取消关注。小窗保持单条倒计时。数据优先取 Liquipedia / lolesports，取不到时回落到随包的 `data/events.json`，页面会如实标注「离线赛历」；`↻ 刷新赛程` 手动触发同步，调度器每 30 分钟兜底一次。关注弹层的队伍名单自动来自 lolesports.com 与 r6esports.com 全球排名（免 key，随刷新赛程更新），按赛区分组、可折叠。

![赛事倒计时](docs/screenshot-events.png)

![关注选择器](docs/screenshot-events-picker.png)

**备忘录**仍是为多游戏终端预留的席次：地基（SQLite 存储、调度器、限速 HTTP、模块注册表）已铺好，业务代码一到位即可接线；占位页会写明 `STATUS OFFLINE · SCHEMA v1 · SPEC ROADMAP 4.1`，并受 `features.notes` 开关控制。

![模块占位](docs/screenshot-notes.png)

## ▚▚ 终端配置 // SETTINGS

<p align="center">
  <img src="docs/screenshot-settings.png" alt="设置面板" width="880">
</p>

- **窗口层级**：置底 / 通常 / 置顶。置底适合把挂件钉成桌面背景板；置顶则始终压在其他窗口之上。
- **背景透明度**：35%–100%，拖动即时预览并自动保存。作用对象是整个无边框窗口（`LWA_ALPHA`），所以背景变通透时文字也会同步变淡。

配置写入安装目录的 `userdata\settings.json`（1.x 的旧位置 `%LOCALAPPDATA%\HelldiversTactical\settings.json` 会在首次启动时自动迁移）。

## ▚▚ 数据链 // DATA UPLINK

| 链路 | 端点 | 用途 |
| --- | --- | --- |
| 社区 API | `https://api.helldivers2.dev/api/v1` | 星球、事件、玩家数、战况统计（按对方要求携带 `X-Super-Client` / `X-Super-Contact`） |
| ArrowHead 官方 | `https://api.live.prod.thehelldiversgame.com/api` | 本地化 MO 标题、简报、银河级事件、民主空间站 |
| Companion 中继 | `https://helldiverscompanion.com/api/...` | 前两者不可用时接管，并补全新通讯 |
| 本地快照 | `userdata\cache\snapshot.json` / 内置存档 | 完全离线时显示，标注 `CACHE` / `ARCHIVE` |

右上角 `UPLINK` 实时显示当前数据源与最后同步时间；鼠标悬停可查看主/备端点与错误详情。

## ▚▚ 部署安装 // DEPLOYMENT ORDER

### 方式一：安装包（推荐）

1. 解压 `CommanderTerminal-v2.0.0-win64.zip`。
2. 右键 `安装并开机自启.bat` → 以管理员身份运行。
3. 安装到 `D:\工具\CommanderTerminal`（无 D 盘时退回 `%LOCALAPPDATA%\Programs\CommanderTerminal`），同时创建**开始菜单项**与开机启动项，**不建桌面图标**。
4. 启动即出现右下角挂件；用户数据（设置、日志、缓存、WebView2 配置）全部集中在安装目录的 `userdata\`，整个文件夹搬走即可。
5. 左侧 `TERMINAL CONTROL` 面板可随时开关 `开机自启`。

从 1.x 升级时，安装脚本会把 `%LOCALAPPDATA%\HelldiversTactical` 与 `D:\工具\HelldiversTactical\userdata` 里的设置/缓存迁移过来。

卸载：运行安装目录的 `卸载.bat`，或 `install.ps1 -Uninstall`。

### 方式二：便携运行

直接双击 `CommanderTerminal\CommanderTerminal.exe`。首次启动在程序目录下创建 `userdata`；若不可写，才退回 `%LOCALAPPDATA%\CommanderTerminal` 或系统临时目录。

> 请保持 `CommanderTerminal.exe`、`CommanderTerminal.exe.config` 与 `_internal` 文件夹同级。`.exe.config` 用于允许 pythonnet 从非主分区加载本地程序集。

## ▚▚ 快捷键 // CONTROLS

| 操作 | 功能 |
| --- | --- |
| 单击挂件 | 展开指挥台 |
| 拖动挂件握把 | 移动挂件 |
| `1` / `2` / `3` / `4` | HD2 模块内：战况 / 银河地图 / 情报 / 时钟 |
| `5` / `6` | 切到赛事倒计时 / 备忘录模块 |
| `R` | 立即刷新 |
| `Esc` | 关闭设置 / 当前告警 |
| 滚轮 / 拖拽 / 双击 | 地图缩放 / 平移 / 复位 |
| 右上角 `MINI` | 收回桌面挂件 |
| 右上角 `×` | 隐藏到托盘 |
| 托盘菜单 `退出` | 彻底退出进程 |

## ▚▚ 告警条例 // ALERT DOCTRINE

- 首次运行只建立基线，不补发历史告警。
- 新重要指令：`MAJOR_ORDER`，最高级。
- MO 剩余时间 ≤ 6 小时：`MO_EXPIRING`。
- 新行星事件：按事件最大生命值与在线人数评为 `HIGH` / `CRITICAL`。
- 新银河级事件：`GALACTIC_EVENT`。
- 有玩家的星球易手：聚合为一次 `FRONTLINE SHIFT`。
- 民主空间站换位：`DSS`。
- 全部为视觉提醒，**不调用声音设备**。

## ▚▚ 技术档案 // TECH DOSSIER

Python 3.11 · pywebview 6（WebView2 / winforms）· ctypes 直调 User32 / Dwmapi · 原生 HTML/CSS/JS（无框架、无构建步骤）· SQLite（WAL）· Pillow · pystray · PyInstaller（`--onedir`）

- 窗口能力全部走原生 Win32：无边框、隐藏任务栏、DPI 感知、整窗透明度（`LWA_ALPHA`）、窗口层级与「置底保持」看护线程、任务栏闪烁。
- 前端零依赖：像素辉光管字形是手写 5×7 点阵 + CSS 辉光，银河地图是 Canvas 手绘。
- **双主题机制**：母壳变量在 `web/css/style.css` 的 `:root`；HD2 子程序用 `[data-program="hd2"]` 作用域整组覆写回旧配色；`web/css/shell-light.css` 负责纸白蓝母壳与 `body.hd2-theme` 的整窗换肤。`web/css/hd2-legacy.css` 由 `memory/tools/hd2_theme.py` 对比 12-01 前的样式表自动生成，`hd2-overrides.css` 放少量手写修正。改主题时先改母壳变量，再跑一次生成器。
- v2 地基已落地：SQLite 存储、单线程调度器、带限速/ETag/退避的 HTTP 层、多游戏模块注册表。赛事倒计时已上线；备忘录与赛季提醒尚未开工，见 [docs/ROADMAP-v2.md](docs/ROADMAP-v2.md)。

## ▚▚ 编制目录 // MANIFEST

```
app.py                      应用入口 / pywebview 控制器 / 托盘 / JS Bridge
hd2/api.py                  三路数据源、归一化、缓存（HD2 子程序）
hd2/alerts.py               静默告警状态机
hd2/autostart.py            Windows 启动文件夹快捷方式
hd2/config.py               产品标识、路径、设置、旧数据迁移
hd2/winflash.py             Win32 窗口几何 / 窗口层级 / 透明度 / 托盘闪烁
hd2/store.py                SQLite 地基（WAL，schema v1）
hd2/scheduler.py            单线程任务调度（间隔 + 指数退避）
hd2/netcache.py             带限速 / ETag / 退避的 HTTP 缓存
hd2/modules/                多游戏模块注册表 + 绝地潜兵 2 适配器
web/                        HTML / CSS / JS 前端（style.css + hd2-legacy.css + hd2-overrides.css）
data/planets.json           281 个星球静态资料（含简中名）
data/games.json             游戏注册表（hd2 / r6 / lol / ow2）
data/fallback_snapshot.json 内置离线快照
tests/                      M0 地基单元测试（stdlib unittest）
docs/ROADMAP-v2.md          v2 扩展功能规划
build.ps1 / install.ps1     PyInstaller 打包 / 安装脚本
dist/, build/, release/     构建产物（不入库）
```

## ▚▚ 公民开发指南 // DEVELOPMENT

环境：Windows 10/11 + Python 3.11（需 WebView2 运行时，Win11 自带）。

```powershell
python -m pip install -r requirements.txt
python app.py                              # 源码方式启动
python -m unittest discover -s tests -t .  # 单元测试
```

调试 WebView（Chrome DevTools Protocol）：

```powershell
$env:HD2_DEVTOOLS = '1'
python app.py       # http://127.0.0.1:9223/json
# 也可以对冻结版调试：
$env:HD2_DEVTOOLS = '1'; .\CommanderTerminal\CommanderTerminal.exe
```

> 改前端后记得升 `web/index.html` 里的 `?v=` 与 `.widget-build` / `.brand-build` 版本号，否则 WebView2 会继续用缓存；挂件和指挥台都靠它判断新旧。

## ▚▚ 公民问答 // FAQ

**启动时窗口一闪而过？**
查看 `userdata\logs\app.log`。若提示 `Python.Runtime.Loader.Initialize`，确认 `CommanderTerminal.exe.config` 与 exe 同级。

**数据一直显示 `CACHE` / `ARCHIVE`？**
网络环境可能阻断了社区或官方接口。应用会保留最近快照并明确标注，悬停 `UPLINK` 可查看原因。

**告警没有弹出？**
左侧 `事件告警` 需为 ON；首次运行只建立基线。所有告警都是静默的，请留意任务栏闪烁与右上角通讯浮层。

**为什么 HD2 页面是黄黑色，别处是蓝白色？**
这是设计：蓝白是司令终端母壳，黄黑是 HD2 子程序自己的军规配色。为了不出现「上半蓝白、下半黄黑」的拼接感，整个窗口会随当前模块换肤——停在 HD2 时顶栏也是黄黑，切到赛事/备忘就整窗回到蓝白。

**图标和 HD2 的骷髅是什么关系？**
母程序只用自己的「六边形 + 五角星」徽记；绝地潜兵的骷髅只出现在 HD2 模块的卡片与子导航上——它标记的是子程序，不是外壳。安装包里的 `assets/hd2-emblem.ico` 就是这枚骷髅，供未来 HD2 独立入口使用。

**开机没有自启？**
检查 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\司令终端.lnk`，或在应用内关闭再开启一次 `开机自启`。

**任务栏里找不到它？**
预期行为。它是无边框工具窗口，入口只有右下角挂件与托盘隐藏图标区。

**怎么彻底退出？**
托盘菜单 → `退出`。关闭按钮与 `Alt+F4` 都只是隐藏到托盘。

---

> **真理部提醒**：本终端播放的全部内容均由超级地球官方核准。如发现异见、虫巢同情言论或未经授权的和平主义倾向，请立即向最近的民主官报告。
> **为超级地球服役，直至银河光复。**
