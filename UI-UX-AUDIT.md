# Resumify UI/UX 全面审计

- 审计日期：2026-11-23
- 审计对象：Resumify（`http://localhost:5173/`，git HEAD `4046571`）
- 审计方式：ego-browser 实机操作 + axe-core 4.10.2 + 源码核查
- 覆盖范围：1440 / 1366 / 1280 / 1024 / 900 / 834 / 800 / 769 / 768 / 390 / 375 / 320 宽度；桌面、平板、移动；内容编辑、排版、模板切换、表单增删改、排序、缩放、预览内联编辑、头像裁切、JSON 导入导出、PDF 导出、Toast、空/长内容与多页场景。
- 本报告只记录问题与建议，**未修改任何产品源码**；审计后 `git status` 干净，仅新增本报告文件。

## 一、总体结论

整体视觉方向是成立的：暖米色编辑面板、珊瑚主色、深色预览区形成了清晰的工作台分层；Cormorant 字标与 Inter 正文的组合有辨识度；卡片、按钮、输入框的圆角与间距基本遵循 `DESIGN.md`。编辑、实时预览、模板切换、自动保存、JSON 备份和 PDF 导出主流程都能走通。

但当前版本的体验问题集中在四个系统性区域，建议在继续打磨视觉前优先处理：

1. **多页双栏模板会生成空白侧栏**，属于最终简历产出错误，优先级最高。
2. **769–1273px 的中间宽度没有可用布局**：平板工具栏崩坏，1024 初始预览左侧内容不可达。
3. **移动端预览缩到 40–43%，且没有任何放大入口**，手机上无法检查简历细节。
4. **表单与键盘可访问性存在系统缺口**：40 个动态字段没有标签关联，条目卡键盘操作被父级拦截，头像移除按钮不可见且键盘会打开文件选择器。

## 二、优先级清单

| ID | 级别 | 问题 | 用户影响 |
|---|---|---|---|
| P0-1 | 阻断 | modern / sidebar 多页时每页强制生成侧栏，第 2 页起出现空白色块侧栏 | 多页简历排版被压窄，导出的 PDF 也带空白侧栏 |
| P1-1 | 高 | 769–1023px 无平板布局，800px 时状态文字竖排、A4 被裁；769–799px 点“适应屏幕”仍裁切 | 平板/小笔记本几乎无法预览简历 |
| P1-2 | 高 | 1024–1273px 初始 100% 时 A4 左侧被裁，且横向滚动无法到达 | 打开页面即看不到简历左侧，必须手动点适应屏幕 |
| P1-3 | 高 | 移动预览 40–43%，缩放控件全部隐藏 | 手机无法阅读/检查简历内容 |
| P1-4 | 高 | 40 个动态列表字段全部无 label 关联；8 个输入完全无可访问名称 | 屏幕阅读器无法填写工作经历、教育、项目、技能 |
| P1-5 | 高 | 条目卡头内嵌按钮，键盘 Enter 被 `CollapseHeader` 拦截；头像移除按钮 hover 才可见且键盘会打开文件选择器 | 键盘用户无法删除/移动条目，触屏用户可能误删头像 |
| P1-6 | 高 | 多组文字对比度低于 4.5:1，最低约 1.8:1 | 低视力用户难以阅读主 CTA、字段标签、页数、栏位标记 |
| P1-7 | 高 | 删除条目/清空头像无确认、无撤销 | 误操作直接丢内容，只能靠之前的 JSON 备份恢复 |
| P1-8 | 高 | PDF 由 html2canvas 截图生成，纯位图、无文字层 | ATS/招聘系统可能无法解析，文字不可选中、不可搜索 |
| P2-1 | 中 | 默认数据下 elegant / creative 第 2 页只有约 60px 技能标签，90% 空白 | 默认体验就出现“孤页”，显得排版未完成 |
| P2-2 | 中 | 大量触控目标 18–23px；移动 header 按钮 36px | 触屏误触，低于 DESIGN 的 40px 与 WCAG 的 24px 下限 |
| P2-3 | 中 | 模板、主题色、栏位、形状、适应屏幕等选中态无 `aria-pressed` | 屏幕阅读器听不出当前选择 |
| P2-4 | 中 | “保存数据”实际是下载 JSON；移动端两个相邻图标无可见文字 | 与自动保存语义混淆，移动端无法区分备份/导出 |
| P2-5 | 中 | 同步状态恒为绿色“实时同步中”，保存失败后仍为绿色 | 用户误以为改动已保存 |
| P2-6 | 中 | 头像 URL 输入框直接显示完整 base64 data URL | 噪声大、难编辑，暴露实现细节 |
| P2-7 | 中 | 字体下拉截断；`font-serif` 的拉丁字符实际是 sans-serif Outfit | 选项不可读，字体命名误导 |
| P2-8 | 中 | Tabs 缺 id / `aria-labelledby`，两个 tab 都可 Tab，无方向键 | 键盘/读屏的 tab 交互不符合常见模式 |
| P2-9 | 中 | 预览滚动区不可键盘聚焦；无 skip link，移动导航在 50 个表单控件之后 | 键盘用户难以进入预览/切换视图 |
| P2-10 | 中 | 裁剪弹窗关闭后焦点丢到 body；标题为 h3 跳级 | 键盘用户失去操作位置，读屏标题结构异常 |
| P2-11 | 中 | 长文本按字符/标点切分，续页可能从段落中间开始 | 多页阅读不自然，需人工调整 |
| P3-1 | 低 | 焦点环使用浏览器默认样式，部分 `div role=button` 出现 UA 蓝色环 | 与品牌视觉不一致 |
| P3-2 | 低 | Toast 固定 3.2s，错误信息无法停留；关闭按钮约 20px | 错误提示阅读时间不足 |
| P3-3 | 低 | `height: 100vh` 而非 `100dvh`，移动端浏览器地址栏可能造成底部遮挡 | iOS/移动浏览器边缘体验 |
| P3-4 | 低 | 图片 alt “Avatar preview / Crop target” 未本地化；“排版与板块”与“模块顺序与显示”用词不一致 | 细节不统一 |
| P3-5 | 低 | 裁剪弹窗文案“支持鼠标拖拽平移、滚轮缩放”不适用于触屏 | 移动端引导不准确 |

## 三、详细发现

### 3.1 多页双栏模板的空白侧栏（P0-1）

**现象**：把自我评价扩到多页后，`modern` 第 2 页仍保留右侧 `.side-col`（约 215px 宽，带渐变背景、边框和内边距），但内部完全没有内容；`sidebar` 第 2 页则保留左侧 30% 宽的空侧栏，正文被挤到右侧。

**证据**：
- `modern` 长摘要生成 2 页时，第 2 页 `.side-col` 宽度 215.2px、`innerText` 为空；`.main-col` 只有 516.5px。
- 第 2 页截图：[modern-long-p2-check.png](/tmp/modern-long-p2-check.png)
- `sidebar` 长摘要截图：[sidebar-long-page2.png](/tmp/sidebar-long-page2.png)

**根因**：
- [`src/utils/pagination.js:567`](src/utils/pagination.js#L567) 的 `paginateComplexLayout` 在每一页都拼接 `columnsHTML`，即使该页 `sideContent` 为空。
- [`src/utils/pagination.js:616-618`](src/utils/pagination.js#L616-L618) 无条件输出带类名的列容器。
- [`src/styles/template-modern.css:110`](src/styles/template-modern.css#L110) 的 `.side-col` 和 [`src/styles/template-elegant-sidebar.css:237`](src/styles/template-elegant-sidebar.css#L237) 的 `.sidebar-col` 都有背景/边框/固定宽度，空内容也照样绘制。

**建议**：仅在该页存在侧栏 section 或第 1 页静态侧栏内容时渲染侧栏容器；续页无侧栏内容时让主栏占满整行。需要同时调整 `.main-col` 的宽度/网格定义，避免仅靠空 div 占位。

### 3.2 平板与小笔记本断点（P1-1）

**现象**：只有 `@media (max-width: 768px)` 一档；769px 起直接进入 480px 固定编辑器 + 剩余宽度预览的桌面布局。

| 视口 | 预览宽度 | 结果 |
|---|---:|---|
| 769×900 | 289px | `.status-indicator` 被压成 28.5×90px，纵向溢出工具栏；A4 794px 被裁；点“适应屏幕”后 40% 下限仍只能到 317.5px，仍大于 289px，**仍裁切** |
| 800×900 | 320px | 工具栏状态文字竖排，A4 100% 时被裁；截图 [width800-fresh.png](/tmp/width800-fresh.png) |
| 834×1112 | 354px | 状态文字折成 50×54px 三行；A4 100% 被裁 |
| 900×900 | 420px | 工具栏恢复正常，但 A4 100% 仍被裁 |
| 1024×768 | 544px | 100% 时 A4 左侧 125px 不可见；fit 后才 62% |

**根因**：
- [`src/styles/responsive.css`](src/styles/responsive.css) 没有 769–1024 区间规则。
- [`src/constants/defaultState.js:10`](src/constants/defaultState.js#L10) `ZOOM_MIN = 0.4`；769–799px 的预览宽度小于 794×0.4=317.6px，fit 也无法真正适应。
- 480px 固定编辑面板在 769–1024px 占走 47–62% 宽度。

**建议**：
- 增加 769–1100px 的平板布局：编辑器改为 380–420px 或可折叠抽屉，预览工具栏隐藏状态文字、只留页数与导出。
- 或在该区间将编辑器与预览改为可切换单列，而不是硬塞双栏。
- `fit` 下限降到 0.3 或对窄预览启用横向滚动/缩放提示。

### 3.3 1024–1273px 初始 A4 左侧被裁（P1-2）

**现象**：1024×768 初始 100% 时 `.resume-page` 的 x 为 355–1149，而 preview 可视区是 480–1024；左侧 125px 永远不可见。`.preview-container` 的 `scrollWidth=709`、`clientWidth=544`，向右滚到最大后 pageLeft 反而变成 190，左侧越滚越不可达。

**根因**：
- [`src/components/preview/ResumeContainer.jsx:61`](src/components/preview/ResumeContainer.jsx#L61) 使用 `wrapper.clientWidth - 48` 计算 fit 宽度，但 `.preview-container` 左右各有 40px padding（[`src/styles/base.css:1289`](src/styles/base.css#L1289)），实际内容宽度少了 32px。
- `.preview-container` 用 flex 居中；当纸张宽于内容区时，负的左溢出不会被计入 scrollWidth，导致左侧不可达。
- 初始 `zoom=1.0` 固定，不会根据预览宽度自动 fit。

**建议**：
- 用 `clientWidth - paddingLeft - paddingRight` 计算 fit；或给纸张容器 `margin: auto` + `min-width: 0`，避免 flex 居中产生负溢出。
- 初始进入时若 `794 > previewContentWidth` 自动 fit，或在 1024–1280 默认 fit。
- 在 1280×800 目前 100% 只剩约 3px 边距（[layout-1280.png](/tmp/layout-1280.png)），也建议默认 fit 留出呼吸空间。

### 3.4 移动端预览不可读（P1-3）

**现象**：
- 390×844 进入“预览简历”时 fit 到 43%，`.resume-page` 约 341px 宽；320×568 fit 到 40%，约 317.5px 宽。正文实际字号约 5px，无法阅读。
- `.toolbar-right` 在 ≤768px 整体 `display:none`，`#zoom-value`、`#btn-zoom-in`、`#btn-fit-screen` 的 `offsetWidth=0`，应用内没有任何放大入口。
- `handleMobileSwitch('preview')` 还会强制 `setFitScreen(true)`，用户连“100% 查看局部”的机会都没有。

**证据**：[mobile-preview-320-final.png](/tmp/mobile-preview-320-final.png)、[mobile-preview-390-late.png](/tmp/mobile-preview-390-late.png)。

**建议**：
- 移动预览保留一个缩放条或“100% / 适应屏幕”切换；允许双指缩放预览容器。
- 或提供“查看大图/全屏预览”模式，支持单指拖动、双指缩放。
- 进入预览不要强制 fit，保留用户上次缩放；首次可提示“双指放大查看”。

### 3.5 动态表单字段没有标签（P1-4）

**现象**：`experience / education / projects / skills` 共 40 个字段：

- `experience` 10（2 条 × 5 字段）
- `education` 10（2 条 × 5 字段）
- `projects` 14（2 条 × 7 字段）
- `skills` 6（3 条 × 2 字段）

全部为 `<label>{f.label}</label>`，没有 `htmlFor`；input/textarea 没有 `id`、`name`、`aria-label`。`input.labels.length === 0`。

axe-core 只报 8 个 critical，是因为其余 32 个有 placeholder；用户开始输入后 placeholder 消失，读屏就不再知道字段名。

**根因**：[`src/components/editor/FormCard.jsx:60-108`](src/components/editor/FormCard.jsx#L60-L108) 的字段渲染。

**建议**：用 `${sectionType}-${item.id}-${f.name}` 生成稳定 id，`label htmlFor` 与 input/textarea `id` 对应；保留 placeholder 只作示例，不作为名称。

### 3.6 条目卡与头像的键盘/触屏交互（P1-5）

**条目卡嵌套交互**：
- [`src/components/common/CollapseHeader.jsx:8-19`](src/components/common/CollapseHeader.jsx#L8-L19) 对 Enter/Space 调用 `preventDefault()` 并 toggle。
- [`src/components/editor/FormCard.jsx:28-56`](src/components/editor/FormCard.jsx#L28-L56) 在 role=button 的卡头内嵌上移/下移/删除三个 `<button>`，`.item-card-actions` 只拦 `onClick`，不拦 `onKeyDown`。
- 实测聚焦第一个“删除”按 Enter：条目数仍为 9、无 toast、第一张卡 `collapsed` 从 false 变 true；按钮自身激活被取消。键盘用户无法删除或上/下移条目。

**头像移除**：
- [`src/components/editor/PersonalForm.jsx:106-131`](src/components/editor/PersonalForm.jsx#L106-L131) 把 `<button id="avatar-remove-btn">` 嵌在 role=button 的上传区里；上传区 `onKeyDown` 对 Enter/Space 直接打开文件选择器。
- `#avatar-remove-btn` 20×20、`opacity:0`、`pointer-events:auto`，只有 `.avatar-upload-area:hover` 才显示，无 `:focus-visible` 或 `@media (hover:none)` 兜底。
- 实测移动端 390：按钮 rect 20×20 at (87,410.5)，opacity 0；聚焦后仍 opacity 0。键盘 Enter 打开文件选择器；触屏上则是一个不可见但可点击的删除热区。
- 截图：[mobile-avatar-remove-focus.png](/tmp/mobile-avatar-remove-focus.png)

**建议**：
- 把“折叠/展开”做成独立按钮，上移/下移/删除放到卡头外的工具区；或让 CollapseHeader 只包标题，不包操作按钮。
- 头像上传区改为普通 `<button>`，移除按钮作为同级绝对定位按钮，放在上传区之外；触屏/键盘聚焦时始终可见，并给 28–32px 目标。
- 删除动作改为 toast 内“撤销”，或至少二次确认。

### 3.7 对比度（P1-6）

实测/计算（WCAG 2.2，普通文字 4.5:1）：

| 元素 | 颜色组合 | 对比度 | 结果 |
|---|---|---:|---|
| `导出 PDF` 主 CTA（14px/500） | `#fff` on `#cc785c` | 3.28:1 | 失败 |
| 激活头像形状 pill（11px/500） | `#fff` on `#cc785c` | 3.28:1 | 失败 |
| `btn-danger-outline` 删除（12px/500） | `#c64545` on `#efe9de` | 4.01:1 | 失败 |
| 页数 badge（13px/500） | `#cc785c` on `#342923` | 4.31:1 | 失败 |
| 表单 label / 非激活 tab / 添加按钮 | `#6c6a64` on `#efe9de` | 4.47–4.48:1 | 边缘失败 |
| placeholder | `#757575` on `#faf9f5` | 4.37:1 | 失败 |
| 移动激活导航 | `#cc785c` on `#faf9f5` | 3.11:1 | 失败 |
| `col-badge.left-col` | `#cc785c` on `#ebdbce` | 2.43:1 | 严重失败 |
| `col-badge.right-col` | `#5db8a6` on `#e0e4d8` | 1.83:1 | 严重失败 |
| 通过参考：`#141413` on coral | | 5.63:1 | 通过 |
| 通过参考：`#fff` on `#a9583e` | | 5.06:1 | 通过 |

axe-core 桌面内容页报 15 个 color-contrast 节点，移动编辑 12 个，裁剪弹窗 17 个。`col-badge` 在布局页折叠区下方，axe 的可见区扫描未覆盖，但实际对比度极低。

**建议**：
- 主按钮和激活 pill 改用墨色 `#141413` 文字（5.63:1），或将 coral 加深到 `#a9583e` 配白字（5.06:1）。
- `--ui-text-muted` 从 `#6c6a64` 调到 `#66645e`（on `#efe9de` 4.90:1）。
- danger 文字改为 `#b43737`（on card 4.91:1）。
- 页数 badge 文字改为浅珊瑚 `#df9a7e`（on `#342923` 6.09:1）或 on-dark-soft。
- 移动导航 active 改 `#a9583e`（on cream 4.80:1）。
- 栏位 badge 使用深色 `#8a3f2b`（主栏）与 `#1f6b5f`（侧栏），或直接用 body 墨色 + 色点。
- placeholder 改为 `#66645e` 级别。

### 3.8 删除无确认/撤销（P1-7）

- [`src/context/ResumeContext.jsx:141-147`](src/context/ResumeContext.jsx#L141-L147) `deleteSubitem` 直接过滤数组后 `showToast('已删除条目')`，Toast 没有操作按钮。
- 实测鼠标点击删除后条目立即消失，无法恢复；自动保存 300ms 后已落盘。
- 头像移除同样无确认。

**建议**：删除后在 Toast 提供“撤销”（保留被删对象 5–8 秒）；或对删除条目弹二次确认。头像删除至少提供可见的“移除头像”按钮和撤销。

### 3.9 PDF 导出的可达性（P1-8）

[`src/utils/pdfExport.js:37-48`](src/utils/pdfExport.js#L37-L48) 用 `html2canvas` 逐页截图，`toDataURL('image/jpeg', 0.92)` 后用 jsPDF `addImage` 铺满 A4。结果是：

- PDF 内没有可选中/搜索/读屏的文字层，ATS 简历解析可能失败。
- 2x 截图约为 192 DPI，低于常见 300 DPI 打印标准；JPEG 对文字边缘有压缩伪影。
- 多页双栏空白侧栏会原样进入 PDF。

**建议**：
- 增加“打印 / 另存为 PDF”入口，直接使用已有 `@media print` 样式（[`src/styles/print.css`](src/styles/print.css)），生成矢量文字 PDF。
- 或改用能保留文本的 PDF 生成方案（如 jsPDF 文本渲染/服务端 Chromium `page.pdf()`）。
- 若继续用 html2canvas，至少改 PNG 并提升 scale；同时在导出前处理双栏空列。

### 3.10 默认两页模板的孤页（P2-1）

默认示例数据下：

| 模板 | 页数 | 第 2 页内容 |
|---|---:|---|
| modern | 1 | — |
| elegant | 2 | 仅“专业技能 / 职场软实力 & 认证”约 6 个标签，其余空白 |
| sidebar | 1 | — |
| geek | 1 | — |
| minimal | 1 | — |
| creative | 2 | 仅两组技能标签，约 60px 高 |
| compact | 1 | — |

证据：[elegant-page2.png](/tmp/elegant-page2.png)、[creative-page2.png](/tmp/creative-page2.png)、七模板拼图 [templates-contact.png](/tmp/templates-contact.png)。

**建议**：在分页最后一步做“尾页回填”——若最后一页内容低于阈值（如 120px），尝试压缩上一页间距/字号或把最后一节整体移到上一页；至少对 `elegant` / `creative` 的默认数据做一次手工调参。不要让用户第一次打开就看到 90% 空白的第 2 页。

### 3.11 触控目标（P2-2）

| 控件 | 尺寸 |
|---|---:|
| FormCard 上移/下移 `.order-btn` | 18×18 |
| 头像移除 `#avatar-remove-btn` | 20×20 |
| SectionSorter `.visibility-btn` | 22×22 |
| SectionSorter `.move-btn` | 22×20 |
| `.col-badge` | 38×22 |
| 头像形状 pill | 高 23 |
| Toast 关闭按钮 | 约 20 |
| 移动 header 导入/保存 | 36×36 |
| 主题色圆点 / 桌面 toolbar | 32×32 |

WCAG 2.2 的 24×24 是底线，DESIGN.md 要求触控按钮至少 40×40。建议将上表控件统一提到 32–40px 的可点击区域（视觉可保持小图标，用 padding 扩大 hit area）。

### 3.12 选中态语义（P2-3）

- `.template-btn` 只通过 `active` class 表达选中，无 `aria-pressed`。
- 10 个 `.color-preset-btn` 只有 `title`，无 `aria-label`/`aria-pressed`，且完全依赖颜色区分。
- `.col-badge`、`#btn-fit-screen` 只有 active class，无 `aria-pressed`。
- 头像 shape pills 同样无 `aria-pressed`。

建议统一加 `aria-pressed={selected}`；主题色增加可见的当前主题名或对勾；移动端没有 hover，不能只靠 title。

### 3.13 保存状态与反馈（P2-4、P2-5）

- “保存数据”实际下载 `resumify_...json`，toast 为“数据导出成功！”；用户容易以为是保存到云端/账号。移动端只显示一个下载图标，和导出 PDF 的下载图标相邻，更难区分。
- [`src/components/preview/PreviewToolbar.jsx:54-57`](src/components/preview/PreviewToolbar.jsx#L54-L57) 的状态只区分 `isSyncing`：非保存时恒为绿色“实时同步中”；保存失败后 [`src/context/ResumeContext.jsx:46-51`](src/context/ResumeContext.jsx#L46-L51) 只发一次 error toast，状态灯仍是绿色。
- 实测保存失败不会持久化错误状态，3.2s 后用户无法知道当前稿未保存。

**建议**：
- 将“保存数据”改名为“下载备份 / 导出 JSON”，移动端放进“更多”菜单并保留文字。
- 状态改为三态：`同步中…`（琥珀）/ `已保存 hh:mm`（绿）/ `保存失败 · 重试`（红，持久显示），并用 `aria-live=polite` 通知读屏。
- 自动保存失败时保留持久错误条，而不是一次性 toast。

### 3.14 头像 URL 输入（P2-6）

[`src/components/editor/PersonalForm.jsx:163-177`](src/components/editor/PersonalForm.jsx#L163-L177) 的 `#info-avatar` 直接绑定 `p.avatar`。上传裁剪后 `p.avatar` 是一整段 base64，输入框显示 `data:image/png;base64,iVBORw0...`，既难编辑又让人误以为是文本字段。

**建议**：上传后显示“已使用上传头像”缩略图 + “更换/移除”按钮；把“使用图片链接”放到可展开的高级区，`type="url"`，只显示真正的 http(s) 链接。

### 3.15 字体与控制（P2-7）

- `#select-font` 宽约 185.5px，可见文本被截断为“无衬线 (Inter / 微软雅...”；完整选项为“无衬线 (Inter / 微软雅黑)”。
- `FONTS` 中“衬线体 (Outfit / 宋体)”实际 `.font-serif` 栈是 `'Outfit','Noto Serif SC',...`；拉丁字符用 Outfit（无衬线），中文才落到 Noto Serif SC。名称“衬线体”对拉丁字符不成立。
- 建议缩短选项文案（“无衬线 / Inter”“衬线 / 宋体”“等宽 / JetBrains Mono”）并让 select 占满一行；若要真正的拉丁衬线，改为 `Cormorant Garamond` 或 `Georgia` 放在栈首。

### 3.16 Tabs 语义与键盘（P2-8）

[`src/components/editor/EditorTabs.jsx:8-35`](src/components/editor/EditorTabs.jsx#L8-L35)：

- 两个 `role="tab"` 都没有 `id`，对应面板 [`ContentTab.jsx:8`](src/components/editor/ContentTab.jsx#L8) / [`LayoutTab.jsx:14`](src/components/editor/LayoutTab.jsx#L14) 没有 `aria-labelledby`。
- 两个 tab 都保持 `tabIndex=0`，没有 ArrowLeft/ArrowRight/Home/End。
- 建议按 WAI-ARIA APG Tabs 模式补齐：tab id、`aria-labelledby`、roving tabindex、方向键切换、焦点跟随。

### 3.17 页面结构与键盘路径（P2-9）

- 桌面 `<aside class="editor-panel">` + `<main class="preview-panel">`，但没有 skip link；用户从 header 到预览工具栏要经过约 50 个表单控件。
- 移动编辑视图 `<main class="preview-panel">` 被 `display:none`，页面没有 main landmark（axe `landmark-one-main`）；底部 `.mobile-nav` 在 DOM 末尾，键盘需要穿过全部表单才能切换到预览。
- `.preview-container` 可横向/纵向滚动，但不可聚焦（axe `scrollable-region-focusable`），键盘用户无法滚动预览。

**建议**：加“跳到预览”skip link；移动编辑视图给 `.editor-panel` 加 `role="main"` 或动态 landmark；`.preview-container` 加 `tabIndex=0`、`role="region"`、`aria-label="简历预览"`，并处理 focus 样式。

### 3.18 裁剪弹窗（P2-10）

- 语义基底较好：`role="dialog"`、`aria-modal`、`aria-label`、Esc、Tab 焦点圈定都存在。
- 关闭后焦点落到 body，而非触发按钮“重新裁切”。
- 标题使用 `h3`，页面没有同层级的 `h2`，axe 报 heading-order。
- 初始焦点在 `.crop-modal-content` 容器而非首个可操作控件；可接受，但可改为首个 shape 按钮或取消按钮。
- 重置按钮 28×28，仍偏小。
- 图片 alt 为英文 “Crop target”。
- 移动端文案“支持鼠标拖拽平移、滚轮缩放”不适用于触屏。

**建议**：记录 `document.activeElement` 并在关闭时恢复；标题改 `h2`；重置按钮至少 32px；alt 本地化；按 `(hover:none)` 切换为“拖动平移、双指缩放/滑杆缩放”。

### 3.19 长文本分页策略（P2-11）

`paginateSectionsIntoPages` 对长文本二分切分，`maxFittingPrefix` 最多回退 24 个字符找标点；若 24 字符内没有标点，会直接在字符处断开。多次长摘要测试中，续页通常能从“自我评价/项目经验”等 section 边界开始，但该策略对超长单段仍存在从段落中间切分的风险；建议改为优先在段落边界切分，找不到标点时保留上一段完整、把整段推到下一页；续页重复小节标题已有，可加“（续）”标识。

### 3.20 其他细节

- `height: 100vh`（[`src/styles/base.css:63,71`](src/styles/base.css#L63)）在 iOS 地址栏变化时可能被遮挡，建议 `100dvh` 并保留 `100vh` fallback。
- Toast 固定 3.2s，错误信息可能来不及读；关闭按钮约 20×20。
- 焦点环依赖浏览器默认 `outline: auto`；`div role=button` 会出现 UA 蓝色 `rgb(0,95,204)`，与暖色品牌不统一。建议统一定义 `:focus-visible` token。
- 图片 alt “Avatar preview”“Crop target”未本地化。
- Tab 文案“排版与板块”与卡内“模块顺序与显示”用词不一致（板块 vs 模块）。
- 页面数 badge 的 title 在多页时提示“建议精简内容以适配单页”；对需要两页的简历略显武断，可改为中性“共 N 页，可继续编辑”。
- 主题色按钮仅靠颜色和 title，触屏无 hover；建议增加当前色名称/勾选图标。

## 四、设计规范（DESIGN.md）符合度

**符合项**：
- 主背景 `#faf9f5`、卡片 `#efe9de`、深色预览 `#181715` 使用正确。
- 字标使用 Cormorant Garamond 500 + 负字距；正文 Inter。
- 按钮/输入 8px、卡片 12px、主 CTA 40px 高，基本一致。
- 珊瑚主色使用在导出 PDF、激活状态等关键动作上，没有大面积滥用。
- 卡片 hover、折叠动画、预览深色分层整体协调。

**偏差/改进项**：
- 主 CTA 白字珊瑚对比度不足（3.28:1），需要二选一：墨色文字或加深珊瑚。
- 触控目标大量小于 40×40，和 DESIGN 的触控规范不符。
- 主题色圆点 hover/active 使用 `scale(1.15)`，与“hover 只允许 primary 加深”的克制原则不一致；建议改为描边/内圆点，不用缩放。
- 页数 badge、移动导航、栏位 badge 等小字号珊瑚文字需要按对比度重新取色。

## 五、做得好的地方

- 视觉识别度高：暖米色 + 珊瑚 + 深色预览的组合不像通用后台模板，字标与排版有品牌感。
- 编辑面板信息架构清晰：基本信息 → 自我评价 → 工作经历 → 教育 → 项目 → 技能，折叠卡与序号/操作层级明确。
- 实时预览是产品核心优势：修改即见、支持 7 套模板、页面按 A4 分页、预览内联编辑可回写。
- 自动保存、JSON 导入/导出、重置、PDF 导出、Toast 反馈主链路完整；导出期间按钮有 loading 态，避免重复点击。
- 基础无障碍有意识：`lang=zh-CN`、`role=status` 的 Toast、dialog 的 `aria-modal`/Esc/焦点圈定、主要输入有 label、`aria-expanded` 折叠状态。
- 头像裁剪弹窗在 320px 下能收缩到 288px，未溢出；形状选择、缩放滑杆、取消/确认布局清楚。
- 7 套模板渲染正常，没有发现模板结构崩坏（除多页空白侧栏与默认孤页问题）。

## 六、建议修复顺序

### 第一优先级（先修，1–3 天）

1. 修 `paginateComplexLayout` 空侧栏：续页无侧栏内容时不渲染侧栏容器，并调整主栏宽度。
2. 1024–1273 初始 fit/居中修复：改用安全居中、扣掉 padding，并在窄视口自动 fit。
3. 动态表单 40 个字段补 `id`/`htmlFor`；至少先让 8 个无 placeholder 的输入有名称。
4. 条目卡结构拆嵌套：CollapseHeader 只负责折叠，操作按钮移到不可冒泡的同级区域；补 `onKeyDown` stopPropagation 作为兜底。
5. 头像移除按钮移出上传区、常显/聚焦可见，放大到 28–32px。
6. 对比度 token 第一轮：CTA、删除、页数、移动导航、col-badge、placeholder。
7. 删除加撤销 Toast；头像删除加确认/撤销。
8. 移动预览加缩放入口，或提供全屏查看模式。

### 第二优先级（1–2 周）

9. 769–1100px 平板布局：编辑器可折叠/缩窄，工具栏隐藏状态文字，fit 下限降低。
10. PDF 导出改为可选中文本的打印路径，至少增加“打印 / 另存为 PDF”二级入口。
11. 默认 elegant/creative 尾页回填/调参，消除 90% 空白第 2 页。
12. Tabs、`aria-pressed`、预览滚动区可聚焦、skip link、移动 landmark。
13. 字体下拉与 `font-serif` 命名修正；头像 URL 高级区折叠。
14. 保存状态三态 + “保存数据”改名“下载备份”。

### 第三优先级（打磨）

15. 统一 `:focus-visible` 设计 token；Toast 关闭按钮 32px、错误停留更久；`100dvh`；本地化 alt；统一“板块/模块”文案；移动裁剪文案适配触屏。

## 七、证据与复现

- 移动预览 320：`/tmp/mobile-preview-320-final.png`；390：`/tmp/mobile-preview-390-late.png`
- 800 宽度工具栏：`/tmp/width800-fresh.png`；1024 裁切：`/tmp/layout-1024.png`；1280 边距：`/tmp/layout-1280.png`
- 多页 modern 空侧栏：`/tmp/modern-long-p2-check.png`；sidebar：`/tmp/sidebar-long-page2.png`
- elegant 第 2 页：`/tmp/elegant-page2.png`；creative 第 2 页：`/tmp/creative-page2.png`
- 七模板拼图：`/tmp/templates-contact.png`
- 裁剪弹窗 320：`/tmp/crop-modal-320.png`
- 复现步骤：
  1. `npm run dev`，打开 `http://localhost:5173/`。
  2. 将浏览器宽度调到 800px，观察预览工具栏状态文字与 A4。
  3. 1024×768 加载后观察 A4 左侧；点击“适应屏幕”对比。
  4. 390×844 进入“预览简历”，观察页面缩放与工具栏。
  5. 在内容编辑中把“自我评价”扩为多页，切到 modern / sidebar 模板，查看第 2 页侧栏。
  6. 用键盘 Tab 聚焦第一个条目卡的“删除”，按 Enter；观察条目数与折叠状态。
  7. 用 axe DevTools 或 axe-core 在内容页、排版页、移动预览、裁剪弹窗复跑。
