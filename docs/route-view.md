# Viewing saved routes

The route library's “查看” action temporarily displays a saved route using the existing application workbench. It uses the same model, rendering, arrows, unfold views and previous/next/run/reset controls as ordinary operation. The old separately drawn playback dialog has been removed. “加载” retains its existing behavior of applying saved moves to the current puzzle in its current direction.

`route-view.js` reconstructs the route origin, converts the current camera orientation between renderer conventions, and mounts the actual page in an inline frame. The original workbench remains in memory while hidden, preserving computed plans, cursor, view, inputs and preferences. “退出查看” disposes of the preview and restores the original workbench and scroll position. It works during playback as well as while preparing a route.

Only six puzzle-state keys use `RouteView.storage`. Outside a preview this delegates directly to local storage. Inside a preview they read and write an isolated in-memory state initialized through a per-tab session token. The real puzzle saves and route library remain untouched; automatic route archiving is disabled in the preview. Closing or refreshing the parent page cannot leave preview state in the user's original saves. Session setup is removed on exit, and stale setup is cleaned on the next parent-page load.

The preview retains all recorded moves even when it passes through a solved state. Normal and huge puzzle origins are reconstructed by undoing the completed part of the saved journal, including ignored-color memory. Special and compound puzzles begin at their recorded base with cursor zero. Native directions are preserved; the camera is converted without remapping the route itself. Large puzzles use their actual scalable main renderer.

The blueprint section has a persistent “展开图纸 / 收起图纸” header. Fresh profiles start collapsed. Collapsing hides the generated shape, tables and brick assembly reference together while preserving blueprint data and assembly progress. It also stops the brick bearing animation and embedded tutorial playback. The header stays reachable while scrolling through expanded content.

Checks: `test-route-view.cjs` covers camera equivalence across normal, huge, special and compound renderers, exact route origins and ignored-color memory. `qa-route-playback.cjs` exercises the shared controls and exact save/live-state preservation. The ghost/SQ, compound, blueprint and existing-brick browser suites cover the remaining model variants and collapse/reopen persistence on desktop and mobile.
