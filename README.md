# SimaPro LCA 建模提效助手 (`simapro-lca-assistant`)

面向刚接触生命周期评价或 SimaPro Desktop 的环境专业学生与从业者。用中文描述工艺或提供已有清单即可，无需编写 JSON 或运行命令。AI 每次引导一个决定，先整理与核对数据，再生成导入文件、协助排错，带你检查过程连接、计算并复核结果。首次使用可以从内置单过程或双过程案例开始，缺失值与估算假设会随清单保留。

> 📘 **零基础新手必看**：请先阅读 [小白详细使用报告](./docs/小白详细使用报告.md)（含三大入口、一轮一个决定流程、本机实操与 8 大常见避坑指南）。

---

## 为什么做这个 Skill？（与现有工具的差异）

目前 GitHub 上已有的 LCA Skill（如 `SDAI-institute/LCA-Skills`）主要面向**全英文环境 + openLCA / Brightway**；而传统的 SimaPro CSV 转换脚本（如 `Simapro-CSV-converter`、`MSMGOptimizer`）要求用户自己严格按固定模板手填英文表格，对初学者门槛极高。

本仓库聚焦 **“装入 AI 助手后，一步一问带着初学者跑通 SimaPro LCA 计算”**，采用 **“前台向导式对话 + 后台零依赖脚本静默生成与校验”** 双引擎：
1. **默认一步一问向导模式**：AI 会主动问你功能单位、系统边界，发给你极简中文填空表收集数据，并在你导入每一步时给出精准点击指引，全程**无需用户懂 JSON 或敲命令行**。
2. **后台自动生成零报错导入包**：数据收齐后，AI 在后台静默调用脚本生成严格纯 ASCII 的 SimaPro `.csv`（含自动附带的占位过程块）+ **纯中文映射核对单**，彻底隔离 Windows-1252 中文乱码与各种导入报错。
3. **导入前防炸校验**：自动拦截 UTF-8 BOM、非 ASCII 字符、`Process identifier` 格式错误、`waste treatment` 分段混用、`unspecified` 子室、重名覆盖、千分位逗号和未定义参数。
4. **老手快速通道**：熟悉 LCA 的用户只需说“跳过引导直接生成”，即可直接把 Excel/清单交给 AI 批量转换。

---

## 目录结构

```text
simapro-lca-skill/
├── README.md
├── LICENSE
├── docs/
│   └── 小白详细使用报告.md                  # 零基础小白全流程使用报告与避坑指南
└── skills/
    └── simapro-lca-assistant/
        ├── SKILL.md                         # 主指令文件
        ├── references/
        │   ├── simapro-csv-spec.md          # SimaPro CSV 8.0.5 规范与排错速查
        │   ├── ecoinvent-guide.md           # Unit/System、地域、分配模型与字典指南
        │   └── beginner-guide.md            # 按需加载的零基础入门模块
        ├── scripts/
        │   ├── generate_simapro_csv.mjs     # 零依赖 CSV 生成器 + 4 级状态核对单
        │   ├── validate_simapro_csv.mjs     # 离线防炸校验器（含内部引用与表达式语法检查）
        │   ├── build_background_dict.mjs    # 从本机 SimaPro 列表/CSV 提取背景库索引与字典
        │   ├── search_background_dict.mjs   # 按关键词/地理/模型/单位检索本机真实候选
        │   └── test_suite.mjs               # 22 项自动化测试套件
        ├── evals/
        │   └── evals.json                   # 标准 Skill 评测用例集
        └── examples/
            ├── wastewater_lci_input.json        # 单过程示例：市政污水处理厂 (1 m3)
            ├── two_process_catalyst_lci.json    # 双过程示例：催化剂制备 + 废水催化处理
            ├── background_dict_sample.csv       # 示例背景库名称字典
            └── expected_output/                 # 示例输出 CSV 与 4 级状态核对单
```

---

## 安装与使用

### 1. 环境要求
* **Node.js >= 18**（零第三方 npm 依赖，开箱即用）

### 2. 安装到你的 AI 助手
将 `skills/simapro-lca-assistant/` 整个文件夹复制到你的项目或全局 Skills 目录：
* **Antigravity**：放到工作区的 `.agents/skills/simapro-lca-assistant/`
* **Claude Code / 其他兼容工具**：放到对应的 `.claude/skills/` 或 `.agents/skills/` 目录

### 3. 本地直接跑通污水厂示例

```bash
# 1) 占位符模式生成 CSV 与中文映射核对单
node skills/simapro-lca-assistant/scripts/generate_simapro_csv.mjs \
  --input skills/simapro-lca-assistant/examples/wastewater_lci_input.json \
  --out skills/simapro-lca-assistant/examples/expected_output/wastewater_placeholder.csv

# 2) 字典匹配模式生成（部分匹配 + 未命中自动降级占位符）
node skills/simapro-lca-assistant/scripts/generate_simapro_csv.mjs \
  --input skills/simapro-lca-assistant/examples/wastewater_lci_input.json \
  --dict skills/simapro-lca-assistant/examples/background_dict_sample.csv \
  --out skills/simapro-lca-assistant/examples/expected_output/wastewater_linked.csv

# 3) 运行离线校验
node skills/simapro-lca-assistant/scripts/validate_simapro_csv.mjs \
  --file skills/simapro-lca-assistant/examples/expected_output/wastewater_placeholder.csv

# 4) 运行完整自动化测试套件
node skills/simapro-lca-assistant/scripts/test_suite.mjs
```

---

## 实机校准说明

* **实机验证状态**：
  * **单过程占位符导入**：已在 **`SimaPro 9.0.0.48 Developer`** 上完成零报错导入验证（主产品输出、自动附带 `TODO_LINK__` 占位过程块、水/气生物圈排放及 `Input / Calculated parameters` 实时表达式求值）。
  * **零占位符跨库自动连库 + 实机计算**：已实测从 SimaPro 9.0.0.48 界面 `Ctrl + C` 复制过程自动提取索引，跨库（`ecoinvent 3` + `Agri-footprint` + 废物处理库）生成 0 占位符 CSV 并导入 SimaPro，直接完成 `ReCiPe 2016 Endpoint` 特征化计算与单项贡献复核。
  * **双过程与边界测试**：双过程示例与 22 项正反例已通过离线脚本与往返自动化测试；不同 SimaPro 版本（Desktop 9.x / 10.x 与云端 SimaPro Craft）的实机表现欢迎在 GitHub Issue 中反馈。
* 首次在你的工作电脑使用前，建议从本机 SimaPro 导出 1 个简单 Process 的 `.csv` 对照确认分隔符（`;` 或 `,`）与小数点设置无误后再批量导入。
