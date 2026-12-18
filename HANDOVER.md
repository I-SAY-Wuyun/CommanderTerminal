# 司令终端 Commander Terminal — 交接文档

> 交接范围：项目定位、架构、关键实现决策、已知陷阱、构建发布流程、后续可做项。
> 文档基于 v1.0.0 的交付状态编写，并叠加置顶/拖动修复、挂件 v2、M0 地基记录，2026-12-05 的产品改名「司令终端 Commander Terminal」与双配色改造（v2.0.0），以及 2026-12-08 的赛事模块（v2.1.0）、赛事关注卡片（v2.2.0）与 2026-12-15 的梯队自动名单（v2.4.0），以及 2026-12-18 的 v3 插件化母壳（3.0.0）。

---

## 1. 项目概览

| 项 | 内容 |
|---|---|
| 名称 | 司令终端 Commander Terminal（母产品）；标题栏 `司令终端 // COMMANDER TERMINAL`，标识与目录用 ASCII `CommanderTerminal` |
| 类型 | Windows 桌面常驻小挂件 + 可展开的战术指挥大窗 |
| 数据 | 母壳三个平级模块：`HD2 战术终端`（MO/行星事件/新闻/DSS/统计）、`赛事倒计时`（R6/LoL 赛历 + 倒计时 + 关注队伍/赛事，内置离线赛历 + Liquipedia/lolesports best-effort；队伍名单自动取 lolesports.com / r6esports.com 全球排名）、`备忘录`（占位）；备忘录地基已铺、业务未接线 |
| 技术 | Python 3.11 + pywebview（EdgeChromium/WebView2）+ 原生 HTML/CSS/JS；PyInstaller onedir 打包 |
| 安装位置 | 目标 `D:\工具\CommanderTerminal`（便携数据目录 `userdata\`，C 盘仅在开始菜单/启动菜单各留一个 `.lnk`）；本机当前仍是 1.x 的 `D:\工具\HelldiversTactical`，待重新打包后迁移 |
| 发布方式 | 源码在 GitHub（公开），本地用 `build.ps1` 产出 `dist\CommanderTerminal` 后 `install.ps1` 安装；不把 zip 入库；仓库拟改名为 `CommanderTerminal`（见 §14） |

核心体验：默认 380×160 挂件贴在屏幕右下角（记住上次位置）→ 点击展开 ≤1440×900 指挥台。母壳蓝白，三个平级模块（HD2 战术终端 / 赛事倒计时 / 备忘录），HD2 的四个页面收在它自己的子导航里。挂件同样是三层：品牌头（司令终端）→ 模块条（HD2 / 赛事 / 备忘）→ 内容区；选中 HD2 时左侧出现 40px 子栏（战况 / 时钟）。HD2 作用域（`data-program="hd2"`）保留 12-01 前的黄黑军规配色，其余一律蓝白；整个窗口随模块换肤——HD2 页面连顶栏与模块条一起转黄黑，赛事/备忘则整窗纸白蓝，详见 6.2.8。不出现在任务栏，可缩进托盘；重大事件只做视觉告警不发声；开机自启。

---

## 2. 目录结构

```
CommanderTerminal/
├─ app.py                 程序入口：窗口、AppController、TrayController、Bridge、CLI
├─ hd2/
│  ├─ api.py              数据抓取 / 归一化 / 双源合并 / 缓存回退（905 行）
│  ├─ alerts.py           静默告警引擎（237 行）
│  ├─ config.py           路径解析、默认设置、窗口层级/挂件位置归一化、读写（180 行）
│  ├─ autostart.py        启动项 / 桌面快捷方式（109 行）
│  ├─ winflash.py         Win32：窗口几何、层级三态（含置底 keeper）、透明度、任务栏、托盘闪烁（642 行）
│  ├─ store.py            SQLite 地基：连接、PRAGMA、schema v1 迁移（M0）
│  ├─ scheduler.py        单线程任务调度：间隔可变、失败指数退避（M0）
│  ├─ netcache.py         缓存 + 限速 HTTP：ETag、429 退避、离线回退（M0）
│  ├─ modules/            游戏模块：base.py 契约 / registry.py 注册表 / hd2_mod.py 适配器（M0）
│  └─ util.py             阵营表、时间/时长格式化、原子写 JSON（159 行）
├─ web/
│  ├─ index.html          结构：挂件 #widget、大窗 #app（6 视图）、设置弹窗 #settings-modal（481 行）
│  ├─ css/style.css       蓝白母壳（切角、扫描线）+ `[data-program="hd2"]` 黄黑作用域
│  ├─ css/hd2-legacy.css  生成物：HD2 旧调色板逐条覆写（勿手改）
│  ├─ css/hd2-overrides.css  手写修正（按钮 / 子导航等少数规则）
│  └─ js/
│     ├─ app.js           状态机、渲染、bridge 调用、设置、模块开关（1080 行）
│     ├─ map.js           Canvas 银河地图（571 行）
│     └─ clock.js         像素辉光管时钟（82 行）
├─ data/                  planets.json（281 星）、tasks.json、fallback_snapshot.json、games.json（游戏注册表，M0）
├─ tests/                 unittest：M0 地基（store / scheduler / netcache / registry）
├─ assets/                icon.ico（多尺寸）/ icon.png（1024，托盘与窗口图标）
│                         web/favicon.png（256）——图标与内联 SVG 同源，见 6.2 品牌记录
├─ docs/                  screenshot-{command,map,clock,alert,widget,widget-mo,widget-notes,notes,events,settings}.png
├─ packaging/CommanderTerminal.exe.config
├─ pyi_rth_hd2_pythonnet.py   PyInstaller 运行时 hook（pythonnet 修复）
├─ build.ps1 / install.ps1 / uninstall.ps1 / 安装.bat / 卸载.bat
├─ dist/CommanderTerminal/   构建产物
└─ release/                   发布 zip 与 staging 目录
```

---

## 3. 运行时架构

### 3.1 线程模型

| 线程 | 职责 |
|---|---|
| WebView2 UI 线程 | pywebview 主线程，渲染页面 |
| `hd2-refresh` | `AppController._loop()`：每 `poll_seconds`（默认 60，clamp 30–300）调 `refresh_once()` |
| Bridge 线程 | pywebview 处理 JS `api.*` 调用（注意：**不要在此线程调用 pywebview 的 resize**，会卡死） |
| Tray 线程 | pystray 图标与菜单 |

JS 侧另有 15 秒一次的 `pollState()`（`get_state`）用于补偿推送丢失。

### 3.2 进程内单实例

`MUTEX_NAME = "Local\\CommanderTerminal-v1-8D4B21"`（2.0 起；1.x 是 `Local\\HD2TacticalCommand-v1-8D4B21`，两者不互斥）。第二个实例会弹窗提示并退出（日志 `Single-instance mutex acquired=False`）。
**开发时务必先停掉安装版进程，否则新启动的源码版/新构建版会静默退出。**

⚠ 强杀进程时，WebView2 的 `msedgewebview2.exe` 子进程可能残留并继承 mutex 句柄——此时主进程已不在，但新实例仍报 `acquired=False` 并弹出“已在运行”。清理办法：

```powershell
Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" |
  Where-Object { $_.CommandLine -match 'CommanderTerminal|HelldiversTactical' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
```

### 3.3 窗口三态

| 模式 | 尺寸/位置 | 说明 |
|---|---|---|
| widget | 380×160，工作区右下角 −16px | 默认；`#widget` 可见、`#app` 隐藏 |
| expanded | ≤1440×900、居中（不足时 工作区−80） | `#app` 可见；底部最小 1000×680 |
| 托盘隐藏 | — | `hide_window`，进程继续刷新与告警 |

窗口参数：`frameless=True, shadow=True, on_top=True, easy_drag=False, min_size=(340,140)`，背景色 `#080906`。
小窗尺寸常量在 `app.py` 顶部：`WIDGET_W, WIDGET_H = 380, 160`、`WIDGET_MIN_W, WIDGET_MIN_H = 340, 140`（必须与 `min_size` 同步）。
小窗左栏（rail）现在是 4 个 tab：`clock` 时间（默认）、`mo` 重要指令、`notes` 备忘、`events` 赛事；后两个是占位面板（`.widget-stub`），由 `features.notes` / `features.events` 决定显示「模块未启用」还是「模块待接线」。大窗顶栏是 3 个平级模块卡：`HD2 战术终端` / `赛事倒计时` / `备忘录`；HD2 的四个页面收进 `.subnav`（`01 战况 / 02 银河图 / 03 情报 / 04 时钟`），切到赛事/备忘录时子导航隐藏。

`hide_from_taskbar()` 设置 `WS_EX_TOOLWINDOW`，因此**不进任务栏也不进 Alt+Tab**；拖拽靠 `pywebview-drag-region` + `Bridge.start_drag()`（`SendMessage WM_NCLBUTTONDOWN/HTCAPTION`）。

### 3.4 前后端通信

- Python → JS：`window.evaluate_js("window.HD2 && window.HD2.receive({...})")`，payload 类型 `state` / `alerts`。
- JS → Python：`window.pywebview.api.<method>()`。
- Bridge 方法清单：`bootstrap, get_state, list_modules, scheduler_status, expand, collapse, hide_to_tray, start_drag, quit, refresh, set_setting, set_zorder, set_topmost, set_autostart, autostart_status, create_desktop_shortcut, acknowledge, open_url, minimize`。
- 启动时 JS 用 12 次 × 250ms 重试 `bootstrap`，失败提示“数据链桥接失败”。

---

## 4. 数据层（hd2/api.py）

### 4.1 三路数据源

1. **社区 API**（主）：`https://api.helldivers2.dev/api/v1` — `/assignments`、`/planets`、`/war`、`/dispatches`
2. **ArrowHead 官方**：`https://api.live.prod.thehelldiversgame.com/api` — `WarSeason/current/WarID`、`WarSeason/{id}/Status|WarInfo`、`Stats/war/{id}/summary`、`NewsFeed/{id}`、`v2/Assignment/War/{id}`
3. **Companion 中继**：`https://helldiverscompanion.com/api/hell-divers-2-api/get-api-data-live`

### 4.2 必读：请求头

社区 API 缺少以下两个头会返回 **HTTP 400 `The X-Super-Client and X-Super-Contact headers are required`**：

```python
"X-Super-Client": "CommanderTerminal",
"X-Super-Contact": "local-desktop-app",
```

`http_json()` 已统一注入，另带 `Accept-Language: zh-Hans,...` 以获得中文叙事。

### 4.3 抓取与合并流程（`LiveDataService.fetch()`）

1. 社区与官方在两线程中并行；社区失败后进入**指数退避** `min(900, 60 * 2**min(4, failures))` 秒。
2. 两者都成功 → `_merge_dual()`：
   - 行星 / 事件 / 在线人数取社区（`planet.statistics.playerCount`）
   - 重要指令标题与简报、`global_events`、`DSS`、新闻取官方（本地化中文）
   - `source = {name: "COMMUNITY API", status: "LIVE", secondary: "ARROWHEAD DIRECT"}`
3. 仅有官方 → 直接用官方快照（UI 显示 `ARROWHEAD DIRECT`）。
4. 两者都失败 → Companion 中继。
5. 仍失败 → `load_cached()`：先读 `cache/snapshot.json`（显示 `... // CACHE`），再读内置 `data/fallback_snapshot.json`（`ARCHIVE SNAPSHOT`），并标记 `status = "OFFLINE"`。

> 官方 `NewsFeed` 常滞后，`_fetch_official()` 会额外拉 Companion 的 `news` 做增量合并；Companion 不可用只记 info 日志，不影响主流程。

### 4.4 数据契约（归一化快照）

```
{ ok, fetched_at, cached, source{name,status,endpoint,secondary,latency_ms,last_success,error,war_id},
  war{id, players, ...}, major_order{id,title,briefing,objectives[],reward{type,amount},expires_at,remaining_seconds,remaining,progress},
  events[{id,planet_index,planet_name,planet_name_zh,faction{},is_defense,progress,players,remaining,severity}],
  planets[{index,name,name_zh,sector,owner{key,zh,en},biome,environmentals[],players,control,health,max_health,
           regen,has_dss,supply_lines[],mo_target}],
  news[{id,title,message,published_at}], global_events[], dss{planet_index,...}, stats{...} }
```

### 4.5 时间口径（踩过的坑）

- **官方 `WarInfo.startDate` 会整体偏移约 22 天**，不能直接当 epoch 用。事件起始时间须按
  `start = now - (war_clock_seconds - event.startTime)` 反推（`_parse_event_dt` / `_news_time`）。
- 官方事件用 `expireTime`（war-time 秒）；社区事件用 `endTime`。

---

## 5. 告警层（hd2/alerts.py）

`AlertEngine.evaluate(snapshot)`，状态持久化在 `state/alerts.json`。

| 规则 | 严重度 | 触发条件 |
|---|---|---|
| `MAJOR_ORDER` | critical | 重要指令 id 变化 |
| `MO_EXPIRING` | high | 剩余 ≤ 6 小时（每次 MO 只报一次） |
| `PLANETARY_EVENT` | critical/high | 出现新事件（按 event id 去重） |
| `GALACTIC_EVENT` | critical | 官方 `globalEvents` 中新 `flag == 1` 的条目 |
| `PLANET_CHANGE` | critical/high | 归属变化；忽略在线 <200 且非 MO 目标、非事件星的行星；合并成一条“失守/解放” |
| `DSS` | medium | 民主空间站换轨道 |

关键行为：
- **首次运行只建立基线，不弹任何告警**（日志 `Alert baseline established`）。
- 新闻不逐条弹窗（早期版本会一次弹 5 条 DISPATCH 噪音，已移除），只记录 `news_ids`。
- 历史最多 `MAX_HISTORY = 80` 条，支持 `acknowledge(id)`。
- 有新告警时：任务栏 `flash_window(WINDOW_TITLE, 6)` + 推送 `alerts`；若 `alert_focus` 为真还会 `window.restore()`。**全程不调用任何声音 API。**

---

## 6. 设置与窗口行为

### 6.1 设置项（安装目录 `userdata\settings.json`；旧版在 `%LOCALAPPDATA%\HelldiversTactical\settings.json`）

```json
{ "alerts_enabled": true, "alert_focus": false, "poll_seconds": 60,
  "reduced_motion": false, "show_source_detail": true, "autostart": true,
  "last_autostart_check": 0, "window_zorder": "top", "always_on_top": true,
  "window_opacity": 100, "widget_rect": null,
  "features": { "notes": false, "events": false } }
```

- `window_zorder`：`"bottom"` / `"normal"` / `"top"`，默认 `"top"`，widget 与 expanded 都遵循；`hd2/config.py::normalize_zorder(value, legacy)` 负责校验与迁移，非法值按旧字段回落再退回 `"top"`。
- `always_on_top`：`v1.1` 之前的旧字段，现在只作镜像保留（`window_zorder == "top"` 时为 `true`），旧 JSON 只有它时按 `true → top`、`false → normal` 迁移。
- `widget_rect`：挂件上次停稳的位置，`[宽, 高, x, y]`；`null` 表示从未记录（首次启动走右下角默认位）。`hd2/config.py::normalize_widget_rect()` 在每次 `load_settings()` 时校验，非法值直接丢弃。
- `features`：功能开关（`notes` / `events`），M0 地基预留，业务未开工时恒为 `false`。
- `window_opacity`：35–100（clamp，非法值回退 100）。
- 旧版本 JSON 由 `load_settings()` 自动补默认值，无需迁移脚本。
- 写入用 `atomic_write_json`（临时文件 + `os.replace`）。

### 6.2 透明度实现

`hd2/winflash.py::set_window_opacity(title, percent)`：

```python
WS_EX_LAYERED = 0x00080000
SetLayeredWindowAttributes(hwnd, 0, round(percent / 100 * 255), LWA_ALPHA)
```

即**整窗 alpha**：窗口半透明时文字与背景一起变淡（桌面挂件常见观感）。
若要“只让背景透明、文字保持不透明”，需改造为 `DwmEnableBlurBehindWindow` 或让 CSS 背景带 alpha，这属于后续可做项。
窗口层级统一走 `winflash.set_window_zorder(title, zorder)`（内部 `SetWindowPos` + `SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE`，见下方“窗口层级三态”记录）；`set_window_topmost()` 退化成 `zorder in ("top",)` 的布尔包装。

> **修复记录（“取消置顶无效”根因）**：`winflash.py` 早先直接调 `ctypes.windll.user32.SetWindowPos(...)` 但**没有声明 `argtypes`/`restype`**，ctypes 按默认 `c_int` 传参，`SetWindowPos` 返回 0、窗口扩展样式一字不变；旧代码只捕获 Python 异常（`LOG.debug`），因此失败是**静默**的。实测（对运行中的窗口，未声明 argtypes）：`SetWindowPos(hwnd, HWND_TOPMOST)` 与 `(hwnd, HWND_NOTOPMOST)` 都返回 0 且 `exstyle` 保持 `0x90080`；补上 argtypes 后同样两次调用都返回 1，`exstyle` 在 `0x90080` / `0x90088`（含 `WS_EX_TOPMOST=0x8`）之间正确切换。窗口由 pywebview 以 `on_top=True` 创建（`Form.TopMost=True`），原生调用失效后没有任何手段能关掉置顶，所以开关形同虚设。
>
> 现在的实现：
> - 所有原生调用走**模块私有实例** `_USER32/_SHELL32/_DWMAPI/_KERNEL32 = ctypes.WinDLL(..., use_last_error=True)`；`_declare_types()` 只在这些私有实例上声明 argtypes/restype，进程共享的 `ctypes.windll.user32` 保持未声明（原因见下方“拖动失效”记录）。`set_window_pos(hwnd, insert_after, flags)` 是所有 z 序操作的唯一入口，失败会 `LOG.warning`。
> - `set_window_geometry()` 只做几何（`SWP_NOZORDER`），不再顺带改置顶；置顶状态只由 `apply_visual_settings()` 里的 `set_window_topmost()` 负责，改尺寸/改透明度都不会把窗口重新钉到最上层。
> - `set_window_opacity()` 的 `SetWindowPos` 刷新也带 `SWP_NOZORDER`，拖动透明度滑块不会改变 z 序。
> - `find_window_handle()`：`FindWindowW` 失败时用 `EnumWindows` 精确匹配标题位，避免标题尚未设置时拿不到 hwnd。
> - `show_window()` 用 `SW_SHOWNOACTIVATE` 显示托盘里的窗口，不会抢焦点、也不会把窗口重新插到最上层；`hide_window()`/`toggle_window_visibility()` 同理走统一入口。

> **修复记录（“拖动失效”回归）**：第一次修置顶时把 `SetWindowPos.argtypes` 声明在了进程共享的 `ctypes.windll.user32` 上。pywebview 的 winforms 后端移动窗口用的是 `windll.user32.SetWindowPos(self.Handle.ToInt32(), None, x_phys, y_phys, None, None, SWP_NOSIZE|SWP_NOZORDER|SWP_SHOWWINDOW)`——`cx/cy` 传 `None`（靠 `SWP_NOSIZE` 忽略）。argtypes 生效后 ctypes 校验参数直接抛 `ArgumentError: argument 5: TypeError: wrong type`，异常被 pywebview 的 JS 桥吞掉，于是每次 `mousemove` 都变成静默 no-op：grip 能按下、回调也照发，但窗口一动不动。
>
> 修法：`hd2/winflash.py` 不再碰共享 `windll`，改用私有 `WinDLL` 实例声明原型（`_declare_types()`）。pywebview 那条带 `None` 的调用恢复成未声明状态，可以正常通过；`SingleInstance`（命名互斥量 `Local\HD2TacticalCommand-v1-8D4B21`）在重写时被误删，已按原实现补回，并改用私有 `_KERNEL32.CreateMutexW`（`use_last_error=True` + `ctypes.get_last_error()`，仍按 `ERROR_ALREADY_EXISTS=183` 判断）。
>
> 实测（安装版）：`_jsApiCallback('pywebviewMoveWindow',[+37,+23])` 让窗口 `(1512,768) → (1549,791)`；真实鼠标按住 grip 拖动 `(600,400) → (666,433)`；同期置顶开关来回切换 `exstyle 0x90080 ↔ 0x90088` 正常。
>
> 排查陷阱：验证拖动**必须**先确认命中点属于本窗口（`WindowFromPoint` 的顶层祖先），因为小窗被别的全屏窗口（本例是 Steam 全屏窗口）盖住时，真实鼠标事件根本到不了 WebView2，看起来就像“拖动坏了”。合成事件（CDP `Input.dispatchMouseEvent`）不受遮挡影响，适合单独验证 JS→Python 移动链路；grip 的命中框是 `#widget-grip` 的 16×26 区域（左上约 +10,+12），点偏了会落到 `#settings-scrim` 上。

> **修复记录（大窗按 MINI 收回跑到右下角）**：`app.py::set_mode()` 的 `widget` 分支原先硬编码 `x = right - WIDGET_W - 16; y = bottom - WIDGET_H - 16`，只记得“默认右下角”，不记得用户把小窗拖到过哪里，所以“拖走 → 放大 → MINI”必然跳回右下角。
>
> 现在：
> - `AppController.__init__` 新增 `self._widget_geometry: tuple[int, int, int, int] | None`，记录小窗最后一次的 `(width, height, left, top)`。
> - `_remember_widget_geometry()` 只在 `widget → expanded` 边沿调用（`set_mode()` 里先取 `previous = self.mode` 再赋值），用新增的 `winflash.get_window_rect(title)`（`GetWindowRect`，argtypes 走私有 `_USER32`）读当前矩形；宽高小于 `WIDGET_MIN_W/WIDGET_MIN_H`（现为 340×140，与 `min_size` 一致）时丢弃，避免把异常尺寸记下来。
> - `_widget_target(...)` 在有存档时把宽高 clamp 到 `[380, work_w]` / `[240, work_h]`、坐标 clamp 进工作区（防止改过分辨率/拔掉副屏后窗口跑到屏幕外），没有存档才回退到右下角 16px 内边距。
> - 首次启动、托盘隐藏/显示都不经过这条路径，行为不变。
>
> 实测（安装版）：小窗拖到 `(700,350,420,270)` → `⛶` 展开 `(240,66,1440,900)` → `MINI` 回到 `(700,350,420,270)` 完全一致；另测放置 `(1700,900)`（超出 1920×1032 工作区）→ 展开/收回后 clamp 到 `(1520,772)`。

> **改造记录（桌面挂件 v2：大时钟 + 左侧标签栏）**：需求是“小窗偏大、留白多、要像桌面挂件”，于是把 400×260 收到 **380×160**（最小 340×140），并把小窗内容重构为“左侧竖排标签栏 + 右侧整块内容面板”：
>
> - 结构（`web/index.html`）：`.widget-main` > `.widget-rail`（两个 `.widget-tab`：`data-wtab="clock"` 时钟、`data-wtab="mo"` MO）+ 两个 `.widget-pane`（`#wpane-clock` 默认 `.is-active`、`#wpane-mo`）。原 `#w-events` 已从 DOM 移除（`renderWidget()` 里对 `$('#w-events')` 做了存在性判断）。
> - 时钟面板：`#widget-nixie` 撑满面板，底部一行 `.widget-clock-foot`（左 `#w-date`+`#w-week`，右 `#w-players`）。辉光管像素尺寸用容器查询单位自适应：`.widget-main { container-type: inline-size }` + `.widget-nixie .tube { --px: clamp(5.2px, 1.9cqw, 11px) }`（不支持 cqw 时回落到固定 6.5px，不会溢出）。
> - MO 面板：`.widget-mo-head`（MAJOR ORDER // 重要指令 + `#w-mo-progress`）→ `#w-mo-title`（15px、两行截断）→ 进度条 → `.widget-mo-sub`（`#w-mo-objective` + 橙色 `#w-mo-time` 倒计时）。
> - 切页由 `app.js::setWidgetTab(name, persist)` 负责（只认 `clock`/`mo`）；`bindEvents()` 给每个 `.widget-tab` 绑定 click 并 `stopPropagation()`，所以点标签**不会**触发“点小窗任意处展开”。用户选择写 `localStorage['hd2.widgetTab']`，`finishBoot()` 启动时恢复。
> - 实测（源码版 CDP）：380×160 下六个数字占满 311/342px；点 `#wtab-mo` 窗口矩形不变（`(1524,856,1904,1016)`）；`Page.reload` 后仍停在 MO（localStorage 生效）；340×140 与 520×320 下 `scrollWidth/scrollHeight` 均等于 `clientWidth/clientHeight`，无滚动溢出。
> - 坑：`getComputedStyle(el).getPropertyValue('--px')` 返回的是 `clamp(...)` 字面量而不是解析后的像素值，判断缩放要看截图或量 `.tube` 的 rect。

> **改造记录（阵营配色 + 品牌 logo）**：
>
> - 配色：人类阵营由品牌黄 `#ffe81a` 改为超级地球蓝 **`#4cc2ff`**，原来和终结族的暗黄 `#d7a52e` 在深色银河图上分不清。改动点只有三处色值定义：`web/js/map.js:4`（`PALETTE.humans`）、`web/js/app.js:9`（`COLORS.humans`）、`web/css/style.css:22`（`--humans`，图例 `.lg.humans` 用）。MO 高亮、网格经纬线、进度百分比仍是品牌黄——那是强调色不是阵营色，故意不动。
> - logo：官方素材取自 Steam CDN `steam/apps/553850/logo.png`（640×360 RGBA），裁出中间翅膀骷髅徽记后按 alpha/亮度二值化 → 最大连通域 → 沿对称轴镜像 → 形态学开闭 → Moore 边界追踪 → Chaikin×2 → RDP（eps=2.2），得到 29 点轮廓，写成 `viewBox="0 0 100 100"`、`fill="currentColor"`、`fill-rule="evenodd"` 的单条 path（两只眼睛是 arc 子路径，鼻子是三角子路径）。同一段 path 内联进 `web/index.html` 三处：`.widget-mark`（小窗 16–19px）、`.brand-mark`（大窗 35px）、`.boot-emblem`（启动页 76px / 小窗 30px），颜色由 `color: var(--yellow)` 控制。
> - 图标：`assets/icon.png`（1024×1024 深色圆角徽章 + 黄边 + 居中骷髅）供托盘（`app.py` 的 `TrayController`）与窗口图标；`assets/icon.ico`（16/20/24/32/40/48/64/96/128/256）供 exe（`.spec`）与快捷方式（`install.ps1`）；`web/favicon.png`（256）供页面。三者与内联 SVG 同源同几何。
> - 坑：大窗截图里 logo 看起来偏暗偏橄榄（取色 `#ffe81a` 处渲染成约 `(176,162,30)`），一度怀疑透明度/滤镜。实际是 `style.css:55` 的 `.scanlines` 与 `:60` 的 `.vignette` 覆盖层压在内容之上（`body.mode-widget` 时 `display:none`，所以小窗里是满色）。验证方法：用 CDP 在页面里临时插一个 `background:#ffe81a` 的方块再截图取色，得到 `(255,232,26)`，说明渲染与截图都没问题。
> - 前端版本号升到 `?v=6`。
> **改造记录（窗口层级三态：置底 / 通常 / 置顶）**：需求是“光有置顶开关不够，要能把挂件钉在桌面底层”。
>
> - 数据层：`settings.json` 新增 `window_zorder`（`bottom`/`normal`/`top`），`always_on_top` 降级为镜像；`hd2/config.py` 新增 `ZORDER_VALUES` 与 `normalize_zorder(value, legacy)`，`load_settings()` 用旧字段迁移并回写镜像。`Bridge.set_setting` 的 `always_on_top` 键仍接受（映射成 `top`/`normal`），并新增 `Bridge.set_zorder(value)`；旧前端只发 `always_on_top` 也不会坏。
> - 原生层（`hd2/winflash.py`）：新增 `HWND_TOP=0`/`HWND_BOTTOM=1`/`HWND_TOPMOST=-1`/`HWND_NOTOPMOST=-2`、`set_window_zorder(title, zorder)`、`get_window_zorder(title)`、`_window_class()`/`_is_pinned_to_desktop()`（沿 `GW_HWNDNEXT` 找第一个可见窗口，判断是不是 `Progman`/`WorkerW` 桌面），以及 `ZOrderKeeper(title, interval=0.5)`（后台线程，只在 `bottom` + 可见 + 非前台 + 不贴桌面时重发 `HWND_BOTTOM`）。`apply_visual_settings()` 调 `set_window_zorder()` 后把 keeper 的 `set_position(zorder)` 同步过去，`stop()` 里先停 keeper。
> - **坑 1**：`SetWindowPos(hwnd, HWND_BOTTOM, ...)` 会把 `WS_EX_TOPMOST` 一并清掉，所以“置底 → 置顶”必须先置底再回 `HWND_TOPMOST`，`set_window_zorder()` 里对两种方向都先 `HWND_NOTOPMOST` 再落位。
> - **坑 2**：“置底 → 通常”不能只发 `HWND_TOP`：实测该窗口 `SetWindowPos(hwnd, HWND_TOP, ...) = 1` 但 `EnumWindows` 下标纹丝不动（`BringWindowToTop` 也一样），因为窗口正贴着桌面层。改成经典写法——先 `HWND_TOPMOST` 再 `HWND_NOTOPMOST`（仅当 `_is_pinned_to_desktop()` 为真时）——“通常”才真正脱离桌面层：下标 280 → 37。
> - **坑 3**：置底状态下外部（含用户点别的窗口）任何抬升都会被 keeper 在 0.5s 内拉回底层，这是设计行为；调试时若手动 `SetWindowPos` 看到“返回 1 却没效果”，先确认当前是不是 `bottom`。
> - **坑 4（排查陷阱）**：调试期端口 9223 曾被**上一轮实例遗留的 `msedgewebview2.exe`** 占着，CDP 连到的是已失去 Python 桥的旧页面，点按钮毫无反应，被误判成“三态不生效”。重启前必须 `Stop-Process python3.11,msedgewebview2,CommanderTerminal,HelldiversTactical`，并用 `netstat -ano | findstr :9223` 核对监听 pid 是不是当前 python 进程。
> - 前端：`web/index.html` 里原“窗口置顶”开关行换成 `#setting-zorder`（`role="radiogroup"`，三个 `button.seg`，`data-zorder` 分别是 `bottom`/`normal`/`top`，文案 `置底`/`通常`/`置顶`）；`app.js` 新增 `ZORDER_LABELS`、`applyZorder()`、`setZorder()`（乐观更新 + 失败回滚 toast）；`style.css` 新增 `.segmented/.seg` 样式（小窗字号 7px）。
> - 实测（源码版 CDP + `EnumWindows` 下标 + exstyle）：启动 `bottom` 下标 262；点“通常” 37，+2s 稳定在 40；点“置底” 280；点“置顶” 9 且 `exstyle=0x90088`；回“通常” 31。keeper：置底时外部强设 `HWND_TOPMOST`，0.15s 后升到 9，1.65s 被拉回 280；通常/置顶时同样抬升不再被压。安装版（md5 `8bdaee6a6b9e2692786cfe0435dd1076`）复测三态与重启恢复（`bottom` 落盘 → 重启后 `aria=bottom`、原生仍在底层）均通过。
> - 前端版本号升到 `?v=7`。
> **修复记录（置底模式下点击挂件会浮到其他窗口上方）**：用户反馈“点击置底后确实沉底了，但点一下它、或者拖动别的窗口再点它，它就跑到所有窗口上面”。
>
> - 根因：点击会**激活**窗口，shell 随即把激活窗口抬到普通层顶部；而 `ZOrderKeeper.tick()` 里有一行 `if GetForegroundWindow() == hwnd: return`（“别和用户交互抢”），于是置底模式在窗口成为前台后就再也不压回，挂件停在最上层。
> - 试错（已否决）：先试了给置底窗口加 `WS_EX_NOACTIVATE`（0x08000000），想让它点了也不激活。用两个 tkinter 窗口做对照实验（一个当“别的窗口”、一个当“挂件”，都 `-topmost True` 才能盖过本机的 Excel，用 `SetCursorPos`+`mouse_event` 真点击，`EnumWindows` 下标判前后）：**运行期用 `SetWindowLongW(-20)` 加的 NOACTIVATE 拦不住激活**——MSDN 的语义是 “created with this style”。该标志连点击可交互性都正常（clicks 计数照增），但没有阻止激活与抬升，所以整段 `_apply_noactivate()` 已删除，不留在代码里误导后来人。
> - 实际修法：`ZOrderKeeper.tick()` **去掉前台豁免**，只要 `position == "bottom"`、窗口可见、且下面还有应用窗口，就重发 `HWND_BOTTOM`；`AppController` 里把 keeper 间隔从 0.5s 收紧到 **0.2s**（`ZOrderKeeper(WINDOW_TITLE, interval=0.2)`）。实测前台窗口照样能被压回底层（`SetWindowPos(HWND_BOTTOM)` 对激活窗口有效，激活状态不变、只是 z 序下沉），所以点击后最多 0.2s 就回到最底层。
> - 配套：托盘菜单新增「窗口层级」子菜单（`pystray` 三项 `radio=True`，`checked` 读 `controller.settings["window_zorder"]`，动作为 `_dispatch("zorder:bottom|normal|top")`；`TrayController._zone()` 做取值兜底），`window.HD2.trayAction` 增加 `zorder:` 分支转发给 `setZorder()`。这样置底被别的窗口全遮住时，仍能从托盘切换层级。前端版本号 `?v=8`。
> - 实测（安装版 md5 `160c280519d4d3937f33e86793f7a39d`）：置底状态下先强制 `HWND_TOPMOST` 让它浮到 idx=9（exstyle `0x90088`），真实鼠标点击挂件标题区 → `GetForegroundWindow()==hwnd`（确实被激活），**+0.1s 时已经回到 idx=257、exstyle `0x90080`**，之后 1.2s 内保持在前台但始终在底层；三态往返（26 / 9 / 261）与 2s 后稳定性均复测通过。

**改造记录（安装位置迁到 D 盘 + 便携数据目录）**：用户要求安装版不得在 C 盘留任何东西。
> - 代码：`hd2/config.py` 新增 `_portable_dir()`——`sys.frozen` 且 exe 同级存在 `userdata/` 时直接把它当数据目录；`app_data_dir()` 优先级改为 `HD2_DATA_DIR` → 便携 `userdata/` → `%LOCALAPPDATA%\HelldiversTactical` → `~/.helldiverstactical` → `<资源目录>/userdata` → `%TEMP%`。开发态（非 frozen）行为不变。
> - 安装脚本：`install.ps1` 默认 `$InstallDir = 'D:\工具\HelldiversTactical'`（无 D 盘才用 `%LOCALAPPDATA%\Programs\...`）；安装后在安装目录建 `userdata/`，用 `robocopy /E /MOVE` 把旧 `%LOCALAPPDATA%\HelldiversTactical` 搬过来、清空后删旧目录，再 `Remove-Tree` 掉旧的 C 盘安装目录。`Stop-AppProcess` 只杀 `Path -like '*HelldiversTactical*'` 的 `msedgewebview2`，不误伤其它 WebView2 应用。
> - 卸载脚本同理：`-PurgeData` 清 `<安装目录>\userdata` 与旧 C 盘数据目录；开始菜单项/启动项一并删除。
> - 迁移实测：`安装到: D:\工具\HelldiversTactical` → `已把 %LOCALAPPDATA% 里的旧设置/缓存迁移到 userdata` → `已移除旧的 C 盘安装目录`。迁移后 `D:\工具\HelldiversTactical\userdata\` 里 `settings.json`（`window_zorder=bottom` 原样保留）、`hd2.db`、`cache/`、`state/`、`logs/`、`webview/` 齐全；日志首行 `SQLite ready: D:\工具\HelldiversTactical\userdata\hd2.db`；`%LOCALAPPDATA%\Programs\HelldiversTactical` 与 `%LOCALAPPDATA%\HelldiversTactical` 均已不存在；两个快捷方式的 Target 都指向 `D:\工具\HelldiversTactical\HelldiversTactical.exe`。
> - C 盘残留清理：`%LOCALAPPDATA%\CrashDumps\HelldiversTactical.exe.*.dmp`（3 个，早期崩溃对话框留下的）与 `%TEMP%\dsh-*\HelldiversTactical` 已删；`HKCU\Software` 下无本应用注册表键。`%APPDATA%\Arrowhead\Helldivers*` 属于游戏本体，未动。开始菜单与启动项两个 `.lnk` 仍在 C 盘（Windows 固定位置），但只指向 D 盘 exe。

**修复记录（告警横幅把整页推下屏幕 / GitHub 截图翻新）**：用户要求换掉 GitHub 上的旧截图，重拍时发现 `docs/screenshot-alert.png` 只能拍出一张纯红色空白图（旧图其实同样坏，md5 `eef3e009b8b21ea93c8e7f1ba99c0f1a`）。
> - 根因：`showWidgetAlert()` 给 `<body>` 加类 `widget-alert`，而小窗底部那条红色通讯条的样式正好也叫 `.widget-alert`（`position: absolute; bottom: 0; transform: translateY(105%)`）——**这个规则命中了 body 自己**，整页被下移 105%（900 × 1.05 = 945px）。`#alert-layer` 虽然是 `position: fixed; top: 112px`，但 body 有了 transform 后成了它的包含块，于是横幅跟着跑到视口外（实测 rect `[1014, 1058, 408, 115]`，视口 1440×900），截图里只剩 body 的红色渐变底色。
> - 修法：body 状态类改名 `has-widget-alert`；通讯条样式收紧为 `.widget .widget-alert`（body 不是 `.widget` 后代，从此不会命中）。修后 `getComputedStyle(document.body).transform` 为 `none`，横幅回到 `top: 112px`。
> - 顺带修掉两处截图时暴露的顶栏问题：① 大窗 `UPLINK` 的 `#source-name` 文本过长（`COMMUNITY API // CACHE`）会溢出自己的 132px 栏位、压到 `LAST SYNC` 上——`.uplink > div { min-width: 0 }` 让 flex 子项可收缩、`#source-name` 渲染时去掉 `// CACHE` 后缀（缓存状态由圆点颜色与 `LAST SYNC` 表达）；② 小窗 header 的 `#w-source` 原来塞完整源名，54px 宽只能截出半截字，改成只显示 `LIVE` / `CACHED` / `OFFLINE` 状态词，并给它加 `text-overflow: ellipsis`。
> - 版本号：`?v=8` → `?v=9`（body 类名）→ `?v=10`（状态词）→ `?v=11`（uplink 宽度）。
> - 截图流水线：`HD2_DEVTOOLS=1` 启动安装版，用自写 stdlib CDP 客户端（WebSocket 手写 RFC6455，`Runtime.evaluate` + `Page.captureScreenshot`）驱动真实 UI：切 `#wtab-clock`/`#wtab-mo` 拍挂件，`#widget-expand` 后拍 COMMAND / MAP / CHRONO，`#settings-btn` 拍设置弹窗，注入 `window.HD2.receive({type:"alerts", ...})` 拍优先通讯，最后 `#collapse-btn` 收回并 `set_zorder("bottom")`。产物 7 张：`docs/screenshot-{widget,widget-mo,command,map,clock,alert,settings}.png`（380×160 ×2、1440×900 ×5）。
> - 仓库详情同步：README 全文重写为超级地球真理部口吻（`▚▚` 分节、部署通告表格、告警条例、公民问答），GitHub About 描述与 12 个 topics（`helldivers-2`、`desktop-widget`、`pywebview`、`super-earth` 等）用 API `PATCH /repos/...` 与 `PUT /repos/.../topics` 更新。

**修复记录（挂件每次启动都跳回右下角 → 记住上次位置）**：用户反馈关闭/关机后重开，挂件又跑到右下角。
> - 根因：位置只存在进程内的 `AppController._widget_geometry`，且仅在「大窗 → MINI」这一次边沿执行 `_remember_widget_geometry()`；拖动本身由 pywebview 的 JS（`pywebviewMoveWindow` → `winforms.move()`）完成，Python 侧完全不知道；启动时 `main()` 硬编码 `right - WIDGET_W - 16` / `bottom - WIDGET_H - 16`。
> - 存储：`hd2/config.py` 新增 `widget_rect` 设置项与 `normalize_widget_rect()`（4 元素、宽 200..10000、高 120..10000、坐标 ±20000，数字字符串/浮点都接受，非法一律退化为 `None`）；`load_settings()` 每次读取都归一化，脏数据会被丢弃而不是让窗口跑到屏幕外。
> - 采集：`app.py` 新增调度作业 `geometry`（`scheduler.add("geometry", interval=1.0, fn=self._track_geometry, first_delay=2.0)`）。做法是轮询 `get_window_rect()`，只有窗口**可见、处于 widget 模式、且矩形连续 1.5 秒不变**才落盘（`_persist_widget_geometry()` → `settings["widget_rect"]` + `save_settings`），并用 `_geometry_saved` 去重，避免每秒钟写盘。拖动结束、窗口停稳后约 2 秒内即完成保存。
> - 保底：`quit()` / `hide_to_tray()` / `on_closed()` 开头都调 `_save_widget_geometry_on_exit()`，正常退出、收进托盘、点关闭都会立刻写一次；即使进程被强杀（关机、任务管理器），此前停稳的位置也已经落盘。
> - 启动：`main()` 先问 `controller.initial_widget_target()`，有存档就把它（经 `_widget_target()` 按工作区 clamp）直接交给 `webview.create_window(width=..., height=..., x=..., y=...)`，所以**第一帧就在原位**，不会先闪到右下角再跳过去；没有存档（首次运行）才回落到右下角 16px 内边距。
> - 与 MINI 的关系：`set_mode("widget")` 现在优先用存档的尺寸与坐标，`_remember_widget_geometry()` 仍负责在「展开 → 收回」时刷新存档；两种入口共用同一份 `widget_rect`。
> - 验证（安装版，`D:\工具\HelldiversTactical`）：`SetWindowPos` 把挂件挪到 (600, 300) → 约 4 秒后 `userdata\settings.json` 出现 `"widget_rect": [380, 160, 600, 300]` → `taskkill` 强杀进程 → 重新启动 → `GetWindowRect` 读回 `(600, 300, 380, 160)`，与原位完全一致；随后挪回默认角落 (1524, 856) 并已保存。
> - 测试：新增 `tests/test_geometry.py`（9 例，覆盖归一化、越界、脏数据、默认值、保存/读取往返），全量 `python -m unittest discover -s tests -t .` → 31 tests OK。
> - 构建：dist 与安装目录 exe md5 均为 `42adba90e68f9e4017237da91636f6ac`。
### 6.2.1 改造记录（v2 外壳：模块架 + 六格导航 + 占位视图）

目标：把 1.0 的单游戏外观改成多游戏终端外壳，为备忘录/赛事预留席次，但不写任何业务代码。

- `web/index.html`：小窗品牌改 `TACTICAL COMMAND` / `MULTI-GAME TERMINAL // 战术终端`；启动页改 `TACTICAL COMMAND`；左栏 rail 由 2 个 tab 扩到 4 个（`clock`/`mo`/`notes`/`events`），新增 `#wpane-notes`、`#wpane-events` 两个占位 pane（`.widget-stub` → `[data-stub-title]`/`[data-stub-sub]`）；大窗 topbar 品牌同步中性化，导航 4 → 6（`05 NOTES 备忘` / `06 EVENTS 赛事`，`GALACTIC MAP`→`MAP`、`INTEL FEED`→`INTEL` 以放得下），新增 `#view-notes`、`#view-events` 两个 `.stub-view` 占位视图（`[data-module-state]` 初值 `OFFLINE`）。
- `web/css/style.css`：新增 `Shell v3` 段（`.widget-rail` 34px、`.widget-tab` 24px/5.5px、`.widget-stub`、`.stub-view .stub-panel` 虚线占位框）；`.tab` 基准 `min-width` 118→96、`.tab-label` 11px→10px；末尾补两条断点：≤1560px 隐藏 `.tab-index` 并把 `.tab` 收到 78px、`.top-status` gap 14px，≤1360px 隐藏 `.audio-state`。**原因**：6 个 tab 的 `auto` 轨道变宽后，`.top-status` 的内容（132+48+53+57+93+gap）比它的 1fr 轨道宽，flex-end 会把内容从左侧溢出到 tab 上方（实测 tabs 右边缘 1015.5，uplink 左边缘 974，重叠 41px）。
- `web/js/app.js`：`APP.features`；`bootData()` 吸收 `payload.features`；`finishBoot()` 调 `applyModules()`；`setWidgetTab` 白名单扩为 `['clock','mo','notes','events']`；新增 `applyModules()` 按 `features.notes/events` 切换 tab 的 `.is-offline`、占位标题/副标题与 `[data-module-state]` 的 `READY/OFFLINE`。
- 版本号 `?v=12`→`?v=13`（`style.css`/`app.js`）。
- 决策：**本轮不拆 app.js**（不建 notes.js/events.js 空壳）——没有业务代码可搬时拆分只增加风险，等 M1 备忘录落地再随代码拆。品牌只改界面文案，`WINDOW_TITLE`（`hd2/config.py:16`）与 `<title>` 保持 `HELLDIVERS 2 // TACTICAL COMMAND`，避免影响原生 `FindWindowW`。
- 验证（安装版，CDP）：小窗 380×160 rail 宽 34px、高 126px，4 个 tab 全在框内；`notes/events` tab 带 `is-offline`，点开 pane 切换正确且窗口尺寸不变；`.widget-main` `scrollWidth==clientWidth==378`、`scrollHeight==clientHeight==126` 无溢出；大窗 1440×900 导航 `scrollWidth==clientWidth==591`，最终 tabs 右 961.5 < status 左 975.5，无重叠；`[data-module-state]` 显示 `OFFLINE`；localStorage 记住 tab 生效。
- 截图：`docs/screenshot-command.png`（新导航）、`docs/screenshot-widget.png`（新品牌）、`docs/screenshot-widget-mo.png`、新增 `docs/screenshot-notes.png`、`docs/screenshot-events.png`、`docs/screenshot-widget-notes.png`。
- 构建：`python -m unittest discover -s tests -t .` 31 OK（本轮未改 Python）；`build.ps1` 末行 `Built: dist\HelldiversTactical`；部署 `cp -a dist/HelldiversTactical/. D:\工具\HelldiversTactical/`，exe md5 两边 `c3ff3bf97ec6d9d123155cf2cd41cd07`。

### 6.2.2 改造记录（外壳层级修正：HD2 降级为模块 + 蓝白定色，2026-12-01）

用户指令：HD2 战术终端是整个程序的一部分，与赛事倒计时、备忘录**平级**；父外壳使用蓝白配色。上一轮把 HD2 作为“游戏模块坞”的宿主，层级反了，本轮纠正。

- `web/index.html`：顶栏 6 个 `.tab` → 3 个 `.mod` 模块卡（`.modnav`：HD2 战术终端 / 赛事倒计时 / 备忘录，各带 `data-mod-state` 状态位）；删除上一轮的 `#module-dock`；新增 `#hd2-subnav` 子导航（`01 战况 / 02 银河图 / 03 情报 / 04 时钟`），仅 HD2 模块可见；`?v=14`→`?v=15`。
- `web/js/app.js`：新增 `MODULE_VIEWS` / `VIEW_MODULE` 映射；`showView()` 同步模块卡、子导航、面板，并在非 HD2 页面 `hidden` 子导航；`renderModuleNav()` 用 registry 的 hd2 项 + `features.events/notes` 得出 `ONLINE / READY / STANDBY`；删除 `renderModuleDock()` / `selectModule()` / `moduleTarget()` 与 dock 事件委托；热键改为 `1–4` HD2 子页、`5` 赛事、`6` 备忘录。
- `web/css/style.css`：外壳由黄黑改为蓝白——`--yellow` 系列变量名保留但指向蓝（`#4cc2ff / #2fa8e6 / #7fc9ef / #2b5a7a`），暖黑底换成海军蓝（`--bg #09101b`、`--panel #0d1826`、`--line #1d344d`）；一次性把 58 个暖色十六进制映射到蓝白（语义色红/橙/阵营色保留）；新增 `.modnav/.mod/.subnav/.subnav-tab`，删除 `.tab/.tabs/.module-dock/.module-chip`；顶栏 grid 最小宽 250/310，≤1320 220/250，≤1160 190/200，保证 1000px 最小窗宽不溢出。
- `data/games.json`：`hd2` 的 `accent` 由 `#ffe81a` 改为 `#4cc2ff`，模块强调色与外壳一致。
- 决策：模块层级用**顶栏模块卡 + 模块内子导航**表达，而不是把 6 个页面平铺成 6 个 tab——后者在视觉上让 HD2 的四个页面和赛事/备忘争同级，仍读不出“HD2 只是一个模块”。赛事/备忘的占位页仍列出将接入的游戏模块（`#events-sources` / `#notes-sources`），保留 roadmap 可见性。
- 验证：`node --check web/js/app.js`、`python -m unittest discover -s tests -t .`（31 OK）、`py_compile` 全过。视觉验证在 6.2.6 补齐（Store 版 Python 后来装上了 `pywebview/pillow/pystray`，headless Edge 在沙箱里仍不可用，但安装版/打包版 + CDP 9223 可用）。

### 6.2.3 改造记录（挂件层级同步，2026-12-01）

大窗改完后，用户截图反馈「赛季和备忘录还在 HD2 下挂着」——挂件左栏当时仍是 4 个平铺 tab（时间/MO/备忘/赛事），看起来备忘/赛事仍是 HD2 的子页。同一天把小窗也改成同一套层级：

- 挂件左栏 = 3 个模块：`HD2`（MO 字形，`data-wmod="hd2"`）、`备忘`（`notes`）、`赛事`（`events`）。
- HD2 之下新增嵌套子栏 `#wsub`（`.widget-subtabs`，两条 12px 高的 `战况 / 时钟`，`data-wsub="mo|clock"`），仅 HD2 激活时显示；其余模块直接显示自己的 pane。
- JS：`APP.widgetModule / APP.widgetPane` 取代 `APP.widgetTab`；`setWidgetModule()` / `setWidgetPane()` 取代 `setWidgetTab()`；恢复、持久化分别用 `hd2.widgetModule` / `hd2.widgetPane`；`applyModules()` 的离线态选择器改 `[data-wmod]`。
- CSS：`.widget-tab` 高度 24→22px 以容纳子栏；新增 `.widget-subtabs`（左缩进 + 竖线，示意嵌套）与 `.widget-subtab` 三条状态。
- 版本号 `?v=16`；`memory/tools/static_check.py` 增加挂件结构校验（3 个模块顺序、2 个子页、无 `data-wtab` 残留、`#wsub` 存在）。

### 6.2.4 改造记录（挂件改为三层：模块条 + 模块内子栏，2026-12-05）

用户两次截图反馈「框架没用生效」「备忘录和赛事都还在 dh2 面板下」，根因有两个：一是当时打开的是 `D:\工具\HelldiversTactical\HelldiversTactical.exe`（mtime 2026-12-01 18:40 的冻结包，前端在 `_internal/web/` 里）；二是挂件左栏仍是竖排 4 个平铺 tab，视觉上备忘/赛事确实像是 HD2 的子项。

- 最终结构（三层）：`.widget-head`（hazard 条 + 品牌 + 窗口按钮，29px）→ `.wmodbar`（16px，`.wmod` 三格：`HD2 战术终端` / `EVENTS 赛事` / `NOTES 备忘`，激活项蓝色下划线、离线项 `.is-offline`）→ `.widget-stage`（`flex-direction: row`）→ `.wsubrail`（40px 竖排 `.wsub-tab` 战况/时钟，仅 HD2 激活时显示，`#wsub[hidden]`）+ `.widget-pane`。这样「备忘/赛事」与「HD2」同处一条模块条，HD2 的 战况/时钟 缩进成模块内子栏，层级一眼可读。
- **踩坑（重要）**：新容器原名 `.widget-body`，与 v2 时代的 `.widget-body { flex:1; display:flex; flex-direction:column; padding:7px 11px 6px; }` 同名冲突，stage 被撑成纵向、子栏满宽 378px。改名 `.widget-stage` 解决。另：同 URL 的 CSS 会被 WebView2 缓存，只改文件不升 `?v=` 会看到旧布局（本次 17→18 才生效）。
- 版本标识：挂件 `.widget-sub` 与指挥台 `.brand-sub` 末尾加 `<i class="widget-build">v18</i>` / `<i class="brand-build">v18</i>`，用户可直接目视确认加载的是新前端；`memory/tools/static_check.py` 同时校验 build stamp 与 `?v=` 一致。
- 真机验证方法（可复用）：把仓库 `web/` 与 `data/games.json` 热替换进 `D:\工具\HelldiversTactical\_internal\`（先备份 `web.backup-<ts>`），`Stop-Process` 旧实例后用 `HD2_DEVTOOLS=1 ./HelldiversTactical.exe` 启动，CDP 9223 即可截图/量尺寸；只读预览用 `robocopy` 复制出 `D:\工具\HelldiversTactical-preview`（`cp -r` 会因文件占用失败）。
- 实测（380×160）：`.widget-head` 29、`.wmodbar` 16、`.widget-stage` 378×125 且 `flex-direction: row`、`.wsubrail` 40×110、活动 pane 338×110、`body` 无滚动溢出；展开 1440×900 后模块卡顺序 `hd2/events/notes`、HD2 激活、子导航可见；切到「备忘录」时子导航 `hidden`、`#notes-sources` 2 行（彩虹六号、守望先锋）；模块选择持久化到 `hd2.widgetModule` 生效。
- 版本号 `?v=17`（结构）→ `?v=18`（类名冲突修复 + build stamp）；`docs/*.png` 全部按蓝白新界面重拍（command / map / clock / events / notes / settings / widget / widget-mo / widget-notes）。

### 6.2.5 改造记录（产品改名「司令终端」+ 双配色作用域，2026-12-05）

用户两次纠正产品定位：

> （m00705）"你可能理解错了一个问题，我是说，这个软件不再是hd2的软件，hd2只是软件下的一个小程序…… 1，我现在需要一个速报挂件程序（和hd2无关） 2，旗下有hd2战术终端、备忘录、赛事倒计时等子程序 3，速报挂件主要程序的配色是蓝白 4，hd2子程序仍然使用老配色"

> （m00709）"母产品叫：司令终端 hd2的配色用12-1之前的 全部改名，包括GitHub"

**命名约定（已落盘）**

| 项 | 值 |
|---|---|
| 产品名 | `APP_NAME = "Commander Terminal"` / `APP_NAME_ZH = "司令终端"` |
| 标识 | `APP_ID = "CommanderTerminal"`；`LEGACY_APP_ID = "HelldiversTactical"`（仅用于迁移旧数据） |
| 窗口标题 | `WINDOW_TITLE = "司令终端 // COMMANDER TERMINAL"`（`FindWindowW` 依赖该常量） |
| 版本 | `VERSION = "3.0.0"`（`hd2/__init__.py` 同步） |
| 单实例 | `MUTEX_NAME = "Local\CommanderTerminal-v1-8D4B21"`（与旧版不再互斥，升级期可并存） |
| 数据目录 | `COMMANDER_DATA_DIR` → 便携 `userdata/` → `%LOCALAPPDATA%\CommanderTerminal` → …；首次启动从旧目录拷 `settings.json`、`state/`、`alerts.json` |
| exe / 安装目录 | `CommanderTerminal.exe`、`D:\工具\CommanderTerminal`、开始菜单与启动项 `司令终端.lnk` |

**代码改动**：`hd2/config.py`（常量 + `_migrate_legacy_data`）、`app.py`（标题三处 + 托盘图标名 + mutex）、`hd2/autostart.py`（`SHORTCUT_NAME`）、`hd2/api.py`（`X-Super-Client` / UA → CommanderTerminal）、`hd2/netcache.py`（UA）、`CommanderTerminal.spec`、`packaging/CommanderTerminal.exe.config`、`build.ps1`、`install.ps1` / `uninstall.ps1`（保留 `$legacySources` 以迁移 1.x 的 `%LOCALAPPDATA%\HelldiversTactical` 与旧便携目录）。

**双配色机制**：母壳变量在 `web/css/style.css` 的 `:root`；HD2 子程序通过 `[data-program="hd2"]` 整组覆写 `--bg/--panel/--line/--yellow*/--text*` 回到 12-01 前的值。打标位置在 `web/js/app.js`：`setWidgetModule()` 设 `.widget-stage[data-program]`，`showView()` 与 `applyMode()` 设 `.layout[data-program]`（后者容易漏，漏了展开后左栏会保持蓝白）。

`web/css/hd2-legacy.css` 是**生成物**：`memory/tools/hd2_theme.py` 取 `git show 7daec23^:web/css/style.css` 的旧值对比当前样式表，把「值变了且含颜色」的声明按旧值重新发出，选择器展开为 `[data-program="hd2"] SEL` 与 `SEL[data-program="hd2"]` 两种形式（123 条声明 / 424 行）。作用域抬高了 specificity，个别基础类会被压过（典型：`.btn` 压掉 `.btn-primary` 的黄底），这类修正放 `web/css/hd2-overrides.css`。

**前端版本**：`web/index.html` 的 `?v=` 与 `.widget-build` / `.brand-build` 同步到 `v36`（模块级整窗换肤后）；改 CSS/JS 必须同时升 `?v`，否则 WebView2 拿缓存（本轮踩过：结构改了但页面没变）。

**验证（安装版前端热替换，CDP 9223）**

- HD2 作用域内 `.clock-panel` 背景 `rgb(16,18,12)`、`#view-command` 背景 `rgb(7,8,5)`、正文 `rgb(233,230,209)`；顶栏仍 `rgb(222,233,244)`（蓝白母壳）。
- HD2 作用域内蓝元素扫描（color / backgroundColor / borderTopColor 满足 `b - r > 35 && b > 90`）返回 `{n: 0}`。
- `refresh-btn` 修复后 `bg=rgb(255,232,26) col=rgb(10,11,0)`；切到备忘/赛事时 `.layout[data-program]` 为空、`#hd2-subnav hidden=true`、工作区回到蓝白。
- 截图：`memory/shot-v23-command.png`、`memory/shot-v23-w-hd2.png`、`memory/shot-v23-w-events.png`、`memory/shot-v23-w-notes.png`、`memory/shot-v23-notes.png`、`memory/shot-v23-events.png`。

**打包验证（2026-12-05，已完成）**：本机 Store 版 Python 已具备 `pywebview/PyInstaller 6.22.3/pythonnet`，`build.ps1` 成功产出 `dist\CommanderTerminal\CommanderTerminal.exe`（onedir，约 60 MB），启动后 `TERMINAL CONTROL` 显示 `V2.0.0`、窗口标题 `司令终端 // COMMANDER TERMINAL`、数据目录解析到 `%LOCALAPPDATA%\CommanderTerminal`（1.x 数据自动迁移）。`docs/*.png` 已按该构建重拍。

**已知环境差异**：本次构建由代理沙箱启动，`%LOCALAPPDATA%` 与 `TEMP` 对该进程不可写（`_can_use` 探针返回 false），因此实际回退到 `_internal\userdata`，托盘图标也因 ACL 报 `WinError 5`；用户从资源管理器正常启动时走 `%LOCALAPPDATA%\CommanderTerminal`，托盘正常。排查时可用 `HD2_DEBUG_DATA=1` 打印候选目录。

**仍未完成**：GitHub 仓库改名 `HelldiversTactical` → `CommanderTerminal`（需 API token 或网页 Settings → Rename；改完 `git remote set-url origin git@github.com:I-SAY-Wuyun/CommanderTerminal.git`，旧地址会 301）。

### 6.3 UI 控件

| 位置 | 控件 |
|---|---|
| 小窗 header | `↻` 刷新 · `⚙` 设置 · `⛶` 放大 · `×` 隐藏到托盘 |
| 小窗模块条 | 横向三格 `HD2 战术终端`（默认）· `EVENTS 赛事` · `NOTES 备忘`，点击切模块；后两个未接线时带 `is-offline` 显示占位通报 |
| 小窗 HD2 子栏 | 模块条之下竖排 `战况`（MO 简报，默认）· `时钟`（辉光管）；仅在 HD2 模块显示 |
| 大窗模块卡 | `HD2 战术终端`（ONLINE）· `赛事倒计时`（ONLINE / 离线赛历）· `备忘录`（`STANDBY`，`features.notes` 打开后变 `READY`） |
| HD2 子导航 | `01 战况` · `02 银河图` · `03 情报` · `04 时钟`；切到赛事/备忘录时整条隐藏 |
| 大窗顶栏 | `MINI` 收回小窗 · `⚙` 设置 · `×` 隐藏 |
| 设置弹窗 | 窗口层级三段按钮（`置底` / `通常` / `置顶`，`role=radiogroup`）、背景透明度滑块（35%–100%，`input` 60ms 防抖） |

- 设置弹窗挂在 `<body>` 下（不在 `#app` 内），所以 widget 模式也能显示；`z-index` 980。
- 小窗内容区约 378px 宽；实测 v18：header 29 + 模块条 16 + stage 125 = 160，子栏 40×110、pane 338×110，`body` 无溢出。若将来加高模块条，注意 stage 只剩 110px（MO 四行文字刚好占满）。
- 点击小窗其他区域仍为“展开”，设置/放大/隐藏按钮都调用了 `event.stopPropagation()`。
- 快捷键：`1/2/3/4` 切换 HD2 的 战况/银河图/情报/时钟，`5` 赛事、`6` 备忘录；`Esc` 先关设置再关告警。

### 6.4 资源缓存

`index.html` 以 `?mode=widget&v=<unix时间戳>` 加载；CSS/JS 用 `?v=18` 版本号（挂件改版 4→5、阵营配色/logo 资产 5→6、窗口层级三态 6→7、置底点击回沉 7→8、告警横幅与顶栏截断修复 8→11、v2 外壳 11→13、模块坞 13→14、HD2 降级+蓝白配色 14→15、挂件层级同步 15→16、挂件三层与类名修复 16→18、品牌归属修正 18→25、浅色母壳与模块级整窗换肤 25→36、赛事卡片 36→44、赛事关注卡片 44→48；`clock.js` 未改仍为 `?v=3`）。
**改了前端务必同时升 `?v=` 版本号**，否则 WebView2 会命中旧缓存（本项目已踩过：页面结构不变但 JS 未更新）。

---

### 6.2.6 打包验证与截图重拍（2026-12-05）

- 本机 Store 版 Python 3.11 已具备 `pywebview`、`Pillow`、`pystray`、`PyInstaller 6.22.3`、`pythonnet`，`build.ps1` 在约 25 秒内完成 onedir 构建：`dist\CommanderTerminal\CommanderTerminal.exe` + `_internal` + `docs` + `README.md` + `CommanderTerminal.exe.config`。
- 启动校验：窗口标题 `司令终端 // COMMANDER TERMINAL`，`TERMINAL CONTROL` 显示 `V2.2.0`，`Bridge.bootstrap()` 的 `version` 为 `2.2.0`，数据目录 `%LOCALAPPDATA%\CommanderTerminal`，1.x 的 `settings.json`/`state/alerts.json` 自动迁移。
- 代理沙箱副作用（仅影响本会话验证，不影响真实用户）：`%LOCALAPPDATA%` 与 `TEMP` 对被沙箱启动的 exe 不可写，`_can_use()` 返回 false 后回退 `_internal\userdata`；`pystray` 报 `WinError 5`。用 `HD2_DEBUG_DATA=1` 可打印候选目录。
- 截图：用打包版 + `HD2_DEVTOOLS=1`（CDP 9223）重拍 `docs/screenshot-{command,map,clock,intel,events,notes,settings,alert,widget,widget-mo,widget-notes}.png`，其中 `intel` 为新增；告警图通过 `HD2.receive({type:'alerts',...})` 注入后截取。
- 校验：`static_check.py` 增加双主题/品牌/构建戳断言；`python -m unittest discover -s tests -t .` 31 OK；`node --check` 通过。
- 安装验证（2026-12-05）：`install.ps1 -NoStart` 把 `dist\CommanderTerminal` 复制到 `D:\工具\CommanderTerminal`，旧 `D:\工具\HelldiversTactical\userdata` 以复制方式迁入（保留旧安装用于回滚）；旧开始菜单/启动项 `Helldivers Tactical Command.lnk` 已删除，新建 `司令终端.lnk`。启动后 `Tray icon started`、窗口标题正确、数据落在 `D:\工具\CommanderTerminal\userdata`。
- 新建构建若提示“已在运行”但主进程并不存在：强杀会遗留继承了 mutex 的 `msedgewebview2.exe`，清理命令见 §3.2。
- 剩余：GitHub 仓库改名；把最新 `dist\CommanderTerminal` 覆盖进 `D:\工具\CommanderTerminal`（需先退出正在运行的 exe，否则 `WinError 5`）并重测托盘/自启。

### 6.2.7 品牌归属修正（2026-12-05 晚）

用户指出：母壳是蓝黑配色，却仍顶着绝地潜兵的骷髅徽记——「什么才是母程序、什么才是子程序」在视觉上没落地。据此调整：

- **母程序徽记**换成「六边形 + 五角星」（`hex/star`，蓝白），用于挂件抬头 `.widget-mark`、启动页 `.boot-emblem`、指挥台 `.brand-mark` 三处；应用图标 `assets/icon.ico` / `icon.png` 同步重绘（`memory/tools/make_icon.py`，Pillow 生成 16–256 多尺寸）。旧骷髅图标保留为 `assets/hd2-emblem.ico` / `.png`。
- **HD2 骷髅下沉为子程序标记**：挂件模块条 `#wmod-hd2` 内的 `.wmod-glyph`、指挥台模块卡 `.mod-glyph`、HD2 子导航 `.subnav-skull`；均用 `--hd2-amber: #ffe81a`，与母壳蓝白区分。
- **启动页文案去 HD2 化**：`AUTHENTICATING MINISTRY CREDENTIALS` → `VERIFYING SHELL SIGNATURE`，`DECRYPTING GALACTIC WAR TELEMETRY` → `LOADING MODULE REGISTRY`，页脚 `SUPER EARTH ARMED FORCES // CLEARANCE 7-ALPHA` → `COMMANDER TERMINAL // MULTI-GAME SHELL`。
- 版本链 `?v=23 → ?v=24 → ?v=25`（24 换徽记，25 调大 HD2 字形）；`static_check.py` 新增断言：父级两处 mark 必须是 `stroke-width="5"` 的六边形徽记、子导航必须含骷髅路径、`wmod-glyph` 必须存在。
- 应用图标重绘：`assets/icon.ico` / `icon.png` 换成六边形徽记，旧骷髅保留为 `assets/hd2-emblem.ico` / `.png`（`memory/tools/make_icon.py` 可重生成）。
- 截图：全部 11 张按 v25 重拍；`docs/screenshot-command.png` 与 `widget-mo.png` 用 `memory/tools/demo_state.js` 注入演示 MO（仅供展示，下一次轮询即还原真实战况）。
- 原则：**母壳只出现母程序徽记与蓝白；任何 HD2 徽记/黄黑只允许出现在 `[data-program="hd2"]` 作用域内**。新增第三方游戏模块时，同样只在自己的模块卡/子导航里带品牌标记。

### 6.2.8 模块级整窗换肤（2026-12-07）

用户反馈：「大模式下字显示不全，另外这不还是蓝黑么」→「颜色不够搭」→「外壳和 HD2 上下这样组合很丑」。前两轮只把母壳刷成浅蓝白，HD2 内容区仍是整块深色，结果是一个窗口里上下拼接两套配色。本轮改为**整窗随模块换肤**：

- 新文件 `web/css/shell-light.css`（Shell v6–v8）：`--sw-paper #eef5fc / --sw-card #ffffff / --sw-line #c9dcec / --sw-ink #0c2233 / --sw-ink-2 #2b4d66 / --sw-dim #6c8aa0 / --sw-blue #1f7fc4`，把顶栏、模块卡、ticker、设置弹窗、挂件抬头与赛事/备忘占位页统一为纸白蓝。
- `body.hd2-theme`：由 `web/js/app.js` 的 `applyModuleTheme(module)` 在 `showView` / `setWidgetModule` / `applyMode` 三处切换。类存在时顶栏、模块卡、ticker、挂件抬头与模块条整体转为 HD2 深色琥珀（`#0c0f08`/`#080a05`/`#2a2c1c`/`#ffe81a`），HD2 工作区全出血、不再留纸边；切到赛事/备忘即恢复纸白蓝。
- 修文字截断：`.mod { min-width: 152px }`、`.mod-name { overflow: visible; text-overflow: clip }`；≤1320px 收窄到 126px 并隐藏 `.mod-en`，≤1120px 到 104px。
- 修挂件占位页：赛事/备忘 pane 的 `.widget-stub` 垂直居中（`#wpane-events/#wpane-notes .widget-stub { display:flex; flex-direction:column; justify-content:center; height:100% }`），修掉一次「两个占位并排」的 `display:flex` 过度匹配。
- 修模式错位：`app.py` 的 `set_mode(mode, notify_js=True)` 之前收了 `notify_js` 却从不使用，从托盘/后端切换时窗口已缩放而 DOM 仍是旧模式。现在在 `hide_from_taskbar` 之后执行 `self.window.evaluate_js(f"window.HD2 && window.HD2.setMode({json.dumps(mode)})")`；`self.mode = mode` 也后移到几何变更之后，避免把展开尺寸写进挂件位置。
- 版本链 `?v=25 → ?v=44`；截图见 `docs/screenshot-*.png`（HD2 为整窗黄黑，赛事/备忘为整窗蓝白）。

### 6.2.9 赛事模块（2026-12-08，v2.1.0）

用户指令：「完成赛事模块的开发和部署」。赛事倒计时从占位页变成真实模块，覆盖彩虹六号和英雄联盟。

**数据源实测**：

- `https://esports-api.lolesports.com/persisted/gw/getSchedule?hl=zh-CN`（公共 key `0TvQnueqKa5mxJntVWt0w4LpLSSiF19a8wLoPLD`）在本机所有变体都返回 `{"message":"Forbidden"}`。
- `https://liquipedia.net/<wiki>/api.php` 需要 `Accept-Encoding: gzip` 与明确 UA；最初能取到 `Six Invitational/2027`（2027-02-01 → 02-14，São Paulo）与 `World Championship/2026`，随后被反爬限流：`HTTP 429`，页面提示 rate limit 可能永久化，并给出 `curl https://liquipedia.net/token/generate` 的人工解封入口。
- 因此 provider 只做 best-effort，**随包赛历 `data/events.json` 是保底**：即使完全离线，赛事页和挂件也立刻有内容。

**新增/修改**：

- `hd2/events.py`：`now_utc/iso/parse_day`、`Event(game,title,start,end,source,url,city,country,stage)`（`as_dict(at)` 输出 `status/starts_in/ends_in`）、`ProviderResult`、`discover_titles()`（Liquipedia `list=search` 按年份发现子页面）、`parse_infobox()`（`sdate/edate/date/city/country`）、`fetch_liquipedia()`、`parse_lolesports()`、`fetch_lolesports()`、`load_builtin()`。全部 HTTP 走 `hd2/netcache.py`（gzip、2s/主机限速、SQLite 缓存、429 退避）。
- `hd2/modules/events_mod.py`：`EventsModule` 启动即加载 `data/events.json`（`status=builtin`），`sync()` 用 provider 行按标题覆盖内置行；provider 失败/限流时保留内置赛历。限流时在第一个 429 后停止继续请求，避免把 8 个页面全部打一遍。
- `hd2/config.py`：`features` 默认 `{"notes": false, "events": true}`，新增 `features_version: 2` 一次性迁移旧 settings；`hd2/modules/registry.py` 注册 `"events"` 工厂。
- `data/games.json`：r6 / lol 的 `module` 改为 `events`、`enabled: true`，带 `source/wiki/pinned/discover/max_pages`；`data/events.json` 内置 Six Invitational 2027。
- `app.py`：新增 `events_payload()`、`refresh_events(force)`、`Bridge.events()/refresh_events()`；bootstrap 带 `events`；scheduler 注册 `events` 作业（`interval=1800`、`first_delay=25`，受 `features.events` 控制）。
- 前端：`#view-events` 从 stub 换成 `.ev-view`（`#ev-grid` 卡片、`#ev-refresh` 手动刷新、`#ev-updated` 同步状态、`#ev-source` 外链）；挂件 `#wpane-events` 换成 `.wev`（下一场赛事 + 倒计时）；`app.js` 新增 `renderEventBoard()/renderEventWidget()/tickEvents()/refreshEvents()`，`HD2.receive({type:"events"})` 走推送刷新；`body:not(.hd2-theme) .btn` 补浅色按钮样式。
- `web/css/shell-light.css`：`.ev-*` / `.wev-*` 纸白样式；赛事页最大宽度 1060px，两列卡片。
- 测试：新增 `tests/test_events.py` 11 项（infobox/lolesports 解析、内置赛历、merge 优先级、provider 失败回落）；`tests/test_m0.py` 的占位断言改为 r6/lol 已接线、ow2 仍为占位。全套 42 项通过，`static_check` 通过。
- 版本 `?v=37 → ?v=44`，功能版本 `2.1.0`。截图：`docs/screenshot-events.png`、`docs/screenshot-widget-events.png`。

**部署验证（2026-12-08）**：

- `powershell -File ./build.ps1` 通过（PyInstaller onedir，版本 2.1.0）；`dist\CommanderTerminal\_internal\data\events.json` 已随包。
- `install.ps1 -NoStart` 覆盖安装到 `D:\工具\CommanderTerminal`；安装版 `TERMINAL CONTROL` 显示 `V2.1.0`，赛事页渲染 2 张卡片（R6 内置 SI 2027 倒计时、LoL「赛历待公布」），右上角状态「离线赛历」。
- 手动刷新路测：按钮进入「↻ 同步中…」并禁用，约 6 秒后复位；Liquipedia 429 时自动回落内置赛历，不阻塞 UI。
- 提交 `ed4aebc`；`git push` 到 `origin/main`。

### 6.2.10 赛事关注卡片（2026-12-08，v2.2.0）

用户反馈：赛事页要「大卡片、一行两张」，并且卡片内可以选定队伍 / 赛事等不同要素做倒计时，选中后作为小标签挂在卡片下。

**布局**：`#ev-grid` 改为 `repeat(2, minmax(0, 1fr))`、`max-width: 1200px`、卡片 `min-height: 250px`；卡内结构变为「游戏头 → 主倒计时（NEXT EVENT / TEAM NEXT MATCH + 标题 + 42px 倒计时 + 日期城市）→ 关注标签行」。小挂件保持单条倒计时不变。

**关注模型**：

- `hd2/events.py::event_targets(board)` 把每个 game 的 `items` 展开成统一 target：`event:<id>` 与 `team:<name>`；队伍取该队最近一场（按 `starts_in` 升序），target 字段 `id/kind/label/sub/start_utc/end_utc/starts_in/city/country/teams`。
- `Event` 增加 `teams` 字段，`parse_lolesports()` 从 `match.teams[].name/code` 填充并写进 `as_dict`；Liquipedia 赛历暂无队伍字段，队伍 target 会随 lolesports 解封自动出现。
- 关注列表持久化在 `settings.json` 的 `events_watch: {"r6": [...], "lol": [...]}`；`AppController.toggle_event_watch(game, target_id)` 增删并 `save_settings()`，`Bridge.toggle_event_watch` 返回整份 `events_payload()`，前端直接替换。
- `events_payload()` 为每个 game 附 `targets` 与 `watch`（按 id 过滤）；主倒计时选择存 `localStorage["ev.primary"]`。

**前端**：`evCard` 重写；新增 `evShort()`（`54D 19H` 紧凑倒计时）、`evTag/evPickerTargets/renderEventPicker/evSetPrimary/evToggleWatch`；点击 `+ 关注队伍 / 赛事` 打开居中弹层（`.ev-scrim` + `.ev-pick-dialog`），按「赛事 / 队伍」分组，已关注标 `已关注`；标签点击设为主倒计时，`×` 取消关注；`tickEvents()` 通过 `data-ev-short` 同时刷新主倒计时与标签。

**验证**：

- `tests/test_events.py` 增加 3 项：event/team target 生成、队伍取最近一场、target 排序；`parse_lolesports` 断言 `teams == ("BLG", "TES")`；全套 45 项通过，`static_check` 通过。
- 源码版实测：点关注 → `tags=1`；`×` → `tags=0`；重开弹层再关注 → 标签恢复；点标签设主倒计时无异常；SQLite/settings 持久化生效（重启后仍保留）。
- 版本 `?v=44 → ?v=48`，功能版本 `2.2.0`；截图 `docs/screenshot-events.png`、`docs/screenshot-events-picker.png`。

**已知限制**：当前只有 1 条内置赛事（SI 2027），所以关注标签页只展示 1 个赛事 target；队伍分组要等 lolesports/Liquipedia 可达后才有数据，UI 会显示空态提示。

**已知限制**：LoL 2027 赛程尚未公布，且 lolesports 在本机被 Forbidden，因此该卡片显示「赛历待公布」；R6 依赖内置的 SI 2027 一条。等 Liquipedia 解封或换到可用的 key 后，刷新按钮会自动把在线行合并进来，无需改代码。

## 7. 打包与发布

### 7.1 构建

```powershell
cd "D:\文档\GitHub\HelldiversTactical"   # 仓库目录名待 GitHub 改名后再调整
python -m py_compile app.py hd2/config.py hd2/winflash.py hd2/api.py hd2/alerts.py
powershell -ExecutionPolicy Bypass -File build.ps1        # 加 -Console 出调试版
```

`build.ps1` 实际执行：

```
--onedir --noconsole --name CommanderTerminal --icon assets\icon.ico
--runtime-hook pyi_rth_hd2_pythonnet.py
--add-data "web;web" --add-data "data;data" --add-data "assets;assets"
--collect-all webview --collect-all clr_loader --collect-all pythonnet --collect-all pystray
```

随后把 `packaging/CommanderTerminal.exe.config` 复制成 `<name>.exe.config`，并复制 README 和 docs。

### 7.2 三个必须知道的打包坑

1. **onefile 不可靠** → 一直用 `--onedir`；onefile 曾报 `Could not create temporary directory`。
2. **pythonnet 在 D: 盘报错** `Failed to resolve Python.Runtime.Loader.Initialize from ...Python.Runtime.dll`
   → 根因是 .NET 把 D: 判为 remote location 而拒绝 `Assembly.LoadFile`；
   解决：`CommanderTerminal.exe.config` 内 `<loadFromRemoteSources enabled="true"/>`，
   再配合 `pyi_rth_hd2_pythonnet.py`（设置 `PYTHONNET_RUNTIME`、解除 MOTW、补 DLL 目录）。
   **exe 与 .exe.config 必须同目录同名前缀。**
3. **数据目录不可写** → `config.app_data_dir()` 依次尝试 `HD2_DATA_DIR` → 便携目录（frozen 且 exe 同级存在 `userdata/`）
   → `%LOCALAPPDATA%\CommanderTerminal` → `~/.commanderterminal` → `<资源目录>/userdata` → `%TEMP%`。
   安装脚本会在安装目录下创建 `userdata/`，于是数据天然落在安装盘而不是 C 盘。

### 7.3 安装/卸载

```powershell
powershell -ExecutionPolicy Bypass -File install.ps1              # 需先关闭已运行实例
powershell -ExecutionPolicy Bypass -File install.ps1 -Uninstall
```

- 安装目录默认 `D:\工具\CommanderTerminal`（无 D 盘时退到 `%LOCALAPPDATA%\Programs\CommanderTerminal`；传入 `-InstallDir` 可覆盖）。
- 安装时把 1.x 的旧位置 `%LOCALAPPDATA%\Programs\HelldiversTactical`、旧数据 `%LOCALAPPDATA%\HelldiversTactical` 与 `D:\工具\HelldiversTactical\userdata` 一并迁移/清除（`robocopy /MOVE`）。
- 创建开始菜单 `司令终端.lnk` 与启动目录同名 `.lnk`（开机自启）；**不建桌面图标**。
- **脚本必须是 UTF-8 with BOM**，否则 Windows PowerShell 5.1 读中文会乱码。

### 7.4 打发布包

```powershell
$stage = 'release\CommanderTerminal-v2.1.0'
# 先建父目录再复制，否则 dist\CommanderTerminal 会被平铺、zip 结构错乱
New-Item -ItemType Directory -Path "$stage\dist" -Force | Out-Null
Copy-Item 'dist\CommanderTerminal' "$stage\dist" -Recurse -Force
Copy-Item 'docs','packaging' $stage -Recurse -Force
Copy-Item 'README.md','install.ps1','uninstall.ps1','requirements.txt' $stage -Force
Get-ChildItem -Filter '*.bat' -File | Copy-Item -Destination $stage -Force
Compress-Archive -Path "$stage\*" -DestinationPath 'release\CommanderTerminal-v2.1.0-win64.zip' -Force
```

自检要点：zip 内应有 `dist/CommanderTerminal/CommanderTerminal.exe`、`.exe.config`、
`_internal/web/index.html`（含 `style.css?v=4`、`app.js?v=4`、`settings-modal`）、`docs/screenshot-settings.png`。
验证：

```powershell
Expand-Archive .\release\CommanderTerminal-v2.1.0-win64.zip C:\Temp\CTReleaseTest -Force
C:\Temp\CTReleaseTest\dist\CommanderTerminal\CommanderTerminal.exe --version
# → 司令终端 / Commander Terminal 2.1.0
```

---

## 8. CLI 与调试

| 命令 | 用途 |
|---|---|
| `--version` | 打印版本 |
| `--dump-state <path>` | 抓取快照写 JSON，便于离线排查 |
| `--install-autostart` / `--remove-autostart` | 手动增删启动项 |
| `--desktop-shortcut` | 重建桌面快捷方式 |

- 日志：`<安装目录>\userdata\logs\app.log`（便携模式；1.x 在 `%LOCALAPPDATA%\HelldiversTactical\logs\app.log`），轮转。
- 调试：`set HD2_DEVTOOLS=1` 后启动 → WebView2 调试端口 `9223`，可用 CDP 做
  `HttpClient` + `/json` 列表 + `Runtime.evaluate` / `Page.captureScreenshot` 验证 UI。
- 本地数据：`cache/snapshot.json`、`state/alerts.json`、`settings.json`、`webview/`（WebView2 profile）。

---

## 9. 已知问题与陷阱清单

1. **Store 版 Python 会重定向 `%LOCALAPPDATA%`**：用 Python 读到的路径可能是
   `...\Packages\PythonSoftwareFoundation.Python.3.11_qbz5n2kfra8p0\LocalCache\Local\...`。
   验证安装版设置请用 PowerShell 读真实路径（1.x：`C:\Users\Administrator\AppData\Local\HelldiversTactical\settings.json`；2.x：`…\CommanderTerminal\settings.json`）。
2. **不要用 pywebview 的 resize/几何 API 在 Bridge 线程改窗口**：会卡死；统一走
   `set_window_geometry()`（`MoveWindow`）。
3. **Bridge 里不要暴露 `controller` 字段**：pywebview 会递归 introspection 产生大量
   `CoreWebView2 ... can only be accessed from the UI thread` COM 错误并拖慢 UI。已改名 `_controller`。
4. **pywebview 关闭事件**被改写为“隐藏到托盘”，真正退出只走托盘菜单“退出”或 `Bridge.quit()`。
5. **CDP 截图可能拿到 resize 前的旧帧**：先等 `set_mode` 完成（约 1–2 秒）再截图。
6. **社区 API 时好时坏**：超时会自动退避并回退官方源，UI 的 `source` 会在
   `COMMUNITY API` / `ARROWHEAD DIRECT` / `COMPANION RELAY` / `... // CACHE` / `OFFLINE` 之间变化，属预期行为。
7. **单实例 mutex**：调试新构建前先 `Stop-Process -Name CommanderTerminal,HelldiversTactical`（新 mutex 名 `Local\CommanderTerminal-v1-8D4B21`，与 1.x 不互斥）。若主进程已退出仍报“已在运行”，说明残留的 `msedgewebview2.exe` 还持有句柄（见 3.2 的清理命令）。
8. **前端缓存**：改 CSS/JS 记得升 `?v=`。

---

## 10. 后续可做项（建议）

| 优先级 | 事项 | 说明 |
|---|---|---|
| 高 | 背景透明度改为“仅背景” | 现为整窗 alpha；可用 CSS `rgba` 背景 + `DwmEnableBlurBehindWindow` 或分层绘制，让文字保持清晰 |
| 中 | 多显示器支持 | 现在用 `work_area()` 主显示器右下角；可记忆上次位置并按光标所在屏贴边 |
| 中 | 挂件位置跨屏一致性 | 位置记忆已实现（`widget_rect`，坐标系±20000），但启动位置按主屏工作区 clamp；多屏负坐标需实机复测 |
| 中 | 设置项补充 | 自动刷新频率、是否显示新闻、告警阈值（如事件剩余 <N 小时） |
| 低 | 告警声音（可选开关） | 当前刻意静音；若加需明确默认关闭 |
| 低 | 更新检查 | 版本号已集中定义在 `hd2/config.py:VERSION` |
| 低 | i18n | 目前中文为主 + 英文军事播报，未做语言切换 |

---

## 11. 交付状态（交接时）

- **本机现状**：`dist\CommanderTerminal` 已是 2.0.0 完整构建（品牌、数据目录、版本号全部为司令终端）；旧安装目录 `D:\工具\HelldiversTactical` 保留作回滚，可用 `install.ps1` 覆盖安装到 `D:\工具\CommanderTerminal`。代理沙箱内启动时数据回退到 `_internal\userdata`、托盘报 `WinError 5`，属 ACL 限制，正常双击启动不受影响。
- **重打包后**：目录应为 `D:\工具\CommanderTerminal`，exe 为 `CommanderTerminal.exe`（`VERSION=2.0.0`），`install.ps1` 会自动把旧 `userdata` 迁过来。
- 设置基线：`window_zorder: "normal"`、`window_opacity: 100`、`poll_seconds: 60`、`autostart: true`。
- 开机启动项（重打包后）：`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\司令终端.lnk`
  → `D:\工具\CommanderTerminal\CommanderTerminal.exe`
- 开始菜单项：`…\Start Menu\Programs\司令终端.lnk`（同名，指向同一 exe）。
- 桌面图标：**不创建**（用户明确要求）；卸载脚本也只清开始菜单与启动项。
- 托盘菜单：打开指挥台 / 收起到桌面挂件 / 窗口层级（置底·通常·置顶）/ 立即刷新 / 退出。

---

## 12. v2 功能扩展（M0 已落地，业务未开工）

三个新功能（游戏备忘录 / 赛事卡片 / 赛季倒计时）的架构、数据模型、难点与里程碑，见 `docs/ROADMAP-v2.md`。

- 定位已定：**HD2 降级为“战况模块”之一**，程序升级为多游戏战术终端；1.x 只改界面标题，不改 `APP_ID`/安装目录（数据迁移风险见文档 D9）。
- 范围已定：赛事 = 彩虹六号（`rainbowsix`）+ 英雄联盟（`leagueoflegends`）；赛季并入备忘录（截止日期 + 倒计时 + 到期提醒）。
- **M0 地基与模块入口已按用户指令（2026-11-27）落地，细节见第 13 节。**
- **外壳已按用户指令（2026-12-01「先做外壳给我」）落地**：小窗 4 格模块架、备忘/赛事占位视图、界面标题中性化，详见 6.2.1。
- **外壳层级已按用户指令（2026-12-01「HD2 和赛事/备忘平级、父外壳蓝白」）修正**：大窗顶栏改为 3 个平级模块卡，HD2 的四个页面下沉到子导航，外壳整体蓝白，详见 6.2.2。
- **挂件层级同步（同日第二轮）**：小窗左栏由 4 个平铺 tab（时间/MO/备忘/赛事）改为 3 个模块（HD2/备忘/赛事），HD2 的「战况/时钟」下沉为嵌套子栏 `#wsub`；`?v=16`。
- **挂件定为三层（2026-12-05）**：顶部横向 `.wmodbar` 模块条 + 仅 HD2 出现的 `.wsubrail` 竖排子栏 + 内容 pane，窗口内可见 `SHELL v18` 版本戳；真机 CDP 实测 380×160 无溢出，`docs/*.png` 按蓝白界面重拍；`?v=18`。附带修掉 `.widget-body` 与 v2 旧样式同名导致 stage 变纵向的 bug，详见 6.2.4。
- **产品改名与双配色（2026-12-05）**：母产品定名「司令终端 Commander Terminal」，HD2 降为其下的子程序并恢复 12-01 前黄黑配色；Python 标识、打包脚本、安装目录、开始菜单全部改名，前端 `?v=23`。详见 6.2.5。
- 业务功能（笔记 / 赛事 / 赛季）仍未开工；前端拆分（`core.js/notes.js/events.js`）刻意推迟到有业务代码可搬时再做，避免空壳搬运。

---

## 13. v2 M0 地基与模块入口（已落地）

用户指令是"先把地基和模块入口搭好，其他的先不动"，所以本轮只加基础设施与模块边界，**不改 UI、不拆前端、不做笔记/赛事业务**。安装版已验证，窗口行为与 v1 完全一致。

| 文件 | 职责 | 关键入口 |
|---|---|---|
| `hd2/store.py` | SQLite 连接、PRAGMA、schema v1 迁移、查询助手 | `connect()` / `close()` / `transaction()` / `execute/query/query_one` / `table_names()` |
| `hd2/scheduler.py` | 单线程任务调度，失败指数退避 | `Scheduler.add(name, interval, fn, run_now=…, backoff=…, first_delay=…)` / `tick_once()` / `start()` / `stop()` / `snapshot()` |
| `hd2/netcache.py` | 缓存 + 限速 HTTP，离线可回退 | `http_cached(url, ttl=…, limiter=…, fetcher=…, force=…)` → `(payload, "fresh"｜"cache"｜"stale"｜"backoff"｜"error")`；`RateLimiter` |
| `hd2/modules/base.py` | 模块契约 | `GameInfo` / `WidgetCard` / `GameModule`(Protocol) / `BaseModule` |
| `hd2/modules/registry.py` | 读 `data/games.json`，绑定实现 | `load_registry(services, path, factories)` / `parse_games()` / `ModuleRegistry.describe()/cards()/enabled()/by_kind()` |
| `hd2/modules/hd2_mod.py` | HD2 战况适配器（不改 `api.py`） | `Hd2Module.observe(snapshot)` / `widget_card()` |
| `data/games.json` | 游戏注册表 | `hd2`(module=hd2, enabled) + `r6`/`lol`/`ow2` 占位条目 |
| `tests/test_m0.py` | 地基单测（14 例） | `python -m unittest discover -s tests -t . -v` |

### 13.1 存储

- 库文件 `<USER_DIR>\hd2.db`（便携安装时即 `<安装目录>\userdata\hd2.db`），与既有 JSON 状态同目录；`<%LOCALAPPDATA%>` 只在便携目录不可写时才回退使用。
- 单连接 + `check_same_thread=False` + 模块级 `RLock`：调度线程与 webview 线程共用，不会踩 threading 检查。
- `PRAGMA journal_mode=WAL`、`synchronous=NORMAL`、`foreign_keys=ON`；schema 版本写在 `PRAGMA user_version`。
- 表：`meta` / `notes` / `matches` / `follows` / `http_cache`。`notes` 已带 `due_utc`、`reminded_at`、`deleted`，就是"赛季并入备忘录"要用的列，后续不用再迁移。
- 迁移是加法式的：`_migrate()` 只在 `user_version < SCHEMA_VERSION` 时执行，实测首次启动日志 `SQLite migrated from v0 to v1`。

### 13.2 调度

- 原来 `AppController._loop` 的 `while True: fetch; sleep` 已删除，改为 `Scheduler` 的一个 `war` 作业：

```python
self.scheduler.add(
    "war",
    interval=lambda: max(30, min(300, int(self.settings.get("poll_seconds") or 60))),
    fn=self.refresh_once,
    first_delay=1.5,  # 等 webview 注册好 JS bridge
)
self.registry.bootstrap()
self.scheduler.start()
```

- 间隔传的是 callable，**改 `poll_seconds` 不需要重注册作业**，下一次 tick 自动按新间隔排期。
- 作业抛异常只影响自己：`failures += 1`、`next_at = now + min(backoff_max, backoff_min * 2**(failures-1))`，默认 30s→300s 封顶；成功一次即清零。循环本身不会死。
- `snapshot()` 暴露 `name/interval/runs/failures/last_duration_ms/next_at/last_error`，用于 `bootstrap()` 与 `Bridge.scheduler_status()`。

### 13.3 网络缓存

- 只有赛事/赛季这类可选功能会联网，全部走 `http_cached`；v1 的战况抓取仍走 `hd2/api.py`，未改动。
- 优先级：未过期缓存 → `"cache"`；带 `If-None-Match` 请求，`304` 刷新时间戳 → `"fresh"`；`429/503` 读 `Retry-After` 写 `next_try`，期间返回旧数据 → `"stale"`；异常同理，绝不让调用方处理异常。
- `RateLimiter` 按 host 记录下一个可用时刻，默认最小间隔 2s（Liquipedia ToS：全站 ≤1 请求/2 秒）；lolesports 可单独传更小的 limiter。
- `fetcher` 参数可注入，测试用假 fetcher，不落真实网络。

### 13.4 模块注册表

- `load_registry()` **永不抛异常**：文件缺失/JSON 坏/条目重复/未知模块名/构造异常，都只记日志并降级，问题放在 `ModuleRegistry.error`。
- `r6`/`lol`/`ow2` 现在没有实现，注册表里照样列出（`describe()` 里 `available: false`），以后加 `providers/` 时只需要在 `default_factories()` 里登记。
- `Hd2Module` 不发网络请求：`refresh()` 是空实现，`observe()` 只接收 `refresh_once()` 已经拿到的快照，`widget_card()` 把它翻译成 `{title, subtitle, status, metrics:[{label,value}], updated_utc}`。这样 `api.py` 一行没改，壳层却已经能"泛化地"渲染任意游戏。
- `refresh_once()` 里对每个 enabled 模块调用 `observe()`，模块异常只 `LOG.debug`，不影响战况推送。

### 13.5 设置与 Bridge

- `DEFAULT_SETTINGS` 新增 `"features": {"notes": False, "events": False}`；`load_settings()` 做嵌套合并，只接受已知 flag，脏数据不会传染。
- `bootstrap()` 新增字段：`features`、`modules`（`describe()`）、`scheduler`（作业快照）、`paths.db`。前端目前不读这些键，属于纯增量。
- `Bridge` 新增两个只读方法：`list_modules()` → `{modules, cards, error}`；`scheduler_status()` → `{jobs, db, storage_error}`。
- 存储不可用时只设 `store_error` 并继续启动（`bootstrap().paths.db` 仍给出路径，`scheduler_status().storage_error` 给出原因）。

### 13.6 验证记录（2026-11-27 14:26，安装版）

- `python -m unittest discover -s tests -t . -v` → 14 passed，0.35s。
- 无 GUI 冒烟（`AppController` + 假 window）：features 正确、4 个游戏 1 个可用、`probe` 作业 1.2s 内跑 1 次、`refresh_once()` 得到 `LIVE` 快照、`cards()` 输出 `ONLINE 26.5K / MO 战斗集结 / PROGRESS 33%`。
- 安装版启动日志：`Single-instance mutex acquired=True` → `SQLite migrated from v0 to v1` → `SQLite ready … (schema v1)` → `Game registry: 4 game(s), 1 module(s) loaded` → `Scheduler started with 1 job(s)` → 约 8s 后首次战况抓取。
- 实测 `hd2.db`：`journal_mode=wal`、`user_version=1`、5 张表齐全；窗口仍为 380×160 @ (1524,856,1904,1016)。
- 构建产物与安装目录 exe md5 一致：`5f00825ba2b6373b933d56912d034ff0`（第二次构建，含 factory 契约收敛）。
- 调度复跑验证：首次抓取 14:27:46（警告超时），`cache/snapshot.json` 于 14:28:51 再次写入，间隔 ≈65s，说明 `war` 作业按 `poll_seconds` 自动重排。

### 13.7 明确未做

- 笔记 / 赛事 / 赛季业务逻辑与对应 Bridge 方法。
- 前端拆分（`core.js/notes.js/events.js`）——等 M1 业务代码落地再拆。
- 左栏 `notes`/`events` 与 `#view-notes`/`#view-events` 只做占位；`features.notes/events` 打开后显示「模块待接线」，真正数据未接。
- 界面品牌已中性化为 `TACTICAL COMMAND // 战术终端`，但 `WINDOW_TITLE`（`hd2/config.py:16`）仍是 `HELLDIVERS 2 // TACTICAL COMMAND`，未随界面改名（原生 `FindWindowW` 依赖它）。


## 14. 版本管理（GitHub 公开仓库）

- 仓库：<https://github.com/I-SAY-Wuyun/HelldiversTactical>（**public**，默认分支 `main`，账号 `I-SAY-Wuyun`）；描述与 topics 已按真理部口吻设置。**2026-12-05 起计划改名为 `CommanderTerminal`**（GitHub 改名后旧地址自动 301，需要 `git remote set-url` 到新地址；本机无 `gh`，需用 API token 或在网页端操作）。
- 本机访问方式：`~/.ssh/config` 把 `github.com` 指到 `ssh.github.com:443`（绕开 TLS SNI 阻断），因此 `git@github.com:...` 可直接用，无需代理常驻。
- `.gitignore` 排除：`dist/`、`build/`、`release/`（约 130 MB 构建产物）、`__pycache__`、`userdata/`、`*.log`，以及项目根目录下的 `_*.py` / `_*.ps1` 临时调试脚本（用 `/_*.py` 锚定根目录，否则会误伤 `__init__.py`）。
- **本地记忆永不入库**：`/memory/`、`/.memory/`、`/AGENTS.local.md`、`/HANDOVER.local.md`、`/notes.local.md`、`/.dsh/`（`git check-ignore memory/project-memory.md` 应命中 `.gitignore`）。`memory/` 里放 `project-memory.md`、`session-log.md` 与 `tools/`（CDP 客户端、`hd2_theme.py` 调色板生成器、静态检查、临时快照 `old-style.css`）。
- 入库内容：源码（`app.py`、`hd2/`、`web/`、`data/`、`tests/`、`packaging/`）、文档（`README.md`、`HANDOVER.md`、`docs/ROADMAP-v2.md`）、10 张截图（含备忘/赛事占位）、打包与安装脚本，共 57 个文件。
- 发布安装包不放进 git：需要时按 §7 流程 `build.ps1` 重新构建，再把 `dist/CommanderTerminal` 打成 zip 挂到 Release。

### 6.2.11 战队名单（2026-12-15，v2.3.0）

用户要战队筛选内容，但本机 IP 仍被 Liquipedia 429（网页与 `api.liquipedia.net` 均 429，代理不可用），lolesports 仍 403。本轮只做「不联网也能拿到名单」的路径，未再请求 Liquipedia。

**解析与缓存**：

- 新增 `hd2/roster.py`：`parse_portal(html, game)` 解析 Liquipedia `Portal:Teams` 的 `span.team-template-text a`，按最近的 `h2–h5` 标题归区；`REGION_ALIASES`（LoL：中国 LPL / 韩国 LCK / 欧洲 EMEA / 北美 LCS / 巴西 CBLOL / 拉美 LLA / 越南 VCS / 亚太 PCS / 日本 LJL / 大洋洲 OCE）与 `REGION_ALIASES_R6`（亚太 / 中国 / 韩国 / 日本 / 欧洲 / 北美 / 南美 / 巴西 / 拉美 / 大洋洲 / 中东及非洲 / 国际）。缓存写 `data/teams.json`（已 gitignore）。
- `roster.import_html(game, html)`：把用户另存的页面存档直接解析入缓存（来源标 `local-file-import`），不触发网络；`roster.refresh(game, force)` 仍保留联网刷新（24h TTL、3s 间隔）。
- `events_mod.sync()`：`if roster_cache.is_stale() or force: roster_cache.refresh(...)`；`payload()` 附 `roster`。

**API / 前端**：

- `hd2/events.py::event_targets(board)` 追加 roster 队伍 target（`region`、`sub: "REGION · 赛程待定"`、`starts_in: None`），与赛历里的 team target 按 id 去重。
- `app.py` 新增 `AppController.import_roster(game, html)` 与 `Bridge.import_roster`，解析后 `_push({"type":"events",...})`。
- `web/js/app.js`：弹层队伍按 `team.region || '其他'` 分组，`.ev-pick-region` 点击调用 `evToggleRegion()` 折叠/展开（`localStorage["ev.collapsed"]`，类 `.is-collapsed`，箭头旋转）；底部 `导入名单页面` 文件选择调用 `import_roster`，离线解析后刷新分组。修复：`classList.toggle('is-collapsed', index < 0)`（原实现取反导致点不动）。
- 版本 `?v=48 → ?v=56`，功能版本 `2.3.0`；测试仍 45 项通过、`static_check` 通过。

**待办**：需要真实 Liquipedia 页面存档（用户浏览器完成一次人机验证后另存，或解封后点一次「刷新赛程」）；当前 `data/teams.json` 为空，弹层会按空态提示并显示导入按钮。

### 6.2.12 队伍名单自动同步（2026-12-15，v2.4.0）

用户要求战队名单不靠一次性下载、之后还能更新。LoL 与 R6 各找到一个免 key、可自动刷新的公开页（`GET` 一次即可）：

- **LoL**：`https://lolesports.com/` 首页 HTML 内嵌 `{"__typename":"Team","id":…}` JSON，`hd2/roster.py::_lolesports_regions` 用 `json.JSONDecoder().raw_decode` 扫描并按 `homeLeague.name` 归区（LPL / LCK / LEC / LCS / CBLOL / LCP / LLA 等，映射见 `LEAGUE_REGIONS`）。实测 58 队：中国 LPL 14、韩国 LCK 10、欧洲 EMEA 10、北美 LCS 8、巴西 CBLOL 8、亚太 LCP 8。
- **R6**：`https://www.r6esports.com/global-standings` 的 `<script id="__NEXT_DATA__">` → `props.pageProps.pageData.standings.teams`（68 队；字段 `name`、`regionLogo` 等，无 region 文本）。`_r6esports_regions` 用队标 URL 文件名前缀映射赛区：`4f8e6c72`→南美、`3de8655b`→北美、`4954294b`→欧洲、`1ed9604f`→亚太、`1b829117`→中国；名字为 `No name` 的占位队跳过。实测 67 队：南美 11、北美 10、欧洲 10、亚太 26、中国 10。
- `roster.SOURCES = {"lol": "https://lolesports.com/", "r6": "https://www.r6esports.com/global-standings"}`；`refresh(game, force)` 走 `_fetch` → `parse_source`，缓存写 `data/teams.json`（24h TTL，失败保留旧缓存）；`events_mod.sync()` 已按 `is_stale() or force` 调用，所以点「刷新赛程」或 30 分钟调度都会顺带更新名单；无需任何 key，也不再需要手工下载。`import_html` 保留为离线备用。
- 前端弹层底部文案改为说明自动来源（lolesports.com / r6esports.com，随「刷新赛程」更新），空态提示同步更新。
- 版本 `?v=56 → ?v=57`，功能版本 `2.3.0 → 2.4.0`；新增 2 个解析单测（`RosterSourceTests`），测试 47 项通过。
- 同轮小修（`?v=58`）：地图页缩放按钮 `.map-controls` 从右上改到左下横排（`left: 18px; bottom: 42px; flex-direction: row`），修掉与右侧「银河战争态势」面板的 `+/−/FIT` 重叠。

### 6.2.13 地图敌占标注（已回退，2026-12-16）

- 试做两版：凸包片区（`a98817b`）与连续扇区弧带（`daa3778`，`?v=59→61`）。用户看图后判定「区块没连起来」「太奇怪了，回退吧」，两版均 `git revert`（`2436cf4`、`67c3019`）。**当前代码没有敌占色块/光晕/「进攻中」图例**，地图保持 `?v=58`、2.4.0；之后不要再默认加回此类着色，若要加须先征得同意且从最轻量方案起步。

### 6.3 v3 插件化规划（2026-12-18，仅文档，未写代码）

用户下达新方向并要求「先行规划，不实际工作」，同时要求 README 按规划改写：

- 司令终端 = **插件集合体**：HD2、赛季倒计时（现「赛事倒计时」，v3 统一更名）、备忘录都降为附属插件；母壳只留窗口、停靠栏、插件商店、主题容器、托盘。
- 小界面（380×160）= 品牌头 + **插件小图标停靠栏** + 当前插件小界面；点图标切插件；图标**拖动排序**（Pointer Events，6px 阈值），顺序写 `settings.plugins.order`，大小界面共用。
- 新增**插件商店**（母壳界面）：激活/停用插件（`plugins.active`），**备忘录默认激活**（全新安装 `active=["notes"]`，老用户按旧 features 迁移）；`api` 不兼容的灰显；不卸载、不联网商店。
- 新插件 `naa-archive`「九类异常处理局档案汇编」：内容= `https://i-say-wuyun.github.io/NAA-site/`（用户本人著作，已授权）。实测站点：Vite SPA，相对路径资源（`./assets/index-JZuOTDD1.js` ~187KB、`./assets/index-C3w4pl_U.css` ~58KB、`./secure/index.enc.json` ~18KB 加密+gzip 内容索引）、SPA 内部含总则/编例、九类异常（传播种/超越种/生物种/拟人种/附着种/光阴种/位面种/灾害种/概念种）、在册卷宗（筛选/排序/搜索/摘要）、阅读器（全文/上一卷下一卷/复制链接/分享/归档章）、阅读进度（已读到底/刚开头/继续阅读/清除/接上次读到的地方）、在册人员（调查部/执行部/信息部/工程部/医疗部/外勤队，按部门、每人卷宗云、类别篇名云）、原创性声明。**推荐封装**：上游构建产物原样放入 `plugins/naa-archive/site/`，大界面用沙箱 iframe 承载整站（离线可用、交互原样），小界面用原生摘要卡（继续阅读卷名+进度 / 在册统计）；`scripts/sync_naa.py` 同步上游更新；主题 `theme.key="naa"`。需先处理 iframe 与母壳同源 `localStorage` 键隔离。
- 插件标准 v1（写进 `docs/PLAN-v3-plugins.md §7`）：`plugins/<id>/` = `plugin.json` 清单 + `icon.svg`（24×24 currentColor）+ `PluginBase` 子类（`activate/deactivate/bootstrap/small_state/handle/refresh`）+ `web/view.js`（`renderSmall` 380×100 / `renderBig` 1440×900、最小 1100×700 / `update` / `destroy`）+ 商店元数据（listed/default_active/category/summary/permissions/publisher）+ 测试 + 文档截图；`static_check` 与 `tests/test_plugins.py` 增补校验；母壳不得按插件 id 特判。
- 桥接：`plugin_call(id, action, payload)` + `{type:"plugin", id, data}` 推送；旧桥保留薄适配。主题由清单 `theme.key` 驱动（hd2/paper/naa），保留 `hd2-legacy.css` 生成链。
- 分期：P0 母壳地基（清单/注册表/迁移）→ P1 停靠栏+商店+拖动+主题 → P2 迁移 HD2/赛事并补齐**备忘录 MVP**（默认激活的前提）→ P3 NAA 插件 → P4 静态检查/模板/文档/3.0。风险：备忘录 MVP 缺失、NAA 同源存储、iframe 在 380 宽不可用（小界面只做摘要卡）。
- 本轮已改：新增 `docs/PLAN-v3-plugins.md`、重写 `README.md`（规划项标 🧭、现状标 ✅，含插件表、商店、拖动排序、NAA 插件、标准摘要、FAQ）；**未改任何代码、未升版本、未重新打包**。

### 6.4 v3 规划修订（2026-12-18 晚）：NAA 改为在线套壳网页插件，小界面重新设计

用户指示：「naa 不做离线，可以做套壳网页插件，小界面需要重新设计」。据此改 `docs/PLAN-v3-plugins.md` 与 `README.md`：

- **NAA 插件形态**：不再离线随包/同步脚本/`site/` 目录/`no-network`；改为**套壳网页型（web-plugin）**：清单 `surfaces.expanded = {type:"web", url:"https://i-say-wuyun.github.io/NAA-site/", sandbox:"allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads"}`，大界面 = 内容区沙箱 iframe 载入线上整站 + 母壳薄外框（标题行 / `↻ 重新载入` / `在浏览器打开 ↗` / 加载骨架 / 失败阻塞层「档案未能调取 · 检查网络后重试」）。不注入站点、不读站点存储、不缓存正文。权限 `["network"]`。
- **小界面「档案速览签」（380×100，原生，重新设计）**：① 标识行「九类异常处理局 · 档案速览」+ 状态（ONLINE / 拉取中… / 离线·显示上次速览）+ ⟳；②「在册 N 卷 · 9 类 · N 人」+「今日卷宗：<卷名> →」；③ 九类异常短签（传播/超越/生物/拟人/附着/光阴/位面/灾害/概念）。点短签/今日卷宗 → 打开大界面并优先用站点深链（`?category=` / `?volume=`，需上游支持；未支持则只开大界面首页，不模拟点击）；阅读正文只在大界面。**废弃**原「继续阅读 + 进度条」小卡（站点是跨域 iframe，母壳读不到其 `localStorage`）。
- **小界面摘要数据**：后端在线拉 `secure/index.enc.json` 并复刻站点公开前端解密（v3 / gzip / iter 60000 / PBKDF2 + AES-GCM）取统计+卷宗目录（不取正文）→ `small_state()`；可选上游构建额外输出未加密 `meta.json`（建议不阻塞）；激活期间 30 分钟刷新 + 手动 ⟳；失败标离线态/上次快照（仅约 1KB 摘要）。
- **§7 新增 7.5「插件形态：原生型 / 套壳网页型」**：套壳网页插件的清单字段、iframe 沙箱与失败层要求、小界面必须另行设计为原生速览、不得依赖跨域页面内部状态、外链在系统浏览器打开等纳入插件标准。
- 仍为**仅文档**：未改代码、未升版本、未打包。

### 6.5 v3 插件化实现记录（2026-12-18 完成，功能版本 3.0.0 / 构建号 v65）

用户最终指令：「README 只介绍已经达成的母壳功能，对已经完成开发的插件只做简要描述。现在完成母壳搭建和插件降级工作。」——按 §6.3/6.4 的母壳部分落地，NAA 插件与第三方热插拔仍未实现，README 已改写为只写已交付内容（规划 PDF/PLAN 仍在 docs，但 README 不再标注为现状）。

**后端**
- 新增 `hd2/plugins.py`：`manifests()` 读取 `plugins/*/plugin.json`（id/name/en/short/version/type/theme/icon/available/`store{category,summary,default_active}`）；`DEFAULT_ORDER = ["notes","hd2","events"]`；`IMPLEMENTED = {"notes","hd2","events"}`；`normalize(raw, fallback_active)`（去重、丢弃未知 id、补全顺序、只允许 available 进入 active）；`catalog()`、`icon_list()`。
- `plugins/<id>/plugin.json` 三份清单（notes 1.0.0 默认启用；hd2 2.6.0；events 2.6.0）。
- `hd2/config.py`：`SETTINGS` 增加 `plugins` 默认值；`load_settings()` 第三阶段迁移——有 `plugins` 块 → normalize；旧 settings（有内容但无 plugins）→ 按旧 `features` 生成 `[hd2] (+events?) (+notes?)`；全新 → `active=["notes"]`；`features` 随后与 `plugins.active` 双向对齐（features_version 3）；`notes` 清洗（strip、≤500 字、≤80 条、`at` 转 int、丢弃非 dict/空文本）。
- `app.py`：控制器新增 `plugin_active()`、`plugins_payload()`、`set_plugin_active()`（即时保存 + `_push({"type":"plugins"})`；启用 events 时后台预热）、`set_plugin_order()`、`set_notes()`、`_events_job()`（events 停用时 no-op，调度器仍每 30 分钟 tick）；bootstrap 携带 `plugins`/`notes`；Bridge 新增 `plugin_toggle(plugin_id, active)` / `plugin_order(order)` / `notes_save(notes)`。
- `build.ps1` 增加 `--add-data "plugins;plugins"`（**旧构建没有 plugins 目录，必须重新打包**）。
- `memory/tools/static_check.py` 重写为 v3 断言（三份清单字段、PLUGIN_ICONS 含图标 key、`#app-dock/#widget-dock/#store-modal/#store-list/#view-notes/#view-events/#notes-input`、renderDocks/applyPluginPayload/renderStore/renderNotes/renderWidget、plugin_toggle/notes_save、hdad/plugins.py、无 `wmodbar`/`data-wmod` 残留），`ok:true`。
- 新增 `tests/test_plugins.py`（9 例）：目录三插件、默认只 notes、normalize、catalog active、全新/旧 features v2/旧 notes label/已有 plugins 块优先/notes 清洗。`python -m unittest discover -s tests -t .` → **56 tests OK**。

**前端（v62→v65）**
- `web/index.html`：删掉顶栏中间的模块卡、`#wsub` 前的 `.wmodbar`；新增 `#widget-dock.dock-widget`（挂件品牌头下方 27px 图标条）与 `#app-dock.dock-app`（大窗左侧 58px 固定竖栏）；新增 `#store-modal`（复用 `.settings-modal` + `#store-list` + `#store-done/#store-close/#store-scrim`）；`#view-notes` 从占位改为真正面板（`#notes-input` `#notes-add` `#notes-list` `#notes-count`）；`#view-events` 保留。`Q` 无。
- `web/js/app.js`：`PLUGIN_ICONS`（store/notes/hd2/events，内联 SVG）；`activePlugins()` 按 `APP.plugins` 顺序过滤；`renderDocks()` 渲染两个 dock（图标按钮 `data-plugin`、高亮 `is-active`，末尾 `data-store-open` 虚线按钮）；`bindDock()` 用 Pointer Events 自实现拖动（6px 阈值，松手计算插入位置 → `plugin_order`）；`applyPluginPayload()` 处理启停后回退第一个启用插件 / 空态（`#app.dataset.empty`、`#hd2-subnav.hidden`）；`renderStore()` 生成每行图标/名称/英文/版本/分类/简介/启停按钮 `data-store-toggle`；`renderNotes()` 同时更新挂件 `#wpane-notes`（最近一条、条数）与大面板；`addNote()`（trim、空拦截、≤500、id=`Date.now()+随机`、新条插最前，`notes_save` 逐次落盘）、`data-note-del` 删除；`applyModuleTheme(module)` 改为 `document.body.classList.toggle('hd2-theme', module==='hd2')`，`showView`/`applyMode`/`setWidgetModule` 均以当前插件（不是模块名）驱动；`applyModules()` 只剩 events 状态 chip，无 `data-wmod` 残留。
- `web/css/shell-light.css` 追加 v3 段：`.dock/.dock-btn/.dock-app/.dock-widget`（纸白，`body.hd2-theme` 下黄黑）、空态 `#app[data-empty="1"] .layout {display:none}` + `::after` 提示、挂件端 `.dock-widget` 27px 横条、商店弹层纸白样式 + `body.mode-widget` 紧凑行、备忘录面板/挂件（`.notes-*`、`.wnotes-*`）、store 行样式。`body.mode-widget` 下单行三列 + 22px 行高可容于 380×160。
- 关键实测（CDP 9223，源码启动 + COMMANDER_DATA_DIR 指向 `userdata/`）：
  - 旧 settings（有 features 无 plugins）→ `active=["hd2","events"]`、features 同步；`dock` 初始 `hd2,events`；用户手动关闭两插件后 `active=[]`、空态提示出现；mock 点击插件商店依次启用 → `active=["notes","hd2","events"]`；合成 PointerEvents 拖动 notes 到末尾 → `plugins.order=['hd2','events','notes']` 持久化；再次重启读回；点击 `notes` 大面板加两条备忘 → `notes` 2 条、`w-note-text`返最末条。
  - 全新 `COMMANDER_DATA_DIR=memory/fresh-userdata` → `order=['notes','hd2','events'] active=['notes'] features={notes:true,events:false}`，挂件只显示备忘图标 + 商店 `＋`，`#w-note-text`=「还没有备忘」。
  - 停用当前插件（events 或 hd2）自动切到下一个启用插件；全部停用 → 纸白空态、无 HD2 子导航、窗口保持 expanded 不塌缩；重新启用后恢复。
  - 主题切换：note/event = 纸白（body 无 hd2-theme）；HD2 = 整窗黄黑（顶栏、侧栏、停靠栏、设置弹窗全暗色），切回纸白恢复。
  - 手工验证：v65 的 `docs/screenshot-command.png`、`-widget.png`、`-widget-mo.png`、`-widget-notes.png`、`-notes.png`、`-store.png`、`-events.png`、`-events-picker.png`、`-map.png`、`-clock.png`、`-intel.png`、`-settings.png` 已更新为 v3 UI（`widget-mo` / `command` 使用 `memory/tools/demo_state.js` 注入演示 MO，仅截图用途）。
  - 进程日志 `memory/v3-run.log`。`memory/fresh-userdata/` 是测试用新数据目录（不入库）。快照 memory/v3-*.png、memory/v65-*.png、memory/v64-expanded-empty.png 为中间验证截图。

**已知未做 / 下一步**
- `naa-archive`（套壳网页型）与第三方插件热插拔未实现；插件前端实现仍以内置 id 注册在 `web/js/app.js`。
- 旧 `tests` 不覆盖「启停往返、顺序持久化」的真实进程路径（仅设置层 normalize/migration 单测），若后续改 dock 逻辑建议补。
- 构建：`python build.ps1` → `dist\CommanderTerminal\`，然后 `powershell -ExecutionPolicy Bypass -File .\install.ps1 -NoStart`，再启动 `D:\工具\CommanderTerminal\CommanderTerminal.exe` 验证 exe 内 `plugins/` 存在。
