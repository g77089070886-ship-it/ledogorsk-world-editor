# Ledogorsk World Editor

A lightweight, offline tile-map editor for independent game developers. This is an original, standalone open-source companion project to the Zombie Yard development effort, not the proprietary game editor or its assets.

## Quick start

Open `index.html` in a modern desktop browser. No account, server, installation, or external JavaScript packages are required.

- Paint terrain with a mouse, touch, or keyboard.
- Fill connected regions, undo and redo edits, and resize maps up to 128 × 128 tiles.
- Import and export versioned JSON or export a coordinate-based CSV file.
- Load the built-in example to explore the workflow.

## Rust and Bevy integration

The optional `rust-loader` crate has no dependencies and reads CSV exports into typed terrain tiles. Add the crate as a local path dependency in your Rust project:

```toml
[dependencies]
ledogorsk-map = { path = "path/to/ledogorsk-world-editor/rust-loader" }
```

```rust
let tiles = ledogorsk_map::parse_csv(&std::fs::read_to_string("tiles.csv")?)?;
for tile in tiles {
    let (x, z) = tile.world_xz(2.0);
    // Spawn your own Bevy entity at (x, height, z), using tile.terrain.
}
```

The loader is engine-independent; it does not itself spawn Bevy entities. JSON uses row-major tile order and grid origin (0, 0) at the top left. CSV has the header `x,y,tile`.

## Development and tests

Run `node --test test/map.test.js` (Node.js 18+) for the map core and `cargo test --manifest-path rust-loader/Cargo.toml` for the Rust loader. The project is an initial release, with no claimed adoption or download metrics.

Suggestions and contributions are welcome. Keep proposals focused on reusable mapping tools that can benefit other independent game developers. No proprietary Zombie Yard source code, story, or game assets are included.

## License

MIT. See LICENSE.
