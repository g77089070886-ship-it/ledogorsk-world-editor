# Changelog

## 2.0.0-alpha.4 — continuous terrain

- Grid hidden by default; optional editing outlines show cell boundaries only.
- Continuous triangulated elevations, blended terrain vertex colors, soft interpolated light fields and a world-space detail texture.
- More organic procedural trees and rocks, house windows and doors, decorative grass at close range.
- Bevy chunk mesh uses the same half-cell height interpolation and blended colors; object placement adapts to the surface.
- JSON v2 and CSV remain unchanged. Previous loaders still render stepped heights. Procedural preview vegetation and detail geometry are not exported as separate models.

## 2.0.0-alpha.3 — light and seasons

- Seasonal terrain and foliage colors, procedural surface detail, winter ground and roofs.
- Adjustable sun azimuth and time of day, face lighting, approximate ground shadows and warm street lighting.
- High/fast viewport quality, improved weather particle distribution, optional environment fields with backward-compatible defaults.
- Bevy seasonal terrain palette and example scene sunlight and point lights.

## 2.0.0-alpha.2 — larger worlds and terrain tools

- Up to 256×256 maps across editor, CSV loader and Bevy parser.
- Conservative viewport culling of terrain chunks and built-in objects; auto-fit, precise 2D picking, visible chunk and CPU timing counter.
- Circle and square terrain brushes, paint radius, fixed target elevation, deterministic noise, patch-local sculpting.
- Large demo map, fast pixel-raster 2D overview, improved GPU context restoration path. Existing maps remain compatible; maps larger than 128 require Alpha 2 or newer.


## 2.0.0-alpha.1 — development preview

- Reworked workspace, collapsible docks, searchable asset previews, searchable grouped scene hierarchy.
- Editor-only layer visibility, optional object names, X/Y/Z movement and yaw/scale controls with snapping.
- Retains map schema v2 and all existing 1.0 features. Larger worlds, physics, lighting upgrades and game/AI integration remain future work.

## 1.0.0-rc.1 — release candidate

- WebGL2 depth-tested rendering with embedded base-color textures and Canvas fallback.
- Animated weather overlay, object duplication, unused asset removal, object CSV and file-picker save.
- Bevy chunk terrain and imported geometry/texture pipeline.
- Cross-platform launcher scripts, safe staged Python updater, bilingual user guide.
- Added unit tests and release gate checklist. All automated CI checks passed (20 JavaScript tests, 4 updater tests, Chromium smoke test, Rust loader tests, Bevy all-targets compilation). Stable release remains pending manual platform, GPU and performance checks.


## 0.6.0 — development preview (2026-12-23)

- Added software-rendered isometric viewport, orbit/pan/zoom and 2D view.
- Added version 2 project format with elevations, transformable objects, mesh geometry and environment metadata.
- Added terrain brushes, seeded hills and vegetation, GLB/embedded GLTF and local Overpass JSON import.
- Added environment previews, Russian interface, local autosave, online update check.
- Added experimental Bevy 0.20.1 plugin and viewer example.
- Retained legacy CSV exports and v1 project import.
- Added model, terrain and renderer tests and CI browser/Bevy checks.

Validation: 16 Node tests passed locally; actual example viewport rasterized and visually checked. Full browser smoke test and Rust/Bevy compilation require a working Chromium and Rust toolchain, which were unavailable in the development environment.

## 0.1.0

Offline 2D editor, JSON/CSV export, undo/redo, Rust CSV reader.
