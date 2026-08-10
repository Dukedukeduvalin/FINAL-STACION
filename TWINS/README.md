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

- **ScaleEngine** — **95 scales**, all programmatically verified to be
  well-formed ascending 12-EDO interval sets (major/minor modes, the full
  modal families of melodic minor, harmonic minor, harmonic major, double
  harmonic and both Neapolitan scales, pentatonics, octatonic/whole-tone/
  bebop, and Middle-Eastern/Indian/Eastern-European scales). 86 of those are
  musically distinct pitch collections; 9 are honestly-labeled cross-cultural
  aliases (e.g. "Yaman Thaat (= Lydian)") for musicians who search by the
  name their tradition uses. Data-driven table, so growing further is adding
  rows, not new engine logic — see `Tests/CoreEngineTests.cpp` for the
  well-formedness check that runs against every entry.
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

`Source/License` is a working, end-to-end-tested **License Manager**: offline
RSA key-file activation built on JUCE's own `juce::OnlineUnlockStatus` (the
same mechanism many commercial JUCE plugins use), a 14-day trial tracked
independently of any key file, and a vendor-side `TWINS_LicenseTool` console
app (never shipped with the plugin) for issuing keys with zero server
infrastructure. See `docs/ARCHITECTURE.md`'s "License Manager" section for
the full workflow. A real 4096-bit RSA key pair was generated while building
this: its public half is committed in `TwinsUnlockStatus.cpp`, and its
private half — required to issue any license — was given to the project
owner directly and is **not** anywhere in this repository. If that private
key is ever lost, generate a fresh pair with `TWINS_LicenseTool genkeypair`,
update `getPublicKey()`, and re-issue keys to existing customers.

`Presets/Factory/` ships **10 verified factory presets** covering every
named voicing "flavor" from the brief that isn't already a literal engine
parameter — Neo Soul, Jazz, Trap, R&B, Afrobeats, Pop, Orchestral Epic, Film
Score Tension, Solo Piano, Acoustic Guitar. Each one is generated *and
round-trip-verified* by `Source/Presets/FactoryPresetGenerator.cpp` (a
dev-only tool that drives a real `AudioProcessorValueTreeState`, so the
files can't drift out of sync with the plugin's actual parameters) — see
`docs/ARCHITECTURE.md` for the full table and honest packaging caveats
(the bundle-resource path logic is written correctly but untested on a
real Windows/macOS build). **`PluginEditor` now has a working preset
browser** wired to `PresetManager` — a dropdown (factory presets first,
tagged `[factory]`), a name field, and Save/Delete — selecting a preset
calls `apvts.replaceState()`, which drives every other control on screen
automatically since they're all already `AudioProcessorValueTreeState`
attachments.

`Source/Update` is the **Update Manager**: a manual "Check for Updates"
button that fetches a small JSON manifest and reports whether a newer
version exists, with a changelog and a download link — never a silent
auto-install (see `docs/ARCHITECTURE.md` for why). Its manifest URL is a
placeholder; point it at a real hosted JSON file before shipping.

## An honest note on scope

This repository state is a real, tested engine and a structurally complete
JUCE plugin — not a finished shrink-wrapped commercial product. What's
*not* done here, and why:

- **No shipping VST3/AU/AAX binaries in this repo.** There's no Windows/Mac
  toolchain or Avid AAX SDK here, so the actual shipping artifacts don't
  exist yet. What *was* verified in this environment: a full JUCE 8.0.6
  checkout, and both `TWINS_VST3` and `TWINS_Standalone` building and
  linking cleanly on Linux (installing Linux-only dependencies was needed —
  ALSA/GTK3/WebKit dev packages), plus the Standalone binary launching and
  running under Xvfb without crashing. That's not nothing — it caught and
  fixed several real compile errors — but Linux isn't a TWINS target
  platform. `.github/workflows/twins-build.yml` builds real VST3 (Windows)
  and VST3+AU (macOS, universal x86_64/arm64) artifacts in CI on every push;
  that's the first place to find binaries you can actually load in a DAW.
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
- **Code signing, notarization, and an installer** are not implemented —
  each requires a paid Apple/Windows developer certificate this environment
  doesn't have. **License Manager and Update Manager are both implemented
  and tested** (see below) — Update Manager's manifest URL is a placeholder
  until you host a real JSON file somewhere.
- **The scale library ships 95 verified entries, not a round 100+.** Getting
  the last few required either inventing scale names/intervals I wasn't
  confident were real, or padding with coincidental interval-set duplicates
  that don't add musical value — I stopped short of 100 rather than do
  either. The engine is data-driven, so adding more later (once you have a
  specific reference for them) is safe, low-risk work.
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

## Issuing licenses

```bash
cmake --build build --target TWINS_LicenseTool
./build/TWINS_LicenseTool_artefacts/Release/TWINS_LicenseTool genkeypair   # once, ever
./build/TWINS_LicenseTool_artefacts/Release/TWINS_LicenseTool perpetual customer@email.com "<their machine ID(s)>" "<your private key>"
```

The customer's machine ID(s) are shown in TWINS' own license panel. Run
`cmake --build build --target TWINS_LicenseSelfTest && ./build/TWINS_LicenseSelfTest_artefacts/Release/TWINS_LicenseSelfTest`
to sanity-check the License Manager after any change to it.

See `docs/ARCHITECTURE.md` for how every module in the original product brief
maps to code in this repository, and what's still open.
