# 异形魔方的阶数支持

镜面与十二面体系列支持 2–12 阶；金字塔采用均匀三角网格的 3–12 层模型，包含四层 Master Pyraminx 与五层 Professor Pyraminx。范围是本应用已验证的模拟能力，不表示其他阶数或不同机构的变体不存在。

## 模型

镜面：保留原二、三阶数据和动作索引，扩展 n 阶表面实体及各轴独立内层。非对称外壳与对称内部切面使块形变化可按刚体朝向计算。所有层的贴色置换均与独立 CuboidModel 核对；形状目标仍为完整立方体。二阶面先、三阶 CFOP 的现有求解入口保留，高阶明确提供按记录逆序还原，未把逆序标成通用公式法。

金字塔：每面 n² 小三角形。顶点轴转动 120°，小尖角为深度 1；保留原 U/L/R/B 及小写尖角动作索引。高阶追加独立层与包含上层的连层动作。实际分割高度从完整四面体高度推导，不把旧三阶表面当贴图放大。

十二面体：取 m=floor(n/2)，阈值 h_j=1-0.28(j+1)/m，在正十二面体十二个全局面法向上构造奇阶 2m+1 骨架。signature 记录实体对各切面层级的归属，相同 signature 的贴片一起移动。奇阶每面 1+5m(m+1) 格；偶阶删除中心、正中棱和 T 中心轨道，仅保留 signature 有三个正项的实体。偶阶每面 5m² 格：二阶 5、四阶 20、六阶 45。偶阶显示为每个五边形五个角扇区中的 m×m 双线性四边形网格，填满整个面；保留骨架逻辑中心计算转动，显示中心不能替代逻辑中心。内层及连层保持 72° 转动。

所有支持阶数已验证完整动作周期、置换双射和逆转。偶阶十二面体另核对显示多边形旋转后顶点集合准确落在目标贴片上，以及同一实体的所有贴片一致被选择。几何模型不等同于实物内部制造图，也不声明切面深度是某款商品的唯一尺寸。

## 操作与数据

类型选择区新增阶数输入、应用按钮及常用阶数。预览保留画线、方向箭头、内层/连层下拉、上一步、下一步、运行与重置。画线根据真实分块选择层，高阶三角网格优先选被触及的独立层。

cube-types-v1 增加 orderBanks，按类型和阶数分别保存状态与完整路线。旧 mirrorOrders 和无阶数的旧三阶存档兼容。路线签名和名称包含全部类型的阶数，跨阶加载先拒绝，内层映射保留深度、连层范围及有向转角。公共 v4 备份包含全部分阶存档。数值输入无效时不替换现有模型。

## 参考与验证

- 四阶镜面实物：https://monterubik.me/en/shengshou-4x4-mirror-blocks-cube-en
- 金字塔高阶层数：https://www.speedsolving.com/wiki/index.php/Pyraminx
- 十二面体阶数、四阶 20 格与五阶 31 格：https://hjreggel.net/fun/fc_minx.html
- Master Kilominx 的删轨道与扩展结构：https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=%3D2325
- cubing.js 的 Kilominx 排除中心/棱轨道参考：https://github.com/cubing/cubing.js/blob/main/src/cubing/puzzles/implementations/kilominx/index.ts

测试：test-special-orders.cjs、qa-special-orders.cjs；并回归类型、路线回放、路线库、备份和三维画线。浏览器验证四/五/十二阶、独立分阶保存、内层画线、还原、导出导入和手机布局。
