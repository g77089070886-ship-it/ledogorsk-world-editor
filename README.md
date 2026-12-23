# Ledogorsk World Editor

**Open-source 3D world-building toolkit · v2.0.0-alpha.3**

An original, lightweight browser-based editor for independent game developers, with a standalone Rust CSV loader and an Bevy 0.20.1 integration (CI compilation passed). No proprietary Zombie Yard source code or assets are included.

![Actual isometric viewport rendering of the built-in example world](docs/preview.jpg)

## Quick start

1. Download or clone this repository.
2. Open `index.html` in a modern desktop browser (Windows, Linux, or macOS).
3. Use the Windows/Linux/macOS launch scripts if desired. Load an example world or create an empty world. Use the left panels to paint, sculpt, import assets, and scatter objects.
4. Export the project JSON and save it somewhere permanent. No server, user account, or JavaScript packages are required to run the editor.

Controls: left mouse button edits, right-drag rotates, middle/Shift-drag pans, WASD pans, scroll zooms, Ctrl+Z undoes, Ctrl+Y redoes. 2D mode provides a straight overhead view. The object inspector edits coordinates, elevation offset, rotation, and scale. Russian and English UI are available.

## 2.0 alpha workspace

Alpha 4 replaces terrain blocks with a continuous triangulated surface and interpolated seasonal color, sunlight and lamp fields. The grid is off by default; turn it on to edit individual cells. High-quality close-up views include organic procedural tree and rock geometry, house details and decorative grass. Imported GLB models remain supported. The Bevy plugin generates a matching half-cell mesh, places objects with surface_height_at and preserves the original discrete height_at lookup. Distant editor views simplify geometry; Canvas fallback approximates vertex shading. Bevy still uses built-in marker geometry for objects unless custom assets are imported. JSON/CSV formats are unchanged; older loaders still render the original stepped surface.

Alpha 3 introduces summer, autumn and winter palettes, directional sunlight, adjustable sun angle, warm night lighting, approximate terrain shadows and procedural detail textures. High-quality 3D mode uses these effects; switch Quality off for fast editing. At distant zoom the renderer automatically uses simpler materials. The ground shadows are a lightweight approximation, not full shadow mapping or a PBR material system. Optional environment settings are preserved in v2 JSON and default safely on older maps. The Bevy example uses the exported season, sunlight direction and night lamps; the game can implement its own lighting system.

Alpha 2 extends the maximum map size to 256×256 (65,536 cells) in the editor, classic Rust CSV reader and Bevy JSON parser. The viewport skips off-screen 16×16 terrain chunks and built-in objects, suppresses fine grid lines when zoomed far out, and reports processed chunks and CPU frame time. Far-zoom 2D maps larger than 128×128 use a pixel-raster overview, preserving exact tile picking without generating the entire terrain mesh. 3D overview still processes all visible tiles; infinite streaming is not implemented. Circle/square terrain brushes support paint radius, target elevation and deterministic noise. A large built-in demo is available. Large maps require this version or newer; the existing 1.0 parser cannot open dimensions above 128.

- Docked asset catalog with generated geometry previews and search.
- Scene hierarchy grouped by object kind, with search and editor-only group visibility.
- Selected-object names in the existing version 2 JSON format, optional for old maps.
- Drag handles for axis-constrained movement, yaw rotation and uniform scale; optional snapping.
- Toggle tool, scene and asset panels independently.

This alpha is developed separately from the 1.0 main branch. Group visibility is a viewport aid and does not affect export. The Bevy loader ignores optional object names; it still consumes v2 worlds.

## Current features

- Isometric 3D preview with a WebGL2 depth-tested backend and automatic Canvas fallback, orbit, pan, zoom, grid, and 2D editing.
- Elevation brushes (raise, lower, smooth, flatten), seeded hills, terrain color palette, fill.
- Built-in low-poly trees, pines, rocks, houses, cars and lamps; seeded vegetation scattering.
- Import GLB and embedded-buffer glTF 2.0 triangle meshes, with transformed geometry, material colors and embedded PNG/JPEG base-color textures in GPU mode.
- Day/night, light intensity, fog and animated rain/snow previews; wind controls particle slant.
- Versioned JSON, backward-compatible v1 map import, classic CSV, elevation CSV, and object CSV.
- Project autosave in browser storage, undo/redo, project resizing, optional file-picker save, online version check, and separate-directory Python updater.
- Import local OpenStreetMap Overpass JSON containing way geometry. For example, export a small bounding box using Overpass Turbo and `out geom;`. Retain the imported attribution in derivative map data; exports based on OpenStreetMap may have ODbL obligations. See [OpenStreetMap attribution and license](https://www.openstreetmap.org/copyright).

## Integration with Rust and Bevy

Classic CSV exports (`x,y,tile`) still work with the dependency-free Rust loader in `rust-loader`. Elevation CSV uses `x,z,tile,height`. In v2 JSON, terrain and elevation arrays use row-major coordinates, with origin at the top left; object X/Z positions are grid units, Y is an offset above terrain, rotation is degrees, and scale is a multiplier.

### Bevy 0.20.1 (experimental)

Add the local crate:

```toml
[dependencies]
bevy = "0.20.1"
ledogorsk-bevy = { path = "path/to/ledogorsk-world-editor/bevy-plugin" }
```

```rust
use bevy::prelude::*;
use ledogorsk_bevy::LedogorskPlugin;

fn main() {
    App::new()
        .add_plugins(DefaultPlugins)
        .add_plugins(LedogorskPlugin::from_path("world.json", 1.0).expect("valid world"))
        .run();
}
```

Add a camera and lights to your app, or use the supplied viewing example:

```sh
cargo run --manifest-path bevy-plugin/Cargo.toml --example view_world -- /path/to/world.json
```

The plugin creates 16×16 terrain mesh chunks with vertex colors, imports stored model geometry and embedded base-color textures, and spawns identifiable placeholder entities for built-in objects. Weather previews are editor-specific. The Bevy crate passes CI compilation for all targets, including the example; it has not yet been manually run on target hardware; the former individual tile entities are replaced by chunk entities.

## Development and tests

```sh
node --test test/*.test.js
python3 -m unittest discover -s tools -p 'test_*.py'
cargo test --manifest-path rust-loader/Cargo.toml
cargo check --manifest-path bevy-plugin/Cargo.toml --all-targets
```

Optional browser smoke test (install Playwright and Chromium first):

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tools/browser-smoke.cjs
```

[GitHub Actions](https://github.com/g77089070886-ship-it/ledogorsk-world-editor/actions/runs/51299531113) passed JavaScript, updater, Chromium browser, Rust loader, and Bevy compilation checks for the candidate. The project is in early development and does not claim download or adoption metrics.

## Limitations and roadmap

The WebGL2 backend rasterizes depth-tested surfaces and supported base-color textures; CPU projection and a Canvas fallback remain. This editor is scoped to tile maps up to 256×256. Imported geometry is normalized to editor scale. PBR maps, skeletal animation, external GLTF buffers, photorealistic weather, native installers and infinite-world streaming are outside this release. Browser storage is best-effort; use JSON files as backups. The optional updater extracts a new copy without overwriting your current installation.

For detailed controls and update instructions, see [User guide (English/Russian)](docs/USER-GUIDE.md). For validation gates, see [Release checklist](docs/RELEASE-CHECKLIST.md). This **alpha preview** is not a stable release. The 1.0 release checklist below describes the earlier milestone.

## License

MIT (see LICENSE). The license covers the original editor code, not imported third-party assets or map data.
