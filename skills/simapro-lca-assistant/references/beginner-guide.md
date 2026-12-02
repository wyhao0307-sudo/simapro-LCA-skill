# SimaPro 初学者入门引导（按需加载模块）

> [!NOTE]
> 本模块仅在用户明确表示“我是第一次打开 SimaPro / 看不懂界面 / 不熟悉 LCA 软件流程”时使用。若你已有基础、需要直接整理清单并生成可导入 CSV，请直接返回主工作流。
> 不同 SimaPro 版本（如经典 Desktop 9.x/10.x 与云端 SimaPro Craft）界面布局和菜单名称存在差异，以下以经典 **SimaPro Desktop** 为主要参考，具体按钮请以你本机安装版本为准。

---

## 1. 最短成功路径（先手动走通，再谈批量）

初学者最容易卡死在“一上来就想写脚本或批量导入”，结果不知道错在哪里。建议按以下 4 步走：

1. **看懂导航结构**：分清数据库（Database）、背景库（Libraries）与项目（Projects）。
2. **用 Guided Tour 认识完整案例**：先看懂一个现成模型（如经典的咖啡机案例 *Introduction to SimaPro*）。
3. **自己建一个最小 Process 并计算**：理解“输入 → 链接背景数据 → 选 LCIA 方法 → 计算”。
4. **手动改一个参数重算**：亲眼验证“改参数 → 保存 → 重算 → 结果变化”的因果链。

---

## 2. 数据库、背景库与项目（三个最容易混淆的概念）

| 层级 | 是什么 | 正确做法 | 常见误区 |
| :--- | :--- | :--- | :--- |
| **数据库 (Database)** | 整个 SimaPro 环境的容器 | 打开软件时选择你的工作数据库（如 Professional） | 以为每个项目是一个独立文件 |
| **背景库 (Libraries)** | 别人做好的清单数据（如 ecoinvent、Agri-footprint） | **只读，不要直接修改库内数据**；在 `Goal and scope → Libraries` 中勾选挂载 | 试图直接修改 ecoinvent 里的原过程 |
| **项目 (Projects)** | 你自己建模的工作区 | 所有新建的 Process、Product stages、Calculation setups 都放在这里 | 找不到自己建的模型或误删共享库 |

---

## 3. 经典桌面端左侧导航五大区（先认识核心两区）

打开一个项目后，左侧导航通常分为五大区：

1. **Goal and scope（目标与范围）**：填写研究目标、功能单位说明，并在 **Libraries** 下勾选本项目要引用的背景库。
2. **Inventory（清单）**：**建模 80% 的时间在这里**。包含 `Processes`（单元过程）、`Product stages`（产品阶段，如 Assembly 装配、Life cycle 生命周期、Disposal scenario 废弃处置情景）以及 `Parameters`（项目/数据库参数）。
3. **Impact assessment（影响评价）**：在 `Methods` 中选择评价方法（如 ReCiPe 2016、IPCC 2021 GWP100），在 `Calculation setups` 中配置计算并点击计算。
4. **Interpretation（结果解释）**：记录敏感性分析、结论与不确定性说明。
5. **General data（通用数据）**：单位、物质名称等底层公共字典，初学者通常无需修改。

> [!TIP]
> **关于 Guided Tour 与 Wizards 的区别**：
> * **Guided Tour**（如咖啡机对比案例）是官方给新手准备的交互式教学导览，最适合用来看懂“什么是产品阶段、什么是影响评价结果”。
> * **Wizards** 是专家用来给非专业人员封装简化问卷或交互式报告的工具，并不是一个“输入产品就能自动生成全部 ecoinvent 链接的万能向导”。

---

## 4. 关键概念与界面位置对照（概念 → 位置 → 避坑）

* **功能单位（Functional Unit）**：
  * **概念**：你的系统“提供了多少功能”（例如“处理 1 m³ 市政污水”或“提供 1000 小时照明”），所有排放最终都相对于它计算。
  * **位置**：文字说明写在 `Goal and scope`；实际计算基准量写在 `Process` 的 `Products`（Output）表或 `Product stages` 中。
  * **避坑**：不要把功能单位简单写成“1 个设备”，而忽略了寿命、效率或处理量。
* **参数（Parameters）**：
  * **概念**：可以反复修改、用公式驱动多个输入量的变量。
  * **位置**：打开一个 `Process` 窗口后，在**窗口顶部的标签页**中切换到 `Parameters`（或在左侧 `Inventory → Parameters` 中管理项目级参数）。
  * **避坑**：修改完参数表达式后，**务必按 `Ctrl + S` 保存**，再去 `Calculation setups` 点击计算，否则软件仍按旧值计算。
* **摇篮到大门 vs 摇篮到坟墓**：
  * **概念**：只算单一 `Process` 通常只覆盖生产/处理阶段；若要串联“原材料获取 → 制造 → 使用 → 报废处置”，通常需要在 `Inventory → Product stages` 中建立 `Assembly` 与 `Life cycle`。

---

## 5. 新手每次算完必做的 3 项自查

- [ ] 我在 `Goal and scope → Libraries` 中确实勾选了需要的背景库（且没混用 Cut-off 与 APOS）吗？
- [ ] 我修改 `Parameters` 后按 `Ctrl + S` 保存了吗？
- [ ] 我算出来的 `kg CO2 eq` 等指标，能通过**核心物料手算估算**确认数量级没有差出 10 倍以上吗？（数量级差 10 倍通常是单位错填成 `t` vs `kg` 或功能单位写反）
