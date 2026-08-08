# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

"Estación Final" (`EstacionFinal`) is a VST3 audio mastering plugin built with the JUCE framework (C++20). It runs on a DAW's master bus, continuously analyzes the mix (loudness, true peak, spectral balance), reports findings with mandatory technical justification, and — on user request — applies an automatic corrective mastering chain. All source comments, UI strings, and design docs in this repo are in Spanish; preserve that convention when editing existing files.

Core product concepts (also reflected in the code's naming):
- **Semáforo** (verde/amarillo/rojo): overall mix health indicator.
- **Destino** (Spotify, Club, CD, etc.): the target loudness/true-peak profile the mix is judged against.
- **"HACERLO MEJOR"**: the button that triggers `MasteringChain` to compute and apply a corrective plan from the current diagnosis.
- **"¿POR QUÉ?"**: every finding must carry a deterministic, measurement-based explanation string — never an invented or arbitrary one.
- **"COMPARAR" / "RESTAURAR"**: A/B bypass and revert-to-original controls for the correction chain.

## Build

This is a CMake + JUCE project. JUCE is not vendored; it's expected either as a git submodule at `libs/JUCE` or discoverable via `find_package(JUCE CONFIG REQUIRED)`.

```bash
# One-time: fetch JUCE if not already present as libs/JUCE
git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git libs/JUCE

# Configure + build (Release)
cmake -B build -S .
cmake --build build --config Release
```

The build produces a VST3 target named `EstacionFinal` (product name `Estacion Final`, bundle ID `com.edubeatsmusic.estacionfinal`). `COPY_PLUGIN_AFTER_BUILD` is enabled, so a successful build also installs the VST3 into the system plugin directory.

There is no test suite, linter, or CI step beyond compilation — `.github/workflows/main.yml` builds a Release VST3 on `windows-latest` (Visual Studio 2026 generator) on every push to `main`/`master` and uploads the `.vst3` as a workflow artifact. Treat "does it build" as the primary correctness signal.

Linux is only supported as a local dev/validation environment, not the shipping target: `CMakeLists.txt` links `harfbuzz` explicitly via pkg-config on Linux only, to work around a JUCE font-linking issue (`hb_buffer_destroy` undefined reference) that doesn't occur on Windows (which uses DirectWrite/GDI instead).

When adding a new `.cpp`/`.h` pair under `Source/`, register it in `target_sources(EstacionFinal ...)` in `CMakeLists.txt` — CMake does not glob sources automatically.

## Architecture

Signal/data flow through the plugin, top to bottom:

```
processBlock (audio thread)
  -> MixAnalysisEngine.processBlock   (DSP/LoudnessAnalyzer, TruePeakDetector, SpectralAnalyzer)
  -> MasteringChain.process           (applies plan built earlier, if enabled)

GUI thread (juce::Timer, ~30 Hz)
  -> MixAnalysisEngine.getSnapshot()  -> MixAnalysisSnapshot (immutable, lock-free-ish via SpinLock)
  -> PluginEditor / MainPanel updateFromSnapshot(...)
  -> user presses "HACERLO MEJOR"
     -> MasteringChain.updatePlanFromSnapshot(snapshot, intervencion01)  // NOT called from audio thread
```

**Hard invariant: the audio thread never blocks or allocates.** `MixAnalysisEngine::processBlock` and `MasteringChain::process` must stay allocation-free and lock-free (beyond the `SpinLock` guarding snapshot reads/writes). Anything heavier — building explanation strings, recomputing a mastering plan, disk I/O — happens on the message/GUI thread or `pollAndRecordLearning`, and is communicated back via snapshot/atomic state, not by touching the audio thread's data structures directly.

**Findings are never invented.** `MixFinding` (`Source/Analysis/MixDiagnosis.h`) requires `measuredValueDb`/`frequencyHz` to come from real DSP measurements (LUFS, true peak, per-band spectral energy). `MixAnalysisEngine::buildExplanation` generates the "¿POR QUÉ?" text deterministically from those measured fields — don't add findings or explanation text that isn't derived from an actual measurement.

**Sub-modules never decide what to do — they only execute a plan.** e.g. `DynamicEQ` doesn't decide which bands need correction; `MasteringChain::updatePlanFromSnapshot` derives the plan from `MixAnalysisSnapshot` and pushes it down to each processing module (`DynamicEQ`, `MasteringCompressor`, `HarmonicSaturator`, `StereoImager`, `TruePeakLimiter`). Keep that separation when modifying either the diagnosis side (`Analysis/`) or the correction side (`Mastering/`).

### Layer breakdown

- **`Source/DSP/`** — Low-level measurement primitives: `LoudnessAnalyzer` (LUFS/LRA, ITU-R BS.1770-style), `TruePeakDetector`, `SpectralAnalyzer` (6-band energy: Sub, Bass, LowMid, Mid, HighMid, Air). No decision logic here, just measurement.
- **`Source/Analysis/`** — `MixAnalysisEngine` orchestrates the DSP analyzers, evaluates results against the active `Destino` target, and produces a `MixAnalysisSnapshot` (`MixDiagnosis.h`) full of `MixFinding`s and a `SemaphoreState`. This is the read side.
- **`Source/Mastering/`** — `MasteringChain` orchestrates the fixed processing order EQ → Compression → Saturation → Stereo Image → True Peak Limiter → final control (the "vagones" from the spec). It converts a snapshot into a correction plan and applies it with internal dry/wet crossfade smoothing (`mixRampSeconds`) to avoid clicks when engaging/bypassing. This is the write side.
- **`Source/Learning/`** — `ProducerProfile`: a persistent per-user JSON profile (no DB) tracking sessions, findings found/corrected per category, and destino usage, for the "Motor de Aprendizaje" (personalized recommendations). Multiple plugin instances merge changes additively on save, serialized with a `juce::InterProcessLock`; writes are atomic (temp file + rename).
- **`Source/GUI/`** — `PluginEditor` is the main screen (logo, semaphore, destino/LUFS/true peak/headroom readout, the 5 primary action buttons). `MainPanel` hosts `NavigationPanel` (left-side menu) plus one of 8 `SectionView`-derived views (`Source/GUI/Views/`: Analysis, Route, Destino, Inspection, Master, Report, Config, About) shown at a time based on the selected nav index. GUI refresh is driven by the same ~30 Hz `Timer` in `PluginEditor`; never poll or update from the audio thread.
- **`Source/PluginProcessor.{h,cpp}`** — The `juce::AudioProcessor` entry point; owns `MixAnalysisEngine`, `MasteringChain`, `ProducerProfile`, and the `AudioProcessorValueTreeState` (`apvts`). Exposes the public API the GUI calls (`getCurrentSnapshot`, `requestAutoMaster`, `restoreOriginal`, `setCompareBypassed`, `pollAndRecordLearning`). Also runs a `juce::Timer` on a 2-minute interval to periodically persist `ProducerProfile`.

When adding a new mix-quality check, the typical path touches: a `DSP/` analyzer (if a new measurement is needed) → a new `FindingCategory`/evaluator in `MixAnalysisEngine` → (if it should be auto-correctable) a plan field in the relevant `Mastering/` module → a display surface in the matching `GUI/Views/*View`.
