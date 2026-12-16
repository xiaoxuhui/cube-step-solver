# Ghost and SQ models

The type selector includes `ghost` (orders 2–12, including 5) and `square` (SQ-1 and SQ-2). SQ's order field selects a model variant, not an arbitrary layer count. Each model/order has separate saved state and history. Existing normal, mirror, megaminx, pyraminx and compound saves retain their format.

## Generic N-order Ghost

This is an independently constructed parametric shape modification, not a dimensional replica of a particular retail Ghost. An oblique, translated cube is clipped against layer cells to produce closed rigid convex pieces. Exterior surfaces are silver; internal cut faces are dark. The solved test checks the actual exterior planes and orientation, including asymmetric center orientation, rather than six uniform sticker colors.

Its home layer offsets repeat −30°, 0°, +30°. `G1` through `Gn` rotate individual Y layers in 30° increments. These angles are this simulator's chosen mechanism parameters, not a universal specification for commercial Ghost puzzles. X/Z quarter turns are permitted when all Y layer offsets agree; Y turns and layer alignment moves remain available. A common nonzero phase changes the physical X/Z rotation axes consistently. “加载错层对齐步骤” loads moves into the existing playback controls; it does not move the puzzle immediately or count alignment as solving.

Reference for the shape modification and the need for alignment and center orientation: [Ruwix Ghost cube](https://ruwix.com/twisty-puzzles/3x3x3-rubiks-cube-shape-mods-variations/ghost-cube/). Actual fifth-order Ghost puzzles exist: [Lee 5×5 Ghost](https://strefa-kostek.pl/en/lee-5x5-ghost-cube-7211.html). Geometry and code here are original; no proprietary simulator code is included.

## SQ-1 and SQ-2

SQ-1 has eight 60° corner pieces, eight 30° edges and two middle halves. SQ-2 divides each corner into two distinct 30° pieces. A layer rotation keeps each piece's original rigid shape. `/` rotates one complete side by 180°, exchanging six angular units between top and bottom in reverse order and physically flipping the corresponding middle half. SQ-1 rejects a slash when either cutting seam passes through a corner. SQ-2 permits all cuts at the 30° detents.

`(a,b)` is one recorded action containing top and bottom rotations in 30° units. Standard positive top/bottom directions are opposite when viewed from above. Formula actions must be separated by spaces, for example `(1,-1) /`; do not place a space inside the pair. `U`, `D`, their counts/prime forms, and `/` are also supported. A whole formula is checked before recording or replacing a route. Invalid moves leave the model and history unchanged.

Sources: [Jaap's Square-1](https://www.jaapsch.net/puzzles/square1.htm), [Jaap's Square-2](https://www.jaapsch.net/puzzles/square2.htm), [WCA notation 12c](https://www.worldcubeassociation.org/regulations/#12c).

## Playback, rendering and persistence

Both kinds use the existing undo, next, run, reset, draw-to-turn, direction preview, speed and route-library controls. Their notation uses fixed mechanism directions independent of the viewing angle. Recorded native move fields, Ghost phases reconstructed from history, order banks and routes survive version-4 backup export/import. Route viewing temporarily loads the saved path into the same application interface and playback controls. Its model state stays separate; exit restores the original live workbench and camera.

Restoration currently reverses the known legal operation history and stops at the first solved state. It is explicitly labelled “按记录计算还原”; it is not an arbitrary-state formula solver. Random scrambles only generate legal native moves. Blueprints export each rigid piece, including both SQ middle halves, as a static shape reference; they do not claim a tested physical mechanism.

Ghost and SQ use depth-tested WebGL rendering, with a per-pixel software fallback. Selection highlights share the depth test; direction arrows remain a screen overlay. This prevents hidden cut faces and highlighted internal pieces from painting through the exterior.

Validation: `node --test test-ghost-square.cjs test-depth-view.cjs`, `node qa-ghost-square.cjs`, plus the existing model, route, backup, blueprint and gesture regression suites. Browser QA uses an isolated test origin and does not overwrite the live user's saves.
