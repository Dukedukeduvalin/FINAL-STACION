# TWINS

**Play Ideas. Not Notes.**

TWINS is not a virtual piano. It's a MIDI performance engine: one key press
produces one musically-correct chord, voiced with real voice leading, over a
smart bass line — for any scale, any root, changed instantly, without ever
leaving the home row.

TWINS generates MIDI only. It plugs into whatever instrument you already use
(Kontakt, Omnisphere, Serum, FL Keys, Nexus, Pigments...) — TWINS drives the
harmony, your sound library provides the tone.

## What's implemented right now

Everything in `Source/Core` and `Source/KeyboardEngine` is real, working,
JUCE-independent C++ that ships with unit tests proving it against the exact
behaviour described in the product spec (see `Tests/CoreEngineTests.cpp` —
build and run it, no plugin SDK required):

- **ScaleEngine** — 50+ scales (major/minor modes, jazz melodic/harmonic-minor
  modes, pentatonics, Middle-Eastern/Indian/Eastern-European scales,
  octatonic/whole-tone/bebop). Data-driven table, so growing toward a 100+
  library is adding rows, not new engine logic.
- **ChordEngine** — 20+ fixed chord qualities, plus the core innovation:
  **diatonic chord stacking**. A key press stacks thirds directly out of the
  active scale, so the chord quality (major/minor/dim/aug) is *derived*, never
  hand-picked — it is structurally impossible to play a wrong chord.
- **KeyboardEngine** — maps `Z S X D C V G B H N J M` / `Q 2 W 3 E R 5 T 6 Y 7 U`
  onto one piano octave's white/black key geometry. White-key positions are
  the seven diatonic chords; black-key positions are secondary dominants
  targeting the next diatonic chord, so nothing is a dead key.
- **VoiceLeadingEngine** — always voices the next chord as close as possible
  to whatever was just played (centroid-nearest octave placement + Close/
  Open/Wide/Drop2/Drop3 spacing).
- **BassEngine** — Root/Fifth/Octave/808/Manual/Automatic single-note bass,
  plus a diatonic 4-step walking bass line generator.
- **HumanizeEngine** — timing jitter, velocity randomization, swing/shuffle.
- **ProgressionEngine** — rule-based (not ML) functional-harmony assistant:
  names known progressions, suggests the next strong-resolution degree, and
  can hand you that suggestion as a ready-to-play secondary dominant.
- **TwinsEngine** — the facade tying all of the above together; this is the
  only class the plugin layer talks to.
- **Shift System** — Shift/Ctrl/Alt/Space extend the held chord to 7th/9th/
  11th/13th using the same diatonic-stacking logic (so extensions the scale
  naturally produces, e.g. a diatonic b13 in natural minor, are correct, not
  forced to a generic dominant shape).

`Source/Plugin` is the JUCE wrapper: an `AudioProcessor` configured as a MIDI
Effect (`isMidiEffect() == true`, no audio buses), an ivory/black/gold
`LookAndFeel`, an `AudioProcessorValueTreeState`-backed parameter set (so
Root/Scale/Mode/etc. are host-automatable and saved with the project), and a
`KeyboardComponent` that polls the physical keyboard while the plugin window
has focus. `Source/Presets` is a minimal JSON-indexed preset store.

## An honest note on scope

This repository state is a real, tested engine and a structurally complete
JUCE plugin — not a finished shrink-wrapped commercial product. What's
*not* done here, and why:

- **No compiled VST3/AU/AAX binaries.** This environment has no JUCE
  checkout, no Xcode/MSVC toolchain, and no Avid AAX SDK. `.github/workflows/
  twins-build.yml` builds VST3 (Windows) and VST3+AU (macOS, universal
  x86_64/arm64) in CI on every push — that's the first place to look for
  real binaries.
- **AAX is not wired up.** It requires a signed Avid developer agreement and
  an SDK that cannot be committed to a public repo. `CMakeLists.txt` has the
  three-step comment for adding it once you have SDK access.
- **VST2 is intentionally omitted.** Steinberg discontinued and delisted the
  VST2 SDK; shipping it today needs a legacy SDK copy and carries licensing
  risk. Recommend skipping it.
- **Global/system-wide keyboard capture does not exist for audio plugins.**
  No DAW or OS grants a sandboxed plugin that permission (and Apple
  notarization will reject requests for it). TWINS captures the keyboard
  exactly like Scaler/Captain Chords/EZKeys do: while its own plugin window
  has focus. That satisfies the actual requirement ("don't depend on FL
  Studio's/Ableton's typing-to-piano feature") — it's TWINS' own capture
  system, just scoped to window focus like every comparable product.
  Some hosts additionally need the user to insert TWINS on a MIDI track and
  route its MIDI output into an instrument track (Ableton, Reaper); others
  support MIDI FX chains directly (Logic, Cubase/Nuendo, Bitwig, Studio One).
- **Code signing, notarization, an installer, and license/DRM protection**
  are not implemented. `License Manager` and `Update Manager` are named in
  the architecture doc as modules to build next; they need a decision on a
  licensing vendor/scheme before writing code against it.
- **The scale library ships ~50 curated scales, not 100+.** The engine is
  data-driven specifically so reaching 100+ is safe, low-risk work (adding
  table rows) rather than a rewrite — but they aren't all filled in yet.
- **Visual polish (hyperrealistic piano keys, custom knob artwork, the serif
  logo lockup) needs a graphic designer's assets.** The current UI proves the
  ivory/black/gold identity and layout with JUCE-drawn primitives; swapping
  in real artwork is a design task, not an engineering one.

## Building

```bash
git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git TWINS/libs/JUCE
cmake -B build -S TWINS
cmake --build build --config Release
```

## Running the core engine tests (no JUCE needed)

```bash
cd TWINS/Tests
g++ -std=c++17 -I.. CoreEngineTests.cpp ../Source/Core/*.cpp ../Source/KeyboardEngine/*.cpp -o twins_core_tests
./twins_core_tests
```

See `docs/ARCHITECTURE.md` for how every module in the original product brief
maps to code in this repository, and what's still open.
