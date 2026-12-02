# SimaPro 导入映射核对单：双过程示例：改性催化剂制备及催化处理双酚 A 废水

- **生成时间**：2026-12-02T13:25:43.994Z
- **CSV 输出文件**：`two_process_catalyst.csv`
- **主过程数量**：2
- **已匹配/内部链接项**：1
- **待手动链接占位项**：5（已自动附带 5 个占位 Process 块）

## 验收状态追踪（4 级状态）

- [x] **1. 离线通过**：已由脚本生成并通过结构、编码、公式与引用校验
- [ ] **2. 实机导入**：已在 SimaPro 测试项目中完成 `File -> Import` 预览与写入
- [ ] **3. 模型连接已核实**：所有 `TODO_LINK__` 占位项已替换为已核对版本/地理/单位的背景过程，且内部上游连接无断链
- [ ] **4. 结果已复核**：已完成评价方法计算，并用“主要投入量 × 对应背景因子”复算确认该项贡献无量级错误

---

## 1. 导入前必查：同名过程覆盖预警

SimaPro 导入遇到同名 Process 时会**直接覆盖而非合并**。导入前请在目标项目中搜索以下过程名称，确认无冲突：

| 中文名称 | SimaPro 过程名 (`Process name`) | 分类 | 地理 |
| :--- | :--- | :--- | :--- |
| 改性催化剂制备（1 kg） | `Catalyst_Synthesis_1kg_CN` | material | CN |
| 催化氧化处理废水（1 m3） | `Wastewater_Catalytic_Treatment_1m3_CN` | processing | CN |

## 2. 待手动链接的占位符清单

导入 SimaPro 后，请在对应过程的 `Materials/fuels`、`Electricity/heat` 或 `Waste to treatment` 表中，将下列 `TODO_LINK__...` 占位项替换为实际背景库过程：

| 所属过程 | 中文物质/能源 | CSV 占位符 | 数量 | 单位 | 数据来源 | 建议检索关键词 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 改性催化剂制备（1 kg） | 前驱体铁盐 | `TODO_LINK__iron_salt_precursor` | 1.2 | kg | 实验室实测 | Iron (III) chloride, without water {GLO}| market for |
| 改性催化剂制备（1 kg） | 去离子水 | `TODO_LINK__deionized_water_prep` | 15 | kg | 实验室实测 | Water, deionised {RoW}| market for water, deionised |
| 改性催化剂制备（1 kg） | 管式炉焙烧用电 | `TODO_LINK__electricity_synthesis_cn` | 4.5 | kWh | 代理情景（额定功率×时长） | Electricity, medium voltage {CN-CSG}| market for |
| 催化氧化处理废水（1 m3） | 过一硫酸盐氧化剂 PMS | `TODO_LINK__pms_oxidant` | 0.2 | kg | 代理情景（需敏感性检查） | Sodium persulfate {GLO}| market for |
| 催化氧化处理废水（1 m3） | 搅拌与泵送用电 | `TODO_LINK__electricity_treatment_cn` | 0.5 | kWh | 实验室实测 | Electricity, medium voltage {CN-CSG}| market for |

## 3. 已匹配背景过程与内部链接明细

| 所属过程 | 中文名称 | 匹配的 SimaPro 精确名称 | 数量 | 单位 | 数据来源 | 来源库 / 内部过程 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 催化氧化处理废水（1 m3） | 改性催化剂（内部引用上游过程） | `Modified catalyst` | catalyst_dose_kg | kg | 文献小试投加量 | 内部上游过程 (Catalyst_Synthesis_1kg_CN) |

## 4. 参数汇总

| 所属过程 | 类型 | 参数名 | 数值 / 表达式 | 中文说明 |
| :--- | :--- | :--- | :--- | :--- |
| 催化氧化处理废水（1 m3） | 输入参数 | `catalyst_dose_kg` | `0.15` | 每立方米废水催化剂投加量 (kg/m3) |
