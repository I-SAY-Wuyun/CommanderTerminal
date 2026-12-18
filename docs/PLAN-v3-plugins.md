# 司令终端 v3 插件化规划（插件集合体 / 插件商店 / 图标排序 / 新插件「九类异常处理局档案汇编」）

> 状态：**规划稿，本轮不改代码、不实现功能**。唯一落地动作是按本规划改写了 [README.md](../README.md)（并新增本文）。
> 日期：2026-12-18。读者：后续接手的开发者 / AI agent，看完即可拆任务开工。
> 现有代码事实以 commit `67c3019` 为准。

---

## 0. 一句话目标

把「司令终端」从「一个带三个平级模块的外壳」升级为 **插件集合体**：

- **母壳**只负责：桌面挂件窗口、图标停靠栏、插件商店、激活/排序设置、主题容器、托盘与通知通道；
- **HD2 战术终端、赛季倒计时（现赛事倒计时）、备忘录** 一律降为插件，与后续插件平权；
- 小界面（380×160 挂件）用**一排小图标**呈现已激活插件，点图标即切到该插件的界面；
- **插件商店**用来选择要激活的插件，**备忘录默认激活**；
- 插件图标支持**拖动排序**，顺序持久化，大小界面共用；
- 新增插件 **九类异常处理局档案汇编**（`naa-archive`）：**套壳网页插件**——大界面直接嵌入线上站点 <https://i-say-wuyun.github.io/NAA-site/>（不做离线打包，始终是最新内容），小界面另行设计为原生的速览界面；
- 之后的每个新插件都必须同时适配大界面与小界面，并能被加入插件商店 —— 写成硬标准（见 §7）。

**本轮非目标**：不写代码、不改现有行为、不做远程应用商店后端、不做第三方任意代码热插拔、不做云同步。商店 = 随包内置的**插件目录**（catalog），激活状态只是本地开关。

---

## 1. 现状（改造起点）

| 事实 | 位置 | 对规划的影响 |
| --- | --- | --- |
| 顶栏三张「模块卡」：`HD2 战术终端` / `赛事倒计时` / `备忘录`；`data/games.json` + `hd2/modules/`（`hd2_mod.py`、`events_mod.py`）是后端「模块」 | `web/index.html` `.mod` / `.mods`；`web/js/app.js` `setWidgetModule` / `showView` | 模块概念整体升级为插件：数据模型、前端、文案统一改名（`modules → plugins`） |
| 挂件三层：品牌头 → 模块条（`.wmodbar`）→ 内容（`.widget-stage`：HD2 有左侧 40px 子栏，其余占满） | `web/css/style.css`、`style.css` 末尾 `.wmod*`、`web/css/shell-light.css` | 模块条替换为图标停靠栏；HD2 子栏保留为 **HD2 插件自己的内部导航**，不是母壳能力 |
| 整窗随模块换肤：`body.hd2-theme`；HD2 作用域 `[data-program="hd2"]` 用 `web/css/hd2-legacy.css` 旧黄黑；其余纸白蓝 | `web/js/app.js` `applyModuleTheme`、`style.css` `:root` | 主题由插件清单声明（`theme`），母壳只负责套用；新增 NAA 主题令牌 |
| 设置 `features = {"events": true, "notes": false}`（`features_version` 迁移补丁） | `hd2/config.py` `load_settings` | 换成插件级 `plugins.active` / `plugins.order`；旧键迁移成旧行为 |
| 备忘录目前只有占位页与 `features.notes` 开关，业务代码未写 | `web/index.html` notes 面板、`web/js/app.js` | 「备忘录默认激活」意味着必须先把备忘录 MVP 做出来，否则默认激活的是一个占位页 |
| 赛事倒计时的游戏注册表 `data/games.json`（r6 / lol / ow2…）是**插件内部数据** | `data/games.json`、`hd2/modules/registry.py` | 保留给 events 插件自己用，不再充当全局模块表 |
| 桥接：`window.pywebview.api` + 主动推送 `window.HD2.receive(payload)` / `applyMode` | `app.py` `Bridge`、`web/js/app.js` | 升级为按插件命名空间的 `plugin.call(id, action, payload)` 与 `{type:"plugin", id, data}` 推送；旧桥在过渡期保留 |
| 前端零依赖、原生 HTML/CSS/JS；无构建步骤 | `web/` | 插件前端 = 原生 ES 模块，不引入打包链 |

---

## 2. 术语与原则

- **母壳（shell）**：不属于任何插件。负责窗口、停靠栏、商店、主题容器、通知、设置。
- **插件（plugin）**：可独立启用/停用的功能单元。每个插件同时拥有 **大界面（expanded，1440×900）** 与 **小界面（widget，380×160 内容区约 380×100）**、**图标**、**清单**、**商店元数据**。
- **商店（plugin store）**：母壳内置的一个特殊界面，不是普通插件；入口固定在停靠栏末端（商店图标）与设置面板。
- **激活（active）**：插件出现在停靠栏并运行（后端初始化、会轮询/刷新）。未激活插件不加载、不轮询、不占资源。
- **停靠栏（dock）**：小界面里的一排插件小图标；大界面里同一顺序的图标竖栏。
- **插件清单（manifest）**：`plugins/<id>/plugin.json`，母壳只读它，不读插件源码。

原则：
1. 母壳不认识任何具体插件（不许出现 `if (id === 'hd2')` 之类特判；HD2 的黄色主题、子导航都属于 HD2 插件自己声明的能力）。
2. 一个插件 = 一个文件夹 = 清单 + 图标 + 后端适配器 + 前端视图（大/小）+ 测试。
3. 插件只能写自己的数据目录与 settings 命名空间。
4. 所有插件界面必须能在 380×160 与 1440×900 两种形态下通过自检（§7）。

---

## 3. 插件清单与目录结构（规划）

```
plugins/
  hd2/                     # 绝地潜兵 2 战术终端（原 hd2/ 适配层逐步搬入）
    plugin.json
    icon.svg  icon-active.svg
    backend.py             # 原 hd2/modules/hd2_mod.py 适配为 Plugin 子类
    web/  view.js  view.css  view.html
  events/                  # 赛季倒计时（原赛事倒计时 events_mod + r6/lol/ow2 数据并入）
  notes/                   # 备忘录（默认激活；需补 MVP）
  naa-archive/             # 九类异常处理局档案汇编（新增，见 §8）
    plugin.json
    icon.svg  icon-active.svg
    backend.py
    web/                   # 原生小界面 + 大界面的 web 壳（iframe 指向线上站点；不随包复制站点内容）
    web/  view.js  view.css
data/
  plugins.catalog.json     # 商店目录（或由母壳扫描 plugins/*/plugin.json 汇总，二者择一：扫描优先）
  plugins.example.json     # 备选：内置插件也能远程更新时用
userdata/
  plugins/<id>/            # 每个插件的私有数据（缓存、进度、导入）
  settings.json            # plugins.active / plugins.order
```

`plugin.json` 草案（字段全部可校验）：

```json
{
  "id": "naa-archive",
  "name": "九类异常处理局档案汇编",
  "name_en": "NAA ARCHIVE",
  "version": "1.0.0",
  "api": 1,
  "icon": { "small": "icon.svg", "active": "icon-active.svg", "mono": true },
  "theme": { "key": "naa", "palette": "paper-ink" },
  "store": {
    "listed": true,
    "default_active": false,
    "category": "阅读",
    "summary": "套壳接入在线《九类异常处理局档案汇编》：九类异常、在册卷宗、人员名册与按部门/类别检索。",
    "permissions": ["network"],
    "publisher": "built-in"
  },
  "surfaces": {
    "widget": { "min": [380, 100], "entry": "web/view.js#renderSmall" },
    "expanded": { "min": [1100, 700], "entry": "web/view.js#renderBig" }
  },
  "backend": { "entry": "backend.py", "class": "NaaArchivePlugin", "refresh_interval": 0 },
  "bus": { "inbound": ["archive.state"], "outbound": ["archive.open", "archive.progress"] }
}
```

母壳校验（`api` 不兼容 → 商店标「不兼容」并拒绝激活，不崩溃）：

- 必填：`id`、`name`、`version`、`api`、`icon`、`theme.key`、`store`、`surfaces.widget.entry`、`surfaces.expanded.entry`、`backend`（纯前端插件可 `backend: null`，但 `surfaces` 不可缺）。
- `id` 全局唯一、小写连字符。
- `store.listed === false` 的插件不出现在商店（保留开发调试用）。

---

## 4. 后端插件契约（规划）

新包 `hd2/plugins/`（或 `plugins_sdk/`）：

```python
class PluginBase:
    id: str
    def __init__(self, manifest, services): ...
    # 生命周期
    def activate(self): ...            # 订阅调度、注册桥接动作
    def deactivate(self): ...          # 取消任务、释放资源（窗口隐藏≠停用）
    # 数据
    def bootstrap(self) -> dict: ...   # 推送前端初始状态
    def bootstrap_for(self, surface) -> dict: ...  # widget 可裁剪（只给摘要）
    def small_state(self) -> dict: ... # 小界面专用摘要（可选，默认取 bootstrap）
    # 主动刷新
    def handle(self, action: str, payload: dict) -> object: ...  # 对应 plugin.call(id, action, payload)
    def refresh(self, force=False): ...
```

`services` 注入：`settings`（仅插件命名空间）、`storage`（SQLite 表名带插件前缀或独立文件）、`scheduler`（可取消的任务句柄）、`http`（`hd2.netcache` 限速层）、`push(payload)`（推给前端）、`log`。

桥接：
- 前端调用：`window.pywebview.api.plugin_call(id, action, payload)` → 母壳只路由到已激活插件；
- 主动推送：`window.HD2.receive({type:"plugin", id, data})`（沿用现有 `receive` 入口，`type:"plugin"` 内带插件 id 与事件名），避免每个插件新增一个全局函数；
- 过渡：旧方法（`refresh`、`set_mode`、`toggle_event_watch`、`events_refresh`…）逐个改成薄适配层，稳定后再删；
- 停用一个插件：母壳 `deactivate()`、从 dock 移除；若当前正在显示它 → 切到排序里下一个激活插件；若全停 → 显示「未激活任何插件」+ 商店入口；
- 激活：重新 `activate()` + `bootstrap()`，图标加入 dock 末尾（或 `order` 中已有位置）。
- **迁移**：`features.events/hd2/notes` 与当前 `APP.widgetModule` → 首次启动一次性写入 `plugins.active`/`plugins.order`（老用户保持原激活集合，不丢功能）；全新安装 → `active = ["notes"]`、`order = ["notes"]`（备忘录默认激活；其余插件在商店里呈现为未激活）。以后把 `features` 键只留兼容读取。

---

## 5. 设置与持久化（规划）

`userdata/settings.json` 新增：

```json
"plugins": {
  "active": ["notes"],
  "order": ["notes", "hd2", "events", "naa-archive"],
  "last_selected": "notes",
  "seen_version": 3
}
```

- `active`：已激活 id 集合；`order`：全部插件（含未激活）的固定顺序，拖动排序改它；新装插件追加末尾。
- 默认值：全新安装 `active=["notes"]`；`order=["notes","hd2","events","naa-archive"]`。
- `last_selected`：小/大界面上次停留的插件（现有 `widgetModule` 兼容字段被它取代）。
- 失效 id、不兼容插件在读取时清理并记录日志。
- 旧 `features.notes` 语义 = `"notes" in active`（默认 true 后原来的占位页变为默认可见，所以备忘录 MVP 是前置条件）。

---

## 6. 界面规划

### 6.1 小界面（380×160 挂件）

```
┌──────────────────────────────────────────────┐
│ 〔徽记〕 司令终端          ● LIVE  ↻  ⚙  ⛶  ✕ │  品牌头 29px（不变）
├──────────────────────────────────────────────┤
│ [笔记] [HD2] [赛事] [NAA] [＋商店]            │  ★ 插件停靠栏 ≈26px：小图标 + 激活高亮 + 可拖动
├──────────────────────────────────────────────┤
│            当前插件的「小界面」内容区           │  约 380×100
└──────────────────────────────────────────────┘
```

- **停靠栏**：替代现有 `.wmodbar` 三段文字卡；每项 = 22–24px 单色 SVG 图标（`currentColor` 跟随主题）+ `title` 悬停全名；激活项用 2px 下划线/底色块；**点击**切到插件，**按住拖动**排序（阈值 6px，避免误触点击）。顺序变化即时显示插入指示线，松手保存 `plugins.order` 并推送给大界面。
- 图标来源：`plugins/<id>/icon.svg`（每个插件自带）；商店图标由母壳提供（固定末尾，不参与排序）。
- 图标过多：横向滚动（滚轮/触控板/边缘渐隐箭头），不换行；支持键盘 `Alt+←/→` 在已激活插件间切换与 `Alt+Shift+←/→` 移动当前插件顺序（无障碍替代）。
- 激活数为 0：停靠栏只显示商店图标 + 内容区提示。
- 当前插件的「小界面」由插件 `renderSmall` 提供，只能使用摘要数据（`small_state`）：例如
  - HD2：保留现有 MO / 时钟两个小页（内容与操作不变，去掉 HD2 自己的子栏改由插件内小切换或保持现子栏）
  - 赛事：单条下一场倒计时（现有）
  - 备忘录：最近提醒 / 待办数
  - NAA：原生「档案速览签」——在册统计 + 今日卷宗 + 九类异常短签（全文见 §8.3）
- 停靠栏与品牌头之外的尺寸、圆角、主题字体都沿用现有 `.widget-*` 样式；小界面必须零横向溢出（`scrollWidth <= clientWidth`）。

### 6.2 大界面（1440×900 指挥台）

- 顶栏现有的三张「模块卡」改为**插件图标竖栏**（左侧 48px，图标 26px，激活高亮、可拖动排序，顺序与挂件同源），或顶栏内图标条——二选一，**推荐左侧竖栏**：给插件内容区让出整宽，HD2 四个页面与 NAA 阅读器都受益。
- 大界面内容区渲染当前插件的 `renderBig`；插件内部导航（HD2 的 战况/银河图/情报/时钟）完全归插件自己。
- 停用/切换/商店入口与挂件一致；`MINI`、`×`、`设置`、`刷新` 仍由母壳负责。
- 尺寸契约：1440×900 基准，最小 1100×700 不溢出、不遮挡；长列表在插件内容区内部滚动。

### 6.3 插件商店（新界面）

- 入口：停靠栏末尾的商店图标、设置面板里的「插件商店」按钮、0 激活时的空状态按钮。
- 形态：大界面为全屏面板；小界面点商店图标 → 自动展开指挥台并打开商店（小窗放不下列表，这是明确约定）。
- 列表卡：图标 + 名称（中/英）+ 版本 + 分类 + 一句话简介 + 权限/联网标记 + **启用/停用开关** + 大/小界面就绪徽章（`大 ✓ 小 ✓`）。
- 分组：`默认启用` / `已激活` / `可启用`；顶部搜索框；底部「顺序在挂件里拖动图标调整」。
- 激活开关落盘 `plugins.active`，立即生效（无需重启）；不可用插件（`api` 不兼容、清单缺失）灰显并说明原因。
- 商店内不提供卸载（内置插件随应用更新）；后续可加「插件更新」按钮与远程 catalog，本期不做。

### 6.4 拖动排序细节

- 用 **Pointer Events** 自实现（`pointerdown` → 阈值后 `setPointerCapture` → `pointermove` 算落点索引 → `pointerup` 提交），不用 HTML5 DnD（WebView2 里拖影与触控体验差）。鼠标与触控板通用。
- 状态：`dragId`、`dropIndex`；插入指示用 CSS `::before` 竖线；拖动阈值 6px；超时 200ms 内抬手 = 点击。
- 提交：写 `settings.plugins.order`（把全部 id 的数组重排）；若顺序变了，大/小两处同步重绘；不改变 `active`。
- 落盘节流：一次拖动只写一次；失败回滚顺序并 toast。
- 无障碍/键盘：`Alt+Shift+←/→` 移动当前插件一格，`Alt+←/→` 切换插件。

### 6.5 主题

- 母壳根据当前插件清单的 `theme.key` 给 `document.body.dataset.pluginTheme` 赋值；母壳基础令牌在 `:root`，插件主题在 `[data-plugin-theme="…"]` 下覆写。
- HD2 → `hd2`（沿用 12-01 前黄黑作用域）；赛事/备忘录 → `paper`（现有纸白蓝）；NAA → `naa`（按站点取色，§8.4）。
- 主题切换作用于整个窗口（保留「不出现上下两块不同配色」的既有决定）；`applyModuleTheme` 更名 `applyPluginTheme`，特判 `id === 'hd2'` 改为读清单主题。

---

## 7. 插件制作标准（v1，写入仓库规范）

> 任何想「被加入插件商店」的插件必须全部满足；`memory/tools/static_check.py` 增加对应自动检查，CI/本地跑不过不得合并。

### 7.1 必备交付物

| # | 项 | 要求 |
| --- | --- | --- |
| 1 | 清单 | `plugins/<id>/plugin.json` 通过 `validate_manifest()`；`api` 为当前支持版本；`id` 唯一 |
| 2 | 图标 | `icon.svg`（24×24 `viewBox`，单色 `currentColor`，无外链/字体依赖；提供 `icon-active.svg` 可选）；小图标在 16/22/24px 下可辨认；另备 64px PNG 用于商店卡 |
| 3 | 小界面 | `renderSmall` 在 380×100 内容区可用；只用 `small_state()` 摘要；不出现横向溢出；不依赖悬停才有核心信息。**套壳网页插件也必须设计独立的小界面**，不允许直接把网页缩进 380×100 |
| 4 | 大界面 | `renderBig` 在 1440×900 与 ≥1100×700 下可用；长内容插件内部滚动；无 `position:fixed` 覆盖母壳顶栏/停靠栏。套壳网页插件可用 iframe（见 §7.5），但必须有加载态、失败重试与外链兜底 |
| 5 | 主题 | 声明 `theme.key`；所有颜色走主题变量，不写死不属于自己主题的色值 |
| 6 | 商店元数据 | `store.listed/default_active/category/summary/permissions/publisher` 完整；简介 ≤ 60 字；有版本号（语义化） |
| 7 | 数据与刷新 | 有 `bootstrap` / `small_state`；网络失败/缓存态明确标注（`OFFLINE/CACHE/离线` 等）；刷新策略（手动 + 调度间隔）在清单或文档写明；只写 `userdata/plugins/<id>/` 与自己的 settings 键 |
| 8 | 禁用安全 | `deactivate()` 后不再有定时任务/推送；`handle()` 在停用后返回 `{"ok":false,"error":"inactive"}` |
| 9 | 测试 | 清单校验、`bootstrap` 冒烟、`small_state` 冒烟、停用/启用往返；前端至少静态检查存在大/小渲染入口与带作用域的 CSS |
| 10 | 文档 | README 插件表加一行；本插件 `README.md` 写明数据来源/联网/隐私；截图：大界面 + 小界面各一张 |

### 7.2 前端插件接口（原生 ES 模块）

```js
// plugins/<id>/web/view.js
export default {
  async renderSmall(el, ctx) { /* el: 380×100 内容容器; ctx: {state, push, call, compact:true} */ },
  async renderBig(el, ctx)   { /* el: 大界面内容容器; ctx: {state, push, call, compact:false} */ },
  update(state) { /* 真实数据到达时的局部刷新；不要整块重建丢焦点 */ },
  destroy() { /* 解绑定时器/事件/观察者 */ },
};
```

- `ctx.call(action, payload)` → `plugin_call(id, action, payload)`；`ctx.on(type, fn)` 订阅 `{type:"plugin", id, type}`；
- 样式只写 `[data-plugin="<id>"] …` 作用域；
- 加载：母壳 `import("./plugins/<id>/web/view.js")` 动态加载（原生 ESM，无打包）；
- 停用：从 DOM 移除并 `destroy()`。

### 7.3 后端插件接口

见 §4；继承 `PluginBase`，仅 `hd2/plugins/` 导入允许；清单 `backend.class` 指向类名，`backend.entry` 指向模块文件。

### 7.4 自检清单（static_check 增补项）

- 每个 `plugins/*/plugin.json`：字段齐备、`api` 兼容、`icon` 文件存在且 `<svg` 带 `viewBox="0 0 24 24"`、`surfaces.*.entry` 文件存在且导出 `renderSmall` / `renderBig`；
- 前端不出现按 id 特判的母壳分支（grep `=== 'hd2'` 等，迁移完成后）；
- `web/index.html` 的 `?v=` 与构建号一致（沿用现规则）；
- 新增 `tests/test_plugins.py`：manifest 校验、激活/停用、排序/迁移。

### 7.5 插件形态：原生型 / 套壳网页型（web-plugin）

| 形态 | 大界面 | 小界面 | 例子 |
| --- | --- | --- | --- |
| **原生型** | `renderBig` 原生 DOM | `renderSmall` 原生 DOM | HD2、赛季倒计时、备忘录 |
| **套壳网页型** | `<iframe>` 承载外部/在线网页（`surfaces.expanded = {type:"web", url}`） | **必须另行设计原生小界面**（`renderSmall`），不把网页缩小硬塞 | NAA 档案 |
| 混合型 | iframe 为主，母壳只加标题/重试条 | 原生速览 | 同 NAA |

套壳网页插件的额外规则：

1. 清单写 `surfaces.expanded.type = "web"`、`url`（https）、`sandbox`（允许的能力列表），并声明 `small.type = "native"`；`api` 校验同时检查 URL 与内嵌权限。
2. 大界面外框由母壳负责：标题行 + `↻ 重新载入` + `在浏览器打开 ↗`；iframe 占满内容区，`border:0`；加载中用骨架/进度条，失败（`load` 超时或 `error`）显示阻塞层「档案未能调取，检查网络后重试」+ 重试/外链，不允许白屏或卡死母壳。
3. 套壳页内的交互、存储（`localStorage` / Cookie）属于**该页面的源**，母壳不得读取、注入或依赖其内部状态；插件要展示在挂件/大界面壳层的摘要，必须由**插件后端**独立在线获取数据（API / 公开索引文件 / 解析页面），或在清单里把摘要降级为静态说明。
4. 小界面必须重新设计为原生速览界面：只使用摘要数据（`small_state()`），显示加载/离线/数据过期态；不得直接缩放在线网页，不得依赖跨域页面内的状态（例如「继续阅读进度」在跨域 iframe 里母壳读不到，就不能写进小界面，除非上游站点提供 `postMessage` 协议或同源数据接口）。
5. 更新方式 = 直接加载线上 URL（始终最新）；只有需要固定版本/离线容灾时才考虑随包快照，本期不做。
6. 安全与合规：只嵌入以 https 提供的可信站点；`sandbox` 至少 `allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads`（按站点实际需要增删，不开 `allow-top-navigation`）；外链在系统浏览器打开；保留站点原署名/版权声明。

---

## 8. 新插件设计：九类异常处理局档案汇编（`naa-archive` · 套壳网页型）

### 8.1 来源、版权与形态

- 上游：<https://i-say-wuyun.github.io/NAA-site/> —— 用户本人著作并授权封装，无侵权风险。
- **形态：套壳网页（web-plugin），不做离线打包**。大界面直接加载线上站点（始终是最新内容与最新交互）；小界面是母壳原生的「档案速览签」，按 §8.3 重新设计。
- 站点自带的「原创性声明 / 本文为原创虚构作品，作者保留正文全部著作权，未经授权请勿转载」等声明随页面原样显示；插件「关于」与 README 额外标注内容来源与版权归属。

### 8.2 站点内容与交互盘点（实测 2026-12-18）

| 区块 | 内容/交互 |
| --- | --- |
| 顶部 | 标题「九类异常处理局 · 档案汇编」、统计「在册卷宗 / 在册人员 / 异常类别」、导航：总则·编例·读法 / 在册卷宗 / 在册人员 / 原创性声明 |
| 总则 / 编例与读法 | 四页说明；**九类异常**：传播种、超越种、生物种、拟人种、附着种、光阴种、位面种、灾害种、概念种 |
| 在册卷宗 | 卡片流：卷名、摘要、归档日期、字数、分类、在册人员；筛选（分类 / 部门 / 标题、地点、人员 / 记述员 / 关键词…）与排序（倒序·最新在前 / 正序·最早在前，依归档日期同日依卷号）；搜索；「未分类」「未加筛选，显示全部」「无符合条件的卷宗，放宽筛选项后再试」空态 |
| 阅读进度 | 「已读到底 / 刚开头 / 继续阅读 / 清除续读记录」；每卷记录读到哪里，可「接上次读到的地方」或「从头读」 |
| 卷宗阅读器 | 全屏/覆盖式阅读层：卷宗全文、上一篇/下一卷/重新调取、退出阅读、复制本卷链接、分享本卷、归档印章 `已归档 ARCHIVED`、「正文调取中 / 取不到重试」状态、返回后恢复滚动位置（按站点实现） |
| 在册人员 | 九局在册人员与平民名册；按编制·部门（调查部 / 执行部 / 信息部 / 工程部 / 医疗部 / 外勤队）筛；每人「名下卷宗」列表与「点方块展开，其人名下篇名自成一云」的云图；部门级/科、组、队附记；「该范围内暂无在册人员」空态 |
| 分类/人员云 | 分类方块 → 展开该类别名下篇名云；点标题进入卷宗 |
| 其它 | 回到顶部；「链接已复制」提示；页面为 Vite SPA，相对路径资源 `./assets/index-*.js`（约 187 KB）+ `./assets/index-*.css`（约 58 KB）；标题与摘要来自 `./secure/index.enc.json`（约 18 KB，客户端解密 + gzip 解压，v3 / iter 60000）；正文/人员/编制原始内容在仓库 `content/volumes/`、`content/people/`、`content/org/` |

### 8.3 两个界面

#### 大界面（1440×900）= 套壳在线整站

- 插件内容区放置 `<iframe src="https://i-say-wuyun.github.io/NAA-site/" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads">`，占满内容区，圆角/边框与母壳一致，`border:0`。
- 母壳只负责一层很薄的外框：标题行「九类异常处理局档案汇编 // NAA ARCHIVE」+ 右侧 `↻ 重新载入`、`在浏览器打开 ↗`；若 8 秒内未加载完成或 `error` → 阻塞层「档案未能调取 · 检查网络后重试」+ 两个按钮（重试 / 浏览器打开）。加载中显示骨架。
- **站内全部交互原样保留**：筛选、搜索、阅读器、上下卷、复制链接、分享、阅读进度、人员云图、原创性声明；母壳**不注入站点、不改站点 DOM、不读站点存储**。
- 断网/站点不可达：大界面显示上述失败层，不显示假内容；插件本身不缓存正文，不做离线。

#### 小界面（380×100）= 重新设计为原生「档案速览签」（在线摘要）

> 上一版规划的「继续阅读 + 进度条」已废弃：站点是跨域 iframe，母壳读不到站点 `localStorage` 里的阅读进度。新小界面只展示**插件后端能独立在线取得的公开摘要**，不依赖站点内部状态。

```
┌────────────────────────────────────────────────┐
│ ▣ 九类异常处理局           档案速览 · ONLINE  ⟳ │  ← 标识 + 数据状态（ONLINE / 拉取中 / 离线）
│ 在册 12 卷 · 9 类 · 42 人      今日卷宗 03-07 → │  ← 统计 + 今日卷宗（按日期取一篇，点它进大界面）
│ [传播][超越][生物][拟人][附着] →   [进入档案 →]  │  ← 九类异常短签（两行/横滑），点任意短签进大界面
└────────────────────────────────────────────────┘
```

- **信息层级（高 100px 内三行）**
  1. 标识行：小徽记 + 「九类异常处理局」+ 右侧状态字（`ONLINE` 绿点 / `拉取中…` / `离线 · 显示上次速览`）+ 刷新小按钮。
  2. 数据行：`在册 N 卷 · 9 类 · N 人`（来自摘要）+ 右侧「今日卷宗：<卷名> →」（按本地日期从卷宗目录里确定性选一篇；点它 → 大界面并尽量用站点深链打开该卷）。
  3. 类别行：九类异常短签（`传播/超越/生物/拟人/附着/光阴/位面/灾害/概念`，用站点主题的墨/纸/印章色区分），点某短签 → 打开大界面并优先用站点深链定位到该类别；若站点暂不支持深链，则只打开大界面（不模拟点击、不篡改站点）。
- **数据从哪来（小界面摘要 = 插件后端在线获取）**
  - 首选：插件后端 `NaaArchivePlugin` 用 `hd2.netcache` 在线拉取 `https://i-say-wuyun.github.io/NAA-site/secure/index.enc.json`，复刻站点公开的客户端解密（参数见站点 JS：`v=3`、gzip、`iter=60000`、PBKDF2 + AES-GCM、密钥内嵌于站点前端）后得到索引 JSON，取出统计、九类名称/计数、卷宗目录（标题、分类、日期）。不下载/不保存正文。
  - 可选上游配合（更省心，不阻塞）：上游 NAA-site 构建时同时输出一份**未加密、仅含元数据**的 `meta.json`（统计 + 九类 + 卷宗目录，不含正文），后端优先读它；或上游提供 `postMessage` 把阅读进度给父页（本期不要求）。
  - 刷新：插件激活期间每 30 分钟后台拉一次 + 手动 `⟳`；成功则覆盖内存与 `userdata/plugins/naa-archive/summary.json` 快照（仅摘要，标注时间戳）；失败显示 `离线 · 显示上次速览` 或「档案未能调取 · 点击重试」，**小界面不因离线而消失**。
- **交互约定**：点短签 = 打开大界面并带 `category` 请求（深链支持时定位）；点「今日卷宗」= 打开大界面并带 `volume` 请求；点标识行/「进入档案」= 打开大界面首页。小界面内**不阅读正文**——380×100 不承载阅读器，阅读始终在大界面 iframe 中；这是「大界面承载网页、小界面做速览入口」的分工，不是降级占位。
- **主题**：`theme.key = "naa"` 只作用于小界面卡与停靠栏图标（取站点同款纸墨/印章色），大界面 iframe 内部用站点自身样式不受母壳主题影响；iframe 外围用母壳纸白/墨色窄边框即可。

### 8.4 薄壳细节与失败处理

- 加载时序：插件激活 → 小界面先显示 `拉取中…` → 后端摘要到达（或超时 8s）→ 显示数据或离线态；大界面首次打开 iframe 显示骨架，`load` 事件后撤掉；不阻塞母壳停靠栏操作。
- `重新载入`：把 iframe `src` 重新赋值（加 `?_r=<ts>` 规避缓存）并重新触发加载态；不影响其他插件与母壳状态。
- `在浏览器打开 ↗`：`window.open(url, "_blank")`，交给系统默认浏览器（站点本身可用浏览器独立使用）。
- 站点若改版导致摘要解析失败：小界面显示「速览数据暂不可用 · 仍可进入档案」，大界面 iframe 照常可用；后端解析器只做防御性读取、失败不崩。
- 不保留离线站点副本、不随包复制站点资源、不下载正文；只有约 1 KB 的摘要快照用于离线时显示小界面。

### 8.5 商店元数据

```json
{
  "id": "naa-archive",
  "name": "九类异常处理局档案汇编",
  "name_en": "NAA ARCHIVE",
  "version": "1.0.0",
  "api": 1,
  "theme": { "key": "naa", "palette": "paper-ink" },
  "surfaces": {
    "expanded": { "type": "web", "url": "https://i-say-wuyun.github.io/NAA-site/", "sandbox": "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads" },
    "widget": { "type": "native", "entry": "web/view.js#renderSmall" }
  },
  "store": {
    "listed": true,
    "default_active": false,
    "category": "阅读",
    "summary": "套壳接入在线《九类异常处理局档案汇编》：九类异常、在册卷宗、人员名册与按部门/类别检索；小界面速览在册统计与今日卷宗。",
    "permissions": ["network"]
  }
}
```

- 权限标注：`network`（在线拉取站点与摘要）、站点自身在其源内使用 `localStorage` 保存阅读进度（属于站点，不是插件权限）。
- 分类「阅读」、默认不激活。

**验收**：联网状态下 → 小界面显示真实统计/九类短签/今日卷宗；点短签或今日卷宗进入大界面 NAA；大界面显示完整在线站点且筛选/阅读/进度/云图可用。断网 → 小界面显示离线态（有快照则显示旧速览并标注），大界面显示失败层 + 重试/浏览器打开；`docs/screenshot-naa-big.png`、`docs/screenshot-naa-small.png` 入库。

---

## 9. 数据迁移与兼容

1. 新增 `plugins.active/order/last_selected`；读取时若缺省执行迁移：老用户 → 当前三个模块（hd2、events、notes）保持当前开关状态（`notes` 仍为关时维持关，避免突然出现占位页）；全新安装 → `["notes"]`。
2. 旧 `features` 键与旧 `widgetModule`/`view` 字段保留只读兼容一个版本，随后删除。
3. 旧桥接方法保留薄包装（`refresh` → `plugin_call("hd2","refresh")` 等），前端完成迁移后删除。
4. `data/games.json` 保留为 events 插件内部注册表；`hd2/modules/` 的基类与注册表改名 `hd2/plugins/`，迁移期间保留 re-export 防导入断裂。
5. 备份/恢复：插件私有数据在 `userdata/plugins/<id>/`，随 `userdata` 一起搬走。

---

## 10. 分期与验收

| 阶段 | 内容 | 验收 |
| --- | --- | --- |
| **P0 母壳地基** | 清单 schema + 校验器、插件注册表/生命周期、`plugin_call`/`plugin` 推送、settings 迁移、默认激活规则 | 单测：清单校验、启停往返、迁移；旧功能不回归 |
| **P1 界面** | 挂件停靠栏（图标+点击切换+拖动排序）、大界面插件竖栏、插件商店（开关/搜索/徽章）、主题改由清单驱动 | 380×160 与 1440×900 截图；拖动排序持久化；商店启停即时生效；0 激活空态 |
| **P2 现有插件迁移** | HD2 → `plugins/hd2`（含子导航/黄黑主题）；赛事 → `plugins/events`；备忘录补 MVP（清单/提醒/到期倒计时）→ `plugins/notes`（默认激活） | 现有功能逐项回归（地图/情报/时钟/赛事关注/提醒）；HD2 小界面保留 MO/时钟 |
| **P3 新插件 NAA（套壳网页型）** | 大界面 iframe 加载线上站点（加载态/失败层/重载/外链）；后端在线取摘要（解密索引或上游 meta.json）；小界面原生速览签（统计/今日卷宗/九类短签）；`theme.key=naa`；版权标注 | 联网全链路可用；断网小界面离线态与大界面失败层正常；小/大截图；站点改版不崩 |
| **P4 标准与文档** | `static_check` 增补 §7.4；插件开发模板 `plugins/_template/`；README/HANDOVER 更新；发布 3.0 | `python -m unittest` 全绿；`static_check` 全绿；商店能列出并激活 4 个插件 |

估算（供排期参考）：P0 1 天、P1 1.5 天、P2 1.5–2 天（备忘录 MVP 另计）、P3 1 天、P4 0.5 天。开工顺序建议 P0 → P1 → 用 NAA（套壳网页型，大界面 iframe 最简单）做首个接入验证 → 再迁 HD2/赛事/备忘录，避免一次性大重构。

---

## 11. 风险与待确认

1. **备忘录 MVP 缺失**：默认激活它 → 必须在 3.0 里补齐最小功能（清单 + 截止倒计时 + 到期提示），否则默认界面是占位页。范围待产品确认。
2. **NAA 小界面的数据来源**：站点内容在客户端解密、跨域 iframe 不可读；后端需复刻站点解密（或请上游额外输出 `meta.json`）；站点改版时解析可能失效 → 小界面有「速览暂不可用」降级，不影响大界面。
3. **NAA 小界面不是缩小的网页**：大界面在线整站、小界面原生「档案速览签」；正文阅读只在大界面进行（380×100 放不下阅读器）。
4. **NAA 深链**：点短签/今日卷宗想直达类别或卷宗，需要站点支持 URL 参数（`?category=` / `?volume=`）；未支持时只打开大界面首页，不模拟点击站点。
5. **拖动排序与点击冲突**：指针阈值 + 5px 抖动容差；需实测 WebView2 中 `setPointerCapture` 行为。
6. **主题特判清理**：现有 `body.hd2-theme`、`[data-program="hd2"]` 散布在 `style.css`/`shell-light.css`/`app.js`；改成清单驱动时保留旧的 `hd2-legacy.css` 生成链路，不改视觉。
7. **远程商店/卸载/第三方插件**不在本期；清单里的 `publisher` 仅作展示。
8. **多插件后台定时任务**：由 `services.scheduler` 统一登记，停用即取消；`events` 现有 30 分钟调度、`hd2` 轮询需搬进各自 `activate()`，避免停用后仍轮询。
