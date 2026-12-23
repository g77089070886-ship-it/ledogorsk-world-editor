# Release candidate acceptance checklist

The project is intentionally labelled 1.0.0-rc.1 until release gates are green.

- [x] Map/mesh/terrain/GPU-buffer unit tests
- [x] Updater extraction, version and traversal tests
- [x] Syntax checks and static DOM ID verification
- [ ] Real Chromium browser smoke test, including WebGL and software fallback
- [ ] Rust CSV loader compilation and tests
- [ ] Bevy 0.20.1 plugin and viewer example compilation
- [ ] Manual Windows and macOS/Linux launch and file-save checks
- [ ] Manual GPU texture/context-loss test and medium-to-large world profiling

The candidate is not a stable 1.0.0 release until these checks are completed. No adoption, performance or platform certification is claimed.
