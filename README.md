# Ledogorsk World Editor

**Open-source 3D world-building toolkit · v0.6.0**

An original, lightweight browser-based editor for independent game developers, with a standalone Rust CSV loader and an experimental Bevy 0.20.1 integration. No proprietary Zombie Yard source code or assets are included.

![Actual isometric viewport rendering of the built-in example world](docs/preview.jpg)

## Quick start

1. Download or clone this repository.
2. Open `index.html` in a modern desktop browser (Windows, Linux, or macOS).
3. Load an example world or create an empty world. Use the left panels to paint, sculpt, import assets, and scatter objects.
4. Export the project JSON and save it somewhere permanent. No server, user account, or JavaScript packages are required to run the editor.

Controls: left mouse button edits, right-drag rotates, middle/Shift-drag pans, WASD pans, scroll zooms, Ctrl+Z undoes, Ctrl+Y redoes. 2D mode provides a straight overhead view. The object inspector edits coordinates, elevation offset, rotation, and scale. Russian and English UI are available.

## Current features

- Isometric 3D preview with orbit, pan, zoom, grid, and 2D editing.
- Elevation brushes (raise, lower, smooth, flatten), seeded hills, terrain color palette, fill.
- Built-in low-poly trees, pines, rocks, houses, cars and lamps; seeded vegetation scattering.
- Import GLB and embedded-buffer glTF 2.0 triangle meshes, with basic transformed geometry preview.
- Day/night, light intensity, fog and static rain/snow previews; wind controls particle slant.
- Versioned JSON, backward-compatible v1 map import, classic CSV and elevation CSV.
- Project autosave in browser storage, undo/redo, project resizing, and optional online version check.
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

The plugin spawns elevated terrain columns and placeholder entities with identifying components; it is not a complete asset/material or weather importer. Replace placeholders with your game's own meshes and add renderer-specific features. The Bevy crate is experimental pending compilation/CI verification.

## Development and tests

```sh
node --test test/*.test.js
cargo test --manifest-path rust-loader/Cargo.toml
cargo check --manifest-path bevy-plugin/Cargo.toml --all-targets
```

Optional browser smoke test (install Playwright and Chromium first):

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tools/browser-smoke.cjs
```

GitHub Actions defines JavaScript, browser, Rust and Bevy checks. The project is in early development and does not claim download or adoption metrics.

## Limitations and roadmap

The preview uses a depth-sorted software renderer, not a GPU game-engine renderer. It is intended for light maps up to 128×128 tiles. Imported textures, animation, external glTF buffers, physically simulated weather, seamless terrain, large-world streaming, native installers and automatic installation of updates are not implemented yet. Local browser storage is best-effort; use JSON export as a backup. The online update checker only reports versions; download a new copy from GitHub to update.

## License

MIT (see LICENSE). The license covers the original editor code, not imported third-party assets or map data.
