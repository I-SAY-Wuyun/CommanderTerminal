# 司令终端 // COMMANDER TERMINAL

**插件化速报挂件 —— v3.0.0**。常驻桌面的一小块挂件，点开就是整屏指挥台。

母壳只负责「容器」：无边框窗口、图标停靠栏、插件商店、主题换肤、托盘与静默告警的展示。**`备忘录`、`HD2 战术终端`、`赛事倒计时` 都是插件**，平权、可启停、可拖动排序；以后新增的插件也走同一套流程。

> 本 README 只写已经交付的能力。下一阶段的想法见 [docs/PLAN-v3-plugins.md](docs/PLAN-v3-plugins.md)，属于规划，不代表现状。

<p align="center">
  <img src="docs/screenshot-command.png" alt="司令终端 · HD2 战术终端插件" width="880">
</p>

---

## ▚▚ 母壳已交付 // SHIPPED

- **挂件与展开**：380×160 无边框挂件，一键展开为 1440×900 指挥台，再点 `MINI` 收回；位置、大小、层级、透明度与上次停留的插件、子页面都会记住。
- **图标停靠栏**：大窗左侧竖排、挂件顶部横排，只显示已启用的插件；点图标切插件，当前插件高亮。
- **拖动排序**：按住图标拖动即可调整顺序（指针位移超过约 6px 才算拖动，否则是单击）。顺序写入设置，两个界面的停靠栏共用。
- **插件商店**：母壳内置的本地目录，读取 `plugins/<id>/plugin.json`。每行显示图标、中英文名、版本、分类、一句话简介与启用/停用按钮；**启停即时生效，无需重启**。
- **默认与迁移**：全新安装默认**只启用 `notes`（备忘录）**；老版本升级时按原来的模块开关（HD2、赛事倒计时）生成启用列表。停用当前插件会自动切到下一个已启用插件；一个都不启用时显示空状态并引导打开商店。
- **整窗换肤**：母壳纸白蓝；当前插件声明 `theme: "hd2"` 时整个窗口（含顶栏、停靠栏、设置弹窗）切回 HD2 2026-12-01 前的黄黑配色；切到纸白插件再切回来。拼接两套配色的旧观感已去掉。
- **静默原则**：所有告警只做视觉提示（通讯浮层 + 任务栏闪烁），不占用声音设备。
- **单实例**：重复启动只会唤起已有窗口；关闭按钮只隐藏到托盘，托盘菜单可显示 / 设置 / 退出。

## ▚▚ 挂件与托盘 // THE WIDGET

```
┌────────────────────────────────────────────────┐
│ 〔徽记〕 司令终端             ● LIVE  ↻  ⚙  ⛶  ✕ │  品牌头
├────────────────────────────────────────────────┤
│ [备忘] [骷髅] [奖杯]                      [＋]  │  图标停靠栏：点图标切换 · 拖动排序 · 末尾是插件商店
├────────────────────────────────────────────────┤
│                 当前插件的小界面                 │  约 380×95
└────────────────────────────────────────────────┘
```

- 停靠栏只列出**已启用**插件；末尾虚线方框 `＋` 是插件商店入口。
- 点 `＋` 打开插件商店弹层（小窗是紧凑版，大窗是带简介的完整版）。
- 拖动挂件握把移动窗口；`×` 收起进托盘；托盘菜单：显示 / 设置 / 退出。

<p align="center">
  <img src="docs/screenshot-widget.png" alt="挂件 · HD2 时钟" width="380">
  <img src="docs/screenshot-widget-notes.png" alt="挂件 · 备忘录" width="380">
</p>

## ▚▚ 插件商店 // PLUGIN STORE

<p align="center">
  <img src="docs/screenshot-store.png" alt="插件商店" width="880">
</p>

- 目录来自随包的 `plugins/*/plugin.json`：图标、名称、英文缩写、版本、分类、简介、`default_active`。
- 商店里的「启用 / 停用」按钮直接切换插件状态，写入 `userdata/settings.json` 的 `plugins.active`，即时刷新两个界面的停靠栏与页面，不需要重启。
- 商店**不提供卸载**：这三个都是内置插件，随应用更新。

## ▚▚ 拖动排序 // DRAG TO REORDER

- 指针事件自实现（Pointer Events + `setPointerCapture`），按住 6px 位移后进入拖动，否则按单击处理。
- 排序只改 `plugins.order`，不改启用状态；新的插件默认追加在末尾。
- 大窗左侧竖栏与挂件停靠栏顺序一致；启停、排序都会立即同步到另一界面。

## ▚▚ 插件目录 // INCLUDED PLUGINS

| 插件 id | 名称 | 默认启用 | 主题 | 一句话 |
| --- | --- | --- | --- | --- |
| `notes` | 备忘录 | ✅ 是 | 纸白蓝 | 随手记一条：挂件显示最近一条，大面板可增删 |
| `hd2` | HD2 战术终端 | 否（老用户保留原状） | 黄黑（旧 HD2 色） | 重要指令 / 银河图 / 情报与告警 / 时钟 四个页面 |
| `events` | 赛事倒计时 | 否（老用户保留原状） | 纸白蓝 | 彩虹六号、英雄联盟的下一场赛事倒计时，可关注赛事与战队 |

**HD2 战术终端（`hd2`）**：四页子导航「战况 / 银河图 / 情报 / 时钟」，挂件里有「战况 / 时钟」两个子页。子导航、黄黑主题、告警内容都属于这个插件；停用后不再轮询与告警。

**赛事倒计时（`events`）**：大窗双列大卡展示每个游戏的下一场；`+ 关注队伍 / 赛事` 可以额外挂若干倒计时小标签，点标签切换主卡倒计时，`×` 取消关注。赛程优先在线获取（Liquipedia / lolesports），失败时回落到随包的 `data/events.json` 并标注「离线赛历」；`↻ 刷新赛程` 手动触发；战队名单自动同步（英雄联盟 58 队 6 赛区、彩虹六号 67 队 5 赛区），按赛区分组、可折叠。

**备忘录（`notes`）**：默认启用的轻量原生插件。挂件里显示最近一条备忘；大面板顶部输入、回车或点「添加」保存，列表按时间倒序、可单条删除；数据保存在 `userdata/settings.json` 的 `notes` 中。

<p align="center">
  <img src="docs/screenshot-notes.png" alt="备忘录插件" width="880">
</p>

<p align="center">
  <img src="docs/screenshot-events.png" alt="赛事倒计时插件" width="880">
</p>

## ▚▚ 指挥台一瞥 // HD2 PLUGIN TOUR

**银河战争地图**：按真实星球坐标绘制 281 个星球、补给线、进攻箭头、战略目标、活跃事件环；支持拖拽平移、滚轮缩放、悬停档案与左下角缩放按钮。四大阵营配色区分——超级地球蓝、终结族暗黄、机器人红、光能者紫。

![银河地图](docs/screenshot-map.png)

**战争指挥台**：重要指令、奖励 / 截止时间与进度环、作战目标进度、当前活跃战场与通讯简报。

**民主纪元时钟**：自绘像素辉光管字形与暖琥珀辉光，大页显示时分秒、时区与战季。

![民主纪元时钟](docs/screenshot-clock.png)

**情报与告警**：银河通讯、行星星防战报、银河级事件与静默告警日志并列。

![情报与告警](docs/screenshot-intel.png)

## ▚▚ 安装与退出 // INSTALL

1. 解压安装包（如 `CommanderTerminal-v3.0.0-win64.zip`）。
2. 右键 `安装并开机自启.bat` → 以管理员身份运行；安装到 `D:\工具\CommanderTerminal`（无 D 盘时退回 `%LOCALAPPDATA%\Programs\CommanderTerminal`），创建**开始菜单项**与开机启动项，不建桌面图标。
3. `Win` → 输入 `司令终端` → 回车；或从开始菜单启动。
4. 用户数据（设置、日志、缓存、WebView2 配置）集中在安装目录的 `userdata\`，整个文件夹搬走即可；`settings.json` 里的 `plugins` 块保存启停、顺序与备忘。
5. **真正退出**：托盘图标右键 → 退出（关闭窗口只是隐蔽到托盘）。卸载：安装目录的 `卸载.bat`，或 `install.ps1 -Uninstall`。

便携运行：直接双击 `CommanderTerminal\CommanderTerminal.exe`，首次启动在程序目录创建 `userdata`；请保持 `CommanderTerminal.exe`、`CommanderTerminal.exe.config` 与 `_internal` 文件夹同级。

## ▚▚ 终端配置 // SETTINGS

<p align="center">
  <img src="docs/screenshot-settings.png" alt="设置面板" width="880">
</p>

- **窗口层级**：置底 / 通常 / 置顶。
- **背景透明度**：35%–100%，拖动即时预览并自动保存（作用于整个无边框窗口）。
- **开机自启**：HD2 插件面板与设置内均可开关。
- 设置面板不再有「模块」开关：启停与排序全部在**插件商店**和停靠栏完成。

## ▚▚ 快捷键 // CONTROLS

| 操作 | 功能 |
| --- | --- |
| 单击停靠栏图标 | 切到该插件（挂件 / 指挥台共用顺序） |
| 按住图标拖动 | 调整插件顺序 |
| 单击挂件品牌头 / 空白 | 展开指挥台 |
| `1` / `2` / `3` / `4` | HD2 插件内：战况 / 银河地图 / 情报 / 时钟 |
| `R` | 刷新当前插件 |
| `Esc` | 关闭设置 / 商店 / 关注选择器 / 当前告警 |
| 滚轮 / 拖拽 / 双击 | 地图缩放 / 平移 / 复位 |
| 右上角 `MINI` / `×` | 收回挂件 / 隐藏到托盘 |
| 托盘菜单 `退出` | 彻底退出进程 |

## ▚▚ 告警条例 // ALERT DOCTRINE

- 首次运行只建立基线，不补发历史告警。
- 新重要指令 `MAJOR_ORDER`、剩余 ≤ 6 小时的 `MO_EXPIRING`、新行星事件（HIGH / CRITICAL）、银河级事件、行星易手 `FRONTLINE SHIFT`、民主空间站换位 `DSS`。
- 全部为视觉提醒，不占用声音设备；告警的「内容」来自 HD2 插件，母壳只负责展示浮层与闪烁。
- 停用 HD2 插件后不再拉取 HD2 数据、也不会再产生告警。

## ▚▚ 数据链 // DATA UPLINK

| 链路 | 用途 |
| --- | --- |
| 社区 API `api.helldivers2.dev` | 星球、事件、玩家数、战况统计（HD2 插件） |
| ArrowHead 官方 `api.live.prod.thehelldiversgame.com` | 本地化重要指令、简报、银河级事件、空间站（HD2 插件） |
| Companion 中继 | 前两者不可用时接管并补全通讯（HD2 插件） |
| 本地快照 `userdata\cache\snapshot.json` / 内置存档 | 完全离线时显示，界面标注 `CACHE` / `ARCHIVE` |
| Liquipedia / lolesports.com / r6esports.com | 赛程与战队名册（`events` 插件；`data/teams.json` 为本地缓存，不入库） |

右上角 `UPLINK` 显示当前数据源与最后同步时间，悬停可查看详情。

## ▚▚ 技术档案 // TECH DOSSIER

Python 3.11 · pywebview 6（WebView2）· ctypes 直调 User32 / Dwmapi 做窗口能力 · 原生 HTML/CSS/JS（无框架、无构建）· SQLite（WAL）· PyInstaller `--onedir`。

**插件在 v3 里怎么工作（现状）**

- 每个插件一个目录 `plugins/<id>/plugin.json`，字段：`id`、`name`、`en`、`short`、`version`、`type`、`theme`、`icon`、`store{category, summary, default_active}`。`hd2/plugins.py` 负责读取、校验、合并默认顺序与清洗设置（`normalize` / `catalog` / `icon_list`）。
- 三个内置插件的前端实现目前注册在母壳的 `web/js/app.js`（`PLUGIN_ICONS` 与各视图的渲染函数）；**尚未开放第三方代码热插拔**。停用插件后其视图被隐藏、调度任务跳过、不再接收数据。
- 主题：母壳变量在 `web/css/style.css` 的 `:root`；`web/css/shell-light.css` 负责纸白蓝母壳与整窗换肤；HD2 的黄黑配色通过 `body.hd2-theme` 作用域整组覆写（`hd2-legacy.css` 由 `memory/tools/hd2_theme.py` 对比旧样式表生成，`hd2-overrides.css` 放少量手写修正）。
- 窗口能力：无边框、隐藏任务栏、DPI 感知、整窗透明度（`LWA_ALPHA`）、窗口层级看护、任务栏闪烁。
- 代码地图：`app.py`（pywebview 控制器 / 托盘 / JS Bridge）、`hd2/plugins.py`（插件目录）、`hd2/config.py`（产品标识、路径、设置与旧数据迁移）、`hd2/events.py` + `hd2/roster.py`、`hd2/api.py` + `hd2/alerts.py`、`web/`（HTML/CSS/JS）、`plugins/*/plugin.json`、`data/`（星球、赛历、离线快照）、`tests/`（stdlib unittest，含 `tests/test_plugins.py`）。

**开发命令**

```powershell
python -m pip install -r requirements.txt
python app.py                              # 源码方式启动
python -m unittest discover -s tests -t .  # 单元测试
python memory\tools\static_check.py        # 清单 / 结构自检
```

```powershell
$env:HD2_DEVTOOLS = '1'
python app.py       # http://127.0.0.1:9223/json 可用 CDP 调试
```

> 改前端后请同步提升 `web/index.html` 里的 `?v=` 与 `.widget-build` / `.brand-build` 构建号，否则 WebView2 会继续用旧缓存。

## ▚▚ 公民问答 // FAQ

**司令终端和 HD2 战术终端是什么关系？**
司令终端是母壳 / 产品本体；HD2 战术终端只是它的一个插件（原生、默认不启用，老用户升级保留启用状态）。插件商店里可以停用 HD2，只留备忘录。

**为什么我升级后还看到 HD2 和赛事倒计时？**
升级会按你原来的模块开关生成启用列表（HD2 一直开启；v2.1 之后赛事倒计时默认开启）。可以在插件商店里停用它。

**全新安装后为什么只有备忘录？**
v3 的默认集合就是 `["notes"]`；HD2 与赛事倒计时在商店里一键启用即可，顺序也能拖动调整。

**插件顺序 / 启停保存在哪里？**
`<安装目录>\userdata\settings.json` → `"plugins": { "order": ["notes","hd2","events"], "active": [...] }`；备忘在 `notes`。旧版 `features` 字段仍然会同步写一份供兼容。

**为什么 HD2 页面是黄黑色？**
这是 HD2 插件声明的旧军规配色（2026-12-01 前）；整窗随当前插件换肤——停在 HD2 时顶栏、停靠栏、设置弹窗也都是黄黑，切回备忘录 / 赛事 / 商店界面就恢复纸白蓝。

**任务栏里找不到它？**
预期行为：无边框工具窗口，入口是桌面挂件与托盘图标（可能在 `^` 溢出区）。

**数据一直显示 `CACHE` / `ARCHIVE`？**
网络环境可能阻断了社区或官方接口。应用会保留最近快照并明确标注，悬停 `UPLINK` 可查看原因。

**启动时窗口一闪而过？**
查看 `userdata\logs\app.log`。若提示 `Python.Runtime.Loader.Initialize`，确认 `CommanderTerminal.exe.config` 与 exe 同级。

---

> **真理部提醒**：本终端播放的全部内容均由超级地球官方核准。如发现异见、虫巢同情言论或未经授权的和平主义倾向，请立即向最近的民主官报告。
> **为超级地球服役，直至银河光复。**
