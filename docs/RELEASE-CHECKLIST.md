# Release candidate acceptance checklist

The project is intentionally labelled 1.0.0-rc.1 until release gates are green.

- [x] Map/mesh/terrain/GPU-buffer unit tests
- [x] Updater extraction, version and traversal tests
- [x] Syntax checks and static DOM ID verification
- [x] Real Chromium browser smoke test, including WebGL and software fallback
- [x] Rust CSV loader compilation and tests
- [x] Bevy 0.20.1 plugin and viewer example compilation
- [ ] Manual Windows and macOS/Linux launch and file-save checks
- [ ] Manual GPU texture/context-loss test and medium-to-large world profiling

CI evidence: [successful run 51299531113](https://github.com/g77089070886-ship-it/ledogorsk-world-editor/actions/runs/51299531113) (20 JavaScript tests, 4 updater tests, Chromium browser smoke test, Rust loader tests, and Bevy all-targets compilation).

The candidate is not a stable 1.0.0 release until these checks are completed. No adoption, performance or platform certification is claimed.
