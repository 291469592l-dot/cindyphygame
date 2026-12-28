# HKDSE 牛津物理 · 课堂工作纸 × 题库一体化平台

将香港 DSE 牛津物理完整 **9 册（必修 1–5 + 选修 E1–E4）** 的**互动课堂工作纸**与**中英对照题库**整合为单一统一站点，实现「先填工作纸学概念 ⇄ 刷配套题库巩固」双轨学习闭环。

## 平台规模
- **互动课堂工作纸（`worksheets/`）**：全部 **9 册、46 章**，支持 `EN / 中英 / 中文` 三模式切换、自动判分、教师红字答案、高清 SVG 矢量图与互动四色画板。
- **牛津题库（`books/`）**：全部 **9 册、47 章、3,911 题**（选择题、短答题、长答题、阅读题）与 **1,307 条合并物理词汇**，支持「中文优先 → 中英对照 → 关键词 → 全英文」四级阅读过渡、生词本，以及「手动切题 / 答对自动跳转下一题」双模式自由切换（答错自动展开解析）。
- **双向联动与双进度同步**：46 个正式章节工作纸与题库 1:1 双向一键直达，总控台同源汇总工作纸与题库双轨进度。
- **学习时长统计与鼓励式日报/周报（`report.html`）**：前台活跃自动计时（2 分钟无操作自动暂停防挂机），按天记录所学的章节、题数、填空与新词，支持 7 天柱状图、12 周打卡热力图、一键复制鼓励式日报/周报以及 JSON 全量数据备份恢复。
- **全站统一备份与智能合并恢复（`assets/backup.js`）**：支持在首页、`report.html` 与《星墨旅人》一键导出全量 JSON 备份（涵盖题库、46 章工作纸、期末冲刺、学习日报与星墨旅人存档），恢复时支持按模块勾选、智能合并保留更高进度、本次会话撤销快照及版本升级无损迁移。
- **轻量 PWA 支持（`manifest.json` + `sw.js`）**：支持在 iPad / iPhone Safari、Android Chrome 及桌面 Edge/Chrome 一键「添加到主屏幕」，像独立 App 一样全屏沉浸刷题、填工作纸与玩《星墨旅人》。

## 收录书册

### 必修部分（Compulsory Part）
- **第 1 册 · 热学与气体**（Heat and Gases）— 5 章工作纸 · 6 章题库（474 题）
- **第 2 册 · 力与运动**（Force and Motion）— 10 章工作纸 · 10 章题库（873 题）
- **第 3 册 3A/3B · 波动、光与声**（Wave Motion）— 7 章工作纸 · 7 章题库（705 题）
- **第 4 册 · 电学与磁学**（Electricity and Magnetism）— 8 章工作纸 · 8 章题库（762 题）
- **第 5 册 · 放射现象与核能**（Radioactivity and Nuclear Energy）— 3 章工作纸 · 3 章题库（246 题）

### 选修部分（Elective Part）
- **选修 E1 · 天文学和航天科学**（Astronomy and Space Science）— 3 章工作纸 · 3 章题库（207 题）
- **选修 E2 · 原子世界**（Atomic World）— 3 章工作纸 · 3 章题库（249 题）
- **选修 E3 · 能量与能源使用**（Energy and Use of Energy）— 4 章工作纸 · 4 章题库（207 题）
- **选修 E4 · 医学物理**（Medical Physics）— 3 章工作纸 · 3 章题库（188 题）

## 在线访问（GitHub Pages）
- 一体化总控台：https://291469592l-dot.github.io/cindyphygame/
- 课堂工作纸总控台：https://291469592l-dot.github.io/cindyphygame/worksheets/
- 学习统计与鼓励式日报/周报：https://291469592l-dot.github.io/cindyphygame/report.html
- 星墨旅人 · 学习领券：https://291469592l-dot.github.io/cindyphygame/StarInk_Physics.html
