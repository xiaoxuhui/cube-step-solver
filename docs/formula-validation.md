# 公式输入改动的验证记录

任务基线：`58f95d1904c32d6ecc9419f68eb60ee4eb0e01bd`，main，开始时没有未提交改动。

## 本次功能

- 括号正整数重复、嵌套、组内加号并行、SQ 带符号的上下环组合。
- 宽层大小写别名、奇数阶正中层与全部内层块的明确区分。
- 镜面及已对齐鬼魔方的宽层和内层块保留为一步同时执行，混用加号时也不拆散。
- 空组、无效重复次数、过深嵌套、超量展开、层重叠及 SQ 后续受阻均在加载前拒绝。
- 浏览器实际运行、撤销、重做、重置、刷新恢复、移动端布局验证。

## 完整回归

使用当前机器已有的 Playwright 与 Chrome，通过项目的共享浏览器入口运行：

```powershell
$env:NODE_PATH='D:\soft\conway-life-game\node_modules'
$env:CUBE_CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:CUBE_QA_DIR='D:\soft\.task-artifacts\cube-full-checks'
node scripts\run-checks.cjs --jobs=2
```

最终完整执行结果：39 个逻辑入口、51 个浏览器入口均通过；4 个诊断入口退出正常，但其测量数据需另行解释，不能将退出成功当作诊断案例全部正确。

完整记录：`D:\soft\.task-artifacts\cube-full-checks\cube-qa-q9UdOK\results.json`。截图、下载文件、诊断 JSON 和中途停止的检查记录均保存在仓库外的任务目录中。

## 基线中已有的诊断偏差

在保留的独立快照 `D:\soft\.task-artifacts\cube-baseline-58f95d1-formula` 上，用同一浏览器环境运行以下命令：

```powershell
node qa-gesture-pointer.cjs
node qa-gesture-matrix.cjs
node qa-manual-angles.cjs
```

- 实际指针诊断：64 条记录，18 条符合诊断预期，17 条拒绝，29 条转向与诊断预期不同。
- 轨迹切线诊断：2016 条记录；576 条被该诊断认定为明确方向，其中 43 条被拒绝，0 条接受了不同方向。视角矩阵误差检查没有异常。
- 旧手势辅助函数角度诊断：2520 条记录，1464 条被诊断认定方向明确，其中 668 条与其预期不同。

三份完整结果已分别逐条与任务基线做深比较，数据完全相同。本次没有修改画线识别代码。上述诊断按单点切线生成预期，当前交互使用实际两格接触；偏差的具体原因仍需独立逐项分析，保留为已有诊断问题，不记作本次公式功能通过的案例。

基线快照没有未提交改动或独有提交，按仓库规范保留。对照原始数据位于 `D:\soft\.task-artifacts\cube-gesture-baseline`。

另发现旧 `test-first-completion.cjs` 写死了已不存在的浏览器依赖路径；已单独改用 `browser-support.cjs`，保留其原有断言，并在完整回归中通过。

本次只同步源码与本地页面，没有打发布标签、打包或手动发布线上版本。
