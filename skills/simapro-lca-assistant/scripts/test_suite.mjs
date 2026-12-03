#!/usr/bin/env node
/**
 * simapro-lca-assistant 自动化测试套件（零第三方依赖，17 项核心用例）
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GEN_SCRIPT = path.join(__dirname, "generate_simapro_csv.mjs");
const VAL_SCRIPT = path.join(__dirname, "validate_simapro_csv.mjs");
const BUILD_DICT_SCRIPT = path.join(__dirname, "build_background_dict.mjs");
const SEARCH_DICT_SCRIPT = path.join(__dirname, "search_background_dict.mjs");
const EXAMPLE_JSON = path.resolve(__dirname, "../examples/wastewater_lci_input.json");
const TWO_PROC_JSON = path.resolve(__dirname, "../examples/two_process_catalyst_lci.json");
const EXAMPLE_DICT = path.resolve(__dirname, "../examples/background_dict_sample.csv");
const EXPECTED_PLACEHOLDER_CSV = path.resolve(
  __dirname,
  "../examples/expected_output/wastewater_placeholder.csv"
);

function runNode(scriptPath, args) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: "utf8",
  });
}

async function main() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "simapro-lca-test-"));
  let passed = 0;

  try {
    // 1. 占位符模式正常生成 + 校验通过 + 4 级验收状态
    {
      const outCsv = path.join(tmpDir, "placeholder.csv");
      const gen = runNode(GEN_SCRIPT, ["--input", EXAMPLE_JSON, "--out", outCsv]);
      assert.equal(gen.status, 0, `占位符生成失败: ${gen.stderr}`);
      const val = runNode(VAL_SCRIPT, ["--file", outCsv]);
      assert.equal(val.status, 0, `占位符校验失败: ${val.stderr}\n${val.stdout}`);
      assert.match(val.stdout, /TODO_LINK__/);

      const csvText = await fs.readFile(outCsv, "latin1");
      assert.match(csvText, /Process name\r\nTODO_LINK__pac_coagulant\r\n/);
      assert.match(
        csvText,
        /Waste treatment\r\nTODO_LINK__dewatered_sludge_incineration;kg;1;All waste types;Others;Placeholder/
      );

      const checklist = await fs.readFile(
        path.join(tmpDir, "placeholder_mapping_checklist.md"),
        "utf8"
      );
      assert.match(checklist, /1\. 离线通过/);
      assert.match(checklist, /4\. 结果已复核/);
      passed++;
      console.log("✅ [1/17] 占位符模式生成、4级状态核对单与校验通过");
    }

    // 2. 字典精确匹配 + 同量纲单位警告 + 量纲不符阻断
    {
      const outCsv = path.join(tmpDir, "linked.csv");
      const sameDimInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      sameDimInput.processes[0].electricity_heat[0].unit = "MWh"; // 同为 energy 量纲
      const sameDimJson = path.join(tmpDir, "same_dim_unit.json");
      await fs.writeFile(sameDimJson, JSON.stringify(sameDimInput, null, 2), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        sameDimJson,
        "--dict",
        EXAMPLE_DICT,
        "--out",
        outCsv,
      ]);
      assert.equal(gen.status, 0, `同量纲字典模式应通过并给警告: ${gen.stderr}`);
      assert.match(gen.stdout, /同量纲单位不一致/);

      // 量纲不符（电耗写 kg，字典为 kWh）必须阻断
      const badDimInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      badDimInput.processes[0].electricity_heat[0].unit = "kg";
      const badDimJson = path.join(tmpDir, "bad_dim_unit.json");
      await fs.writeFile(badDimJson, JSON.stringify(badDimInput, null, 2), "utf8");

      const genBad = runNode(GEN_SCRIPT, [
        "--input",
        badDimJson,
        "--dict",
        EXAMPLE_DICT,
        "--out",
        path.join(tmpDir, "bad_dim.csv"),
      ]);
      assert.notEqual(genBad.status, 0, "量纲不符应被阻断");
      assert.match(genBad.stderr, /量纲不符/);
      passed++;
      console.log("✅ [2/17] 字典同量纲换算提示与跨量纲阻断通过");
    }

    // 3. 合法双过程往返（上游产品 -> 下游内部引用）
    {
      const outCsv = path.join(tmpDir, "two_proc.csv");
      const gen = runNode(GEN_SCRIPT, ["--input", TWO_PROC_JSON, "--out", outCsv]);
      assert.equal(gen.status, 0, `双过程生成失败: ${gen.stderr}`);
      const val = runNode(VAL_SCRIPT, ["--file", outCsv]);
      assert.equal(val.status, 0, `双过程校验失败: ${val.stderr}`);
      const checklist = await fs.readFile(
        path.join(tmpDir, "two_proc_mapping_checklist.md"),
        "utf8"
      );
      assert.match(checklist, /内部上游过程 \(Catalyst_Synthesis_1kg_CN\)/);
      passed++;
      console.log("✅ [3/17] 合法双过程模型生成、内部引用与校验往返通过");
    }

    // 4. 合法逗号小数往返（--decimal comma, 0,125）
    {
      const commaInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      commaInput.processes[0].materials_fuels[1].amount = "0,125";
      const commaJson = path.join(tmpDir, "comma_dec.json");
      await fs.writeFile(commaJson, JSON.stringify(commaInput), "utf8");

      const outCsv = path.join(tmpDir, "comma_dec.csv");
      const gen = runNode(GEN_SCRIPT, [
        "--input",
        commaJson,
        "--decimal",
        "comma",
        "--out",
        outCsv,
      ]);
      assert.equal(gen.status, 0, `逗号小数生成失败: ${gen.stderr}`);
      const val = runNode(VAL_SCRIPT, ["--file", outCsv]);
      assert.equal(val.status, 0, `逗号小数校验往返失败: ${val.stderr}`);
      passed++;
      console.log("✅ [4/17] 逗号小数 (0,125) 生成与校验往返通过");
    }

    // 5. 反例：上游内部产品名故意拼错 -> 生成器 & 校验器均拦截并提示最接近产品名
    {
      const typoInput = JSON.parse(await fs.readFile(TWO_PROC_JSON, "utf8"));
      typoInput.processes[1].materials_fuels[0].simapro_name = "Modified catalist";
      const typoJson = path.join(tmpDir, "typo_internal.json");
      await fs.writeFile(typoJson, JSON.stringify(typoInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        typoJson,
        "--out",
        path.join(tmpDir, "typo.csv"),
      ]);
      assert.notEqual(gen.status, 0, "拼错的内部产品名应被生成器拦截");
      assert.match(gen.stderr, /Modified catalyst/);

      // 直接破坏已生成的双过程 CSV，验证校验器也能独立拦截并推荐
      const validTwoCsv = await fs.readFile(path.join(tmpDir, "two_proc.csv"), "latin1");
      const brokenCsv = validTwoCsv.replace("Modified catalyst;kg;catalyst_dose_kg", "Modified catalist;kg;catalyst_dose_kg");
      const brokenPath = path.join(tmpDir, "broken_internal_ref.csv");
      await fs.writeFile(brokenPath, brokenCsv, "latin1");
      const val = runNode(VAL_SCRIPT, ["--file", brokenPath]);
      assert.notEqual(val.status, 0, "校验器应拦截断开的内部引用");
      assert.match(val.stderr, /Modified catalyst/);
      passed++;
      console.log("✅ [5/17] 反例：拦截拼错的上游内部产品名并推荐正确名称通过");
    }

    // 6. 反例：同名占位跨类别/跨单位误合并 -> 生成器阻断
    {
      const conflictInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      conflictInput.processes[0].electricity_heat.push({
        zh_name: "冲突电力占位",
        ascii_slug: "pac_coagulant", // 与 materials_fuels 中的 TODO_LINK__pac_coagulant (material, kg) 同名但类别与单位不同
        unit: "kWh",
        amount: 0.1,
      });
      const conflictJson = path.join(tmpDir, "stub_conflict.json");
      await fs.writeFile(conflictJson, JSON.stringify(conflictInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        conflictJson,
        "--out",
        path.join(tmpDir, "stub_conflict.csv"),
      ]);
      assert.notEqual(gen.status, 0, "同名占位跨类别/跨单位冲突应被阻断");
      assert.match(gen.stderr, /发生冲突/);
      passed++;
      console.log("✅ [6/17] 反例：阻断同名占位跨类别/跨单位误合并通过");
    }

    // 7. 反例：空单位 -> 生成器 & 校验器拦截
    {
      const emptyUnitInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      emptyUnitInput.processes[0].materials_fuels[1].unit = "";
      const emptyUnitJson = path.join(tmpDir, "empty_unit.json");
      await fs.writeFile(emptyUnitJson, JSON.stringify(emptyUnitInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        emptyUnitJson,
        "--out",
        path.join(tmpDir, "empty_unit.csv"),
      ]);
      assert.notEqual(gen.status, 0, "空单位应被生成器拦截");
      assert.match(gen.stderr, /单位.*不能为空/);

      const raw = await fs.readFile(path.join(tmpDir, "placeholder.csv"), "latin1");
      const broken = raw.replace("COD, Chemical Oxygen Demand;river;kg;0.03;", "COD, Chemical Oxygen Demand;river;;0.03;");
      const badCsv = path.join(tmpDir, "broken_empty_unit.csv");
      await fs.writeFile(badCsv, broken, "latin1");
      const val = runNode(VAL_SCRIPT, ["--file", badCsv]);
      assert.notEqual(val.status, 0, "校验器应拦截空单位");
      assert.match(val.stderr, /单位不能为空/);
      passed++;
      console.log("✅ [7/17] 反例：拦截空单位通过");
    }

    // 8. 反例：零参考产出 -> 生成器 & 校验器拦截
    {
      const zeroOutInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      zeroOutInput.processes[0].products[0].amount = 0;
      const zeroOutJson = path.join(tmpDir, "zero_out.json");
      await fs.writeFile(zeroOutJson, JSON.stringify(zeroOutInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        zeroOutJson,
        "--out",
        path.join(tmpDir, "zero_out.csv"),
      ]);
      assert.notEqual(gen.status, 0, "零参考产出应被生成器拦截");
      assert.match(gen.stderr, /必须大于 0/);

      const raw = await fs.readFile(path.join(tmpDir, "placeholder.csv"), "latin1");
      const broken = raw.replace("Treated municipal wastewater;m3;1;100%", "Treated municipal wastewater;m3;0;100%");
      const badCsv = path.join(tmpDir, "broken_zero_out.csv");
      await fs.writeFile(badCsv, broken, "latin1");
      const val = runNode(VAL_SCRIPT, ["--file", badCsv]);
      assert.notEqual(val.status, 0, "校验器应拦截零参考产出");
      assert.match(val.stderr, /必须大于 0/);
      passed++;
      console.log("✅ [8/17] 反例：拦截零参考产出通过");
    }

    // 9. 反例：不完整算术表达式 (1+) -> 生成器 & 校验器拦截
    {
      const badExprInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      badExprInput.processes[0].calculated_parameters[0].expression = "1+";
      const badExprJson = path.join(tmpDir, "bad_expr_syntax.json");
      await fs.writeFile(badExprJson, JSON.stringify(badExprInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        badExprJson,
        "--out",
        path.join(tmpDir, "bad_expr_syntax.csv"),
      ]);
      assert.notEqual(gen.status, 0, "不完整表达式 1+ 应被生成器拦截");
      assert.match(gen.stderr, /语法不完整/);

      const raw = await fs.readFile(path.join(tmpDir, "placeholder.csv"), "latin1");
      const broken = raw.replace("elec_kwh_per_m3 * 1.05", "1+");
      const badCsv = path.join(tmpDir, "broken_syntax_expr.csv");
      await fs.writeFile(badCsv, broken, "latin1");
      const val = runNode(VAL_SCRIPT, ["--file", badCsv]);
      assert.notEqual(val.status, 0, "校验器应拦截不完整表达式 1+");
      assert.match(val.stderr, /语法不完整/);
      passed++;
      console.log("✅ [9/17] 反例：拦截不完整算术表达式 (1+) 通过");
    }

    // 10. 反例：未知字段 (transport) -> 生成器报错并提示正确写法
    {
      const unknownInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      unknownInput.processes[0].transport = [{ zh_name: "卡车", unit: "tkm", amount: 10 }];
      const unknownJson = path.join(tmpDir, "unknown_transport.json");
      await fs.writeFile(unknownJson, JSON.stringify(unknownInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        unknownJson,
        "--out",
        path.join(tmpDir, "unknown_transport.csv"),
      ]);
      assert.notEqual(gen.status, 0, "未知 transport 字段应被拦截");
      assert.match(gen.stderr, /未知字段 "transport"/);
      assert.match(gen.stderr, /materials_fuels/);
      passed++;
      console.log("✅ [10/17] 反例：拦截未知字段 (transport) 并提示正确写法通过");
    }

    // 11. 负向用例：JSON 中 simapro_name 含中文 -> 生成器阻断
    {
      const badInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      badInput.processes[0].simapro_name = "污水处理厂_中文名";
      const badJson = path.join(tmpDir, "bad_chinese.json");
      await fs.writeFile(badJson, JSON.stringify(badInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        badJson,
        "--out",
        path.join(tmpDir, "bad_chinese.csv"),
      ]);
      assert.notEqual(gen.status, 0, "含中文 simapro_name 应被阻断");
      assert.match(gen.stderr, /非可打印 ASCII/);
      passed++;
      console.log("✅ [11/17] 负向用例：阻断含中文 simapro_name 通过");
    }

    // 12. 负向用例：JSON 中 process_identifier 含下划线 -> 生成器阻断
    {
      const badIdInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      badIdInput.processes[0].process_identifier = "wwtp_cn_001";
      const badIdJson = path.join(tmpDir, "bad_id.json");
      await fs.writeFile(badIdJson, JSON.stringify(badIdInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        badIdJson,
        "--out",
        path.join(tmpDir, "bad_id.csv"),
      ]);
      assert.notEqual(gen.status, 0, "含下划线的 process_identifier 应被阻断");
      assert.match(gen.stderr, /仅允许纯英文字母与数字/);
      passed++;
      console.log("✅ [12/17] 负向用例：阻断含下划线 process_identifier 通过");
    }

    // 13. 负向用例：重复 Process name -> 生成器阻断
    {
      const dupInput = JSON.parse(await fs.readFile(EXAMPLE_JSON, "utf8"));
      dupInput.processes.push(structuredClone(dupInput.processes[0]));
      const dupJson = path.join(tmpDir, "dup.json");
      await fs.writeFile(dupJson, JSON.stringify(dupInput), "utf8");

      const gen = runNode(GEN_SCRIPT, [
        "--input",
        dupJson,
        "--out",
        path.join(tmpDir, "dup.csv"),
      ]);
      assert.notEqual(gen.status, 0, "重复 Process name 应被阻断");
      assert.match(gen.stderr, /重复的 Process 名称/);
      passed++;
      console.log("✅ [13/17] 负向用例：阻断重复 Process name 通过");
    }

    // 14. 负向用例：破坏 CSV（注入中文字符 + UTF-8 BOM）-> 校验器拦截
    {
      const validCsv = path.join(tmpDir, "placeholder.csv");
      const raw = await fs.readFile(validCsv, "latin1");
      const badBom = Buffer.concat([
        Buffer.from([0xef, 0xbb, 0xbf]),
        Buffer.from(raw.replace("Wastewater", "废水处理"), "utf8"),
      ]);
      const badFile = path.join(tmpDir, "broken_bom_zh.csv");
      await fs.writeFile(badFile, badBom);

      const val = runNode(VAL_SCRIPT, ["--file", badFile]);
      assert.notEqual(val.status, 0, "BOM 与中文字符应被校验器拦截");
      assert.match(val.stderr, /UTF-8 BOM/);
      assert.match(val.stderr, /非 ASCII 字符/);
      passed++;
      console.log("✅ [14/17] 负向用例：拦截 UTF-8 BOM 与非 ASCII 字符通过");
    }

    // 15. 负向用例：破坏 CSV（删除最后一个 End + 少一列）-> 校验器拦截
    {
      const validCsv = path.join(tmpDir, "placeholder.csv");
      const raw = await fs.readFile(validCsv, "latin1");
      const lastEndIdx = raw.lastIndexOf("\r\nEnd");
      const withoutLastEnd =
        raw.slice(0, lastEndIdx) + raw.slice(lastEndIdx + "\r\nEnd".length);
      const broken = withoutLastEnd.replace(
        "Treated municipal wastewater;m3;1;100%;not defined;Wastewater;Reference flow",
        "Treated municipal wastewater;m3;1;100%;not defined;Wastewater"
      );
      const badFile = path.join(tmpDir, "broken_struct.csv");
      await fs.writeFile(badFile, broken, "latin1");

      const val = runNode(VAL_SCRIPT, ["--file", badFile]);
      assert.notEqual(val.status, 0, "缺失 End 与列数错误应被校验器拦截");
      assert.match(val.stderr, /期望 7 列，实际 6 列/);
      assert.match(val.stderr, /未找到闭合的 "End"/);
      passed++;
      console.log("✅ [15/17] 负向用例：拦截缺失 End 与列数错误通过");
    }

    // 16. 负向用例：破坏 CSV（千分位逗号 + 未定义参数）-> 校验器拦截
    {
      const validCsv = path.join(tmpDir, "placeholder.csv");
      const raw = await fs.readFile(validCsv, "latin1");
      const broken = raw
        .replace(";0.015;", ';"1,200.5";')
        .replace(";elec_total_kwh;", ";undefined_param_xyz;");
      const badFile = path.join(tmpDir, "broken_expr.csv");
      await fs.writeFile(badFile, broken, "latin1");

      const val = runNode(VAL_SCRIPT, ["--file", badFile]);
      assert.notEqual(val.status, 0, "千分位逗号与未定义参数应被校验器拦截");
      assert.match(val.stderr, /千分位逗号/);
      assert.match(val.stderr, /未定义的参数: undefined_param_xyz/);
      passed++;
      console.log("✅ [16/17] 负向用例：拦截千分位逗号与未定义参数通过");
    }

    // 17. 负向用例：破坏 CSV（waste treatment + Products 混用 + 下划线 ID + unspecified 子室）
    {
      const validCsv = path.join(tmpDir, "placeholder.csv");
      const raw = await fs.readFile(validCsv, "latin1");
      const broken = raw
        .replace("Category type\r\nprocessing", "Category type\r\nwaste treatment")
        .replace(
          "Process name\r\nMunicipal_Wastewater_Treatment_1m3_CN",
          "Process identifier\r\nwwtp_cn_001\r\nProcess name\r\nMunicipal_Wastewater_Treatment_1m3_CN"
        )
        .replace("Dinitrogen monoxide;;kg;", "Dinitrogen monoxide;unspecified;kg;");
      const badFile = path.join(tmpDir, "broken_combo.csv");
      await fs.writeFile(badFile, broken, "latin1");

      const val = runNode(VAL_SCRIPT, ["--file", badFile]);
      assert.notEqual(val.status, 0, "waste treatment 混用、下划线 ID 与 unspecified 子室应被拦截");
      assert.match(val.stderr, /不允许使用 "Products" 分段/);
      assert.match(val.stderr, /仅允许纯英文字母与数字/);
      assert.match(val.stderr, /不应填 "unspecified"/);
      passed++;
      console.log("✅ [17/21] 负向用例：拦截 waste treatment 混用、下划线 ID 与 unspecified 子室通过");
    }

    // 18. 从 SimaPro CSV 提取背景库索引
    {
      const idxPath = path.join(tmpDir, "csv_index.json");
      const res = runNode(BUILD_DICT_SCRIPT, [
        "--from-csv",
        EXPECTED_PLACEHOLDER_CSV,
        "--out",
        idxPath,
      ]);
      assert.equal(res.status, 0, `从 CSV 提取背景库失败: ${res.stderr}`);
      const parsed = JSON.parse(await fs.readFile(idxPath, "utf8"));
      assert.ok(parsed.count >= 5, "应提取到至少 5 个过程条目");
      passed++;
      console.log("✅ [18/21] 从 SimaPro CSV 提取背景库索引通过");
    }

    // 19. 从 SimaPro Show as list 复制的 4 列 TSV 列表提取背景库索引
    const tsvIndexPath = path.join(tmpDir, "tsv_index.json");
    {
      const tsvPath = path.join(tmpDir, "simapro_list.tsv");
      const tsvContent = [
        "Name\tUnit\tWaste type\tProject",
        "Electricity, medium voltage {CN-CSG}| market for electricity, medium voltage | Cut-off, U\tkWh\t\tEcoinvent 3 - cut-off - unit",
        "Electricity, medium voltage {RoW}| market for electricity, medium voltage | Cut-off, U\tkWh\t\tEcoinvent 3 - cut-off - unit",
        "Polyaluminium chloride {GLO}| market for | Cut-off, U\tkg\t\tEcoinvent 3 - cut-off - unit",
        "Sodium hypochlorite, without water, in 15% solution state {GLO}| market for | Cut-off, U\tkg\t\tEcoinvent 3 - cut-off - unit",
        "Sewage sludge, 75% water {RoW}| treatment of, municipal incineration | Cut-off, U\tkg\tSewage sludge\tEcoinvent 3 - cut-off - unit",
      ].join("\n");
      await fs.writeFile(tsvPath, tsvContent, "utf8");

      const res = runNode(BUILD_DICT_SCRIPT, ["--from-list", tsvPath, "--out", tsvIndexPath]);
      assert.equal(res.status, 0, `从 TSV 列表提取背景库失败: ${res.stderr}`);
      const parsed = JSON.parse(await fs.readFile(tsvIndexPath, "utf8"));
      assert.equal(parsed.count, 5);
      passed++;
      console.log("✅ [19/21] 从 SimaPro 4 列 TSV 列表提取背景库索引通过");
    }

    // 20. 智能检索排序（CN-CSG 优先于 RoW）
    {
      const res = runNode(SEARCH_DICT_SCRIPT, [
        "--index",
        tsvIndexPath,
        "--query",
        "electricity medium voltage",
        "--geo",
        "CN",
        "--model",
        "Cut-off, U",
        "--unit",
        "kWh",
        "--format",
        "json",
      ]);
      assert.equal(res.status, 0, `检索背景库失败: ${res.stderr}`);
      const data = JSON.parse(res.stdout);
      assert.ok(data.results.length >= 2);
      assert.match(data.results[0].simapro_exact_name, /\{CN-CSG\}/);
      passed++;
      console.log("✅ [20/21] 背景库智能检索与地理优先级排序通过");
    }

    // 21. 端到端闭环：写入字典 -> 生成 0 占位符 CSV -> 校验通过
    {
      const dictPath = path.join(tmpDir, "full_dict.csv");
      const mappings = [
        ["电力", "Electricity, medium voltage {CN-CSG}| market for electricity, medium voltage | Cut-off, U", "kWh"],
        ["聚合氯化铝", "Polyaluminium chloride {GLO}| market for | Cut-off, U", "kg"],
        ["次氯酸钠", "Sodium hypochlorite, without water, in 15% solution state {GLO}| market for | Cut-off, U", "kg"],
        ["脱水污泥焚烧处置", "Sewage sludge, 75% water {RoW}| treatment of, municipal incineration | Cut-off, U", "kg"],
      ];
      for (const [alias, exact, unit] of mappings) {
        const addRes = runNode(BUILD_DICT_SCRIPT, [
          "--add-mapping",
          "--dict",
          dictPath,
          "--alias",
          alias,
          "--exact",
          exact,
          "--unit",
          unit,
          "--library",
          "Ecoinvent 3 - cut-off - unit",
        ]);
        assert.equal(addRes.status, 0, `写入字典失败: ${addRes.stderr}`);
      }

      const zeroStubCsv = path.join(tmpDir, "zero_stub.csv");
      const gen = runNode(GEN_SCRIPT, [
        "--input",
        EXAMPLE_JSON,
        "--dict",
        dictPath,
        "--out",
        zeroStubCsv,
      ]);
      assert.equal(gen.status, 0, `零占位符 CSV 生成失败: ${gen.stderr}`);
      const csvText = await fs.readFile(zeroStubCsv, "latin1");
      assert.ok(!csvText.includes("TODO_LINK__"), "全字典匹配后不应再包含 TODO_LINK__ 占位符");

      const val = runNode(VAL_SCRIPT, ["--file", zeroStubCsv]);
      assert.equal(val.status, 0, `零占位符 CSV 校验失败: ${val.stderr}`);
      passed++;
      console.log("✅ [21/22] 端到端闭环：写入字典 -> 生成零占位符 CSV -> 校验通过");
    }

    // 22. 从 SimaPro 9.0.0.48 实机 Ctrl+C 复制的完整剪贴板格式提取背景库索引
    {
      const clipPath = path.join(tmpDir, "simapro_clipboard.txt");
      const clipText = [
        "Process",
        "",
        "Category type\t原料",
        "Process identifier\tEI3ADUNI000061667502661",
        "Type\tUnit process",
        "Process name\tdichloromethane production RER",
        "System description\tEcoinvent v3",
        "",
        "Products",
        "Dichloromethane {RER}| production | APOS, U\t1\tkg\t100\tnot defined\tChemicals\\Organic\\Transformation\tEcoSpold01Location=RER",
        "\t\t\t\t\t\tProduction Volume Amount: 1.322",
        "",
        "Materials/fuels",
        "Transport, truck >20t, EURO4, 80%LF, default/GLO Mass\t3.75\t未定义\t\t\t\ttkm\t",
        "",
        "Waste to treatment",
        "Municipal solid waste {RER}| market group for municipal solid waste | APOS, U\t0.001502\t对数正态的\t1.5044\t\t\tkg\t(1,1,5,1,1,na)",
        "\t\t\t\t\t\t\tEcoSpold01Location=CH",
      ].join("\n");
      await fs.writeFile(clipPath, clipText, "utf8");

      const clipIdx = path.join(tmpDir, "clip_idx.json");
      const res = runNode(BUILD_DICT_SCRIPT, ["--from-clipboard", clipPath, "--out", clipIdx]);
      assert.equal(res.status, 0, `SimaPro 剪贴板提取失败: ${res.stderr}`);
      const parsed = JSON.parse(await fs.readFile(clipIdx, "utf8"));
      assert.equal(parsed.count, 3);
      const names = parsed.entries.map((e) => `${e.simapro_exact_name} (${e.unit})`);
      assert.ok(names.includes("Dichloromethane {RER}| production | APOS, U (kg)"));
      assert.ok(names.includes("Transport, truck >20t, EURO4, 80%LF, default/GLO Mass (tkm)"));
      assert.ok(names.includes("Municipal solid waste {RER}| market group for municipal solid waste | APOS, U (kg)"));
      passed++;
      console.log("✅ [22/22] SimaPro 实机 Ctrl+C 剪贴板文本自动提取通过");
    }

    console.log(`\n🎉 全部 ${passed}/22 项自动化测试通过！`);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`❌ 测试套件失败: ${err.message}`);
  process.exit(1);
});
