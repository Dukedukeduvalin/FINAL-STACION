# TWINS — Architecture

## Module map

Every module named in the product brief, and where it lives in code today.

| Brief module            | Status | Location |
|---|---|---|
| Core (facade)            | Done | `Source/Core/TwinsEngine.{h,cpp}` |
| Scale Engine              | Done (95 verified scales) | `Source/Core/ScaleEngine.{h,cpp}` |
| Chord Engine               | Done | `Source/Core/ChordEngine.{h,cpp}` |
| Keyboard Engine             | Done | `Source/KeyboardEngine/KeyboardEngine.{h,cpp}` |
| Voice Leading Engine         | Done | `Source/Core/VoiceLeadingEngine.{h,cpp}` |
| Bass Engine (Smart Bass)      | Done | `Source/Core/BassEngine.{h,cpp}` |
| Progression Engine           | Done (rule-based) | `Source/Core/ProgressionEngine.{h,cpp}` |
| Humanize                      | Done | `Source/Core/HumanizeEngine.{h,cpp}` |
| Preset Manager                  | Done (JSON index + XML snapshots + 10 verified factory presets + UI browser) | `Source/Presets/PresetManager.{h,cpp}`, `Presets/Factory/`, `PluginEditor` |
| DSP                              | N/A — TWINS emits MIDI only, no audio DSP | — |
| UI / Renderer                     | Partial — functional layout, needs final art | `Source/Plugin/PluginEditor.*`, `TwinsLookAndFeel.*`, `KeyboardComponent.*` |
| Theme Manager                       | Partial — one theme (ivory/black/gold) hardcoded in `TwinsLookAndFeel` | `Source/Plugin/TwinsLookAndFeel.{h,cpp}` |
| Settings                              | Partial — via `AudioProcessorValueTreeState`; no separate global-settings file yet | `Source/Plugin/PluginProcessor.*` |
| License Manager                         | Done — offline RSA key-file activation, end-to-end tested | `Source/License/TwinsUnlockStatus.{h,cpp}`, `Source/License/LicenseTool.cpp` |
| Update Manager                            | Done — manual check-and-notify, no manifest hosted yet | `Source/Update/UpdateManager.{h,cpp}` |

## Why TWINS is a MIDI Effect, not an instrument or an FX plugin

`TwinsAudioProcessor::isMidiEffect()` returns `true`, it declares no audio
buses (`BusesProperties()` with nothing added), and both `acceptsMidi()` and
`producesMidi()` return `true`. This is the JUCE/VST3 "MIDI Effect" plugin
category. Concretely:

- Logic Pro, Cubase/Nuendo, Bitwig, and Studio One let you insert a MIDI
  Effect directly in a MIDI FX chain ahead of an instrument — TWINS just
  works there.
- Ableton Live, Reaper, and FL Studio historically expect this pattern via
  "insert on a MIDI/instrument track, then route its MIDI output to another
  track" (the same pattern Scaler 3 and Captain Chords use) — that routing
  is a host feature, not something TWINS can bypass.
- The CMake target also builds a **Standalone** app (`FORMATS ... Standalone`)
  so TWINS can be exercised and demoed without any DAW at all, driving a
  virtual MIDI port.

## The keyboard capture model (and why it can't be truly "global")

`Source/Plugin/KeyboardComponent.cpp` runs a 120 Hz `juce::Timer` that calls
`juce::KeyPress::isKeyCurrentlyDown()` for every key in the TWINS layout and
diffs it against the previous poll to synthesize key-down/key-up events. This
is deliberate, not a placeholder: JUCE (and every audio plugin host sandbox)
has no cross-platform "global key released" callback, and no DAW grants a
plugin OS-level global keyboard hook — Apple's notarization process rejects
exactly that kind of request from a plugin bundle. Every comparable product
(Scaler, Captain Chords, EZKeys, native DAW "typing keyboard" features
themselves) captures keys **while the instrument's own window has focus** —
that is what "independent of the DAW's typing-keyboard feature" concretely
buys you: TWINS' mapping and chord logic are entirely its own, portable
byte-for-byte between hosts, even though input still requires window focus
like any other plugin UI.

## Data flow

```
KeyboardComponent (message thread, 120 Hz poll)
    -> TwinsAudioProcessor::handleTwinsKeyDown/Up
        -> TwinsEngine::keyDown()                 [pure logic, no JUCE]
            -> KeyboardEngine::resolveKey()
            -> ScaleEngine / ChordEngine           (build the RawChord)
            -> VoiceLeadingEngine::voiceChord()    (place it in register)
            -> BassEngine::generateBassNote()      (if Smart Bass is on)
            -> HumanizeEngine                      (velocity/timing)
            -> ProgressionEngine::noteChordPlayed()
        -> PlayResult { notes, bass, label, velocity, timing }
    -> TwinsAudioProcessor::pushEvent() into a lock-free juce::AbstractFifo
-> TwinsAudioProcessor::processBlock() (audio thread)
    -> drains the fifo, writes juce::MidiMessage note-on/off into the host's
       output MidiBuffer (chords on MIDI channel 1, bass on channel 2 so it
       can be routed to a separate instrument)
```

Keeping the fifo as the only thread boundary means the audio thread never
touches JUCE `Component`/OS keyboard APIs, and the message thread never
blocks on anything audio-related — the actual concurrency-correctness
requirement behind "sin bloqueos, sin glitches" in the brief.

## Extending the scale library further

`ScaleEngine.cpp`'s `table()` is the single place scales are defined, as
`{ enum value, display name, ascending pitch-class intervals }`. Nothing else
in the engine (`ChordEngine::buildDiatonicChord`, `BassEngine::walkingBassLine`,
`ProgressionEngine`) assumes a 7-note scale or any specific interval pattern
— they all operate generically over whatever `std::vector<int>` they're
given. Growing past the current 95 entries is adding rows to that table (and
the matching `ScaleType` enum value); no other file needs to change.
`Tests/CoreEngineTests.cpp` asserts every entry is a well-formed ascending
12-EDO interval set (starts at 0, strictly increasing, wraps to exactly 12
semitones), so a malformed row fails the test suite immediately rather than
producing a silently-wrong chord at runtime.

The current 95 break down as: the 7 diatonic modes, all 7 modes each of
melodic minor, harmonic minor, harmonic major, double harmonic, Neapolitan
minor and Neapolitan major (minus a handful of modes that are exact
interval-set duplicates of another entry, intentionally not listed twice),
a dozen pentatonic/world scales, several symmetric/synthetic scales
(augmented, prometheus, tritone, octatonic), a few bebop/blues variants, and
7 scales listed twice under a second, culturally-specific name (e.g. "Yaman
Thaat (= Lydian)") for musicians who search by the term their tradition
uses. Reaching a literal 100+ from here means sourcing a few more real,
verifiable scales — not inventing intervals to hit a number.

## Known correctness properties (see `Tests/CoreEngineTests.cpp`)

The test suite isn't a smoke test — it asserts the plugin brief's own worked
examples byte-for-byte:

- Root **C**, Natural Minor, triads on `Z X C V B N M` → `Cm Ddim Eb Fm Gm Ab Bb`
- Root **D**, Natural Minor, triads on `Z X C V B N M` → `Dm Edim F Gm Am Bb C`
- Shift System on `Z` (Cm) → `Cm7` / `Cm9` / `Cm11` / `Cm13` for Shift/Ctrl/Alt/Space
- `KeyboardEngine` white/black key classification matches piano geometry
- Voice leading keeps consecutive diatonic triads within a small total
  semitone movement (never a random octave jump)
- `ProgressionEngine` recognizes `I-V-vi-IV` and suggests the correct
  next-degree resolution

Run it any time with only `g++` — see the README.

## License Manager

Built on JUCE's own `juce::OnlineUnlockStatus` + `juce::KeyGeneration` (the
`juce_product_unlocking` module) rather than a hand-rolled scheme — this is
the same offline RSA key-file mechanism many commercial JUCE plugins ship
with, and it needs zero server infrastructure for v1:

- **`TWINS_LicenseTool`** (`Source/License/LicenseTool.cpp`) is a small
  console app, built separately and **never shipped with the plugin**. The
  vendor runs it offline:
  - `TWINS_LicenseTool genkeypair` — run once ever, produces the one RSA
    key pair the product will use (4096-bit: JUCE's key-file format signs
    the *entire* license XML as one raw RSA block with no padding/hashing,
    so the modulus must comfortably exceed the plaintext's byte length, or
    the round-trip silently corrupts it — verified by hand while building
    this, see the comment above the call site). The public half goes into
    `TwinsUnlockStatus::getPublicKey()`; **the private half must never be
    committed to this repository** — it was generated in this session and
    handed to the project owner directly, store it in a password manager.
  - `TWINS_LicenseTool perpetual <email> <machineIds> <privateKey>` /
    `... trial <email> <days> <machineIds> <privateKey>` — issues a
    key-file to email to a paying customer. **`<machineIds>` is required**:
    JUCE's key-file scheme only unlocks a machine whose ID is listed in the
    key, so TWINS' license panel shows the user their own machine ID
    (`OnlineUnlockStatus::getLocalMachineIDs()`) for them to send you.
- **`TwinsUnlockStatus`** (`Source/License/TwinsUnlockStatus.h/.cpp`) is the
  in-plugin side: persists state via a `juce::PropertiesFile` in the user's
  app-data directory, tracks a 14-day trial from first launch via its own
  install-marker file (independent of the key-file mechanism), and exposes
  `isUnlocked()` / `isTrialActive()` / `trialDaysRemaining()`.
- **Trial gate**: `TwinsAudioProcessor::applyLicenseGate()` pins Root/Scale
  to C Natural Minor once the trial expires without a valid key — TWINS
  keeps making music, it just can't follow the user anywhere else until
  they activate. No audio degradation, no random note-muting: this plugin's
  whole pitch is reliable, correct output, so the gate had to not
  contradict that.
- **UI**: `PluginEditor`'s bottom strip shows license status + this
  machine's ID + a paste box + Activate button, wired straight to
  `applyKeyFile()`.
- **Verified end-to-end during development** (see
  `Tests/LicenseSelfTest.cpp` for the automated half — a wrong-private-key
  key-file must be rejected — and the "grand tour" done by hand: generate
  a real 4096-bit key pair, issue a perpetual key-file naming this
  container's actual machine IDs, `applyKeyFile()` it, confirm
  `isUnlocked()` flips to true). `LicenseSelfTest` doesn't embed the real
  private key (it's not in the repo at all) — it only proves the rejection
  path, which is the security-critical half; the acceptance path is the
  same `applyKeyFile()`/`getPublicKey()` code, exercised by hand once the
  real key pair existed.
- **Honest limits**: this is standard indie-plugin protection, not
  DRM-proof — RSA signature checking happening client-side in a shipped
  binary can be patched out by a determined cracker (same as literally
  every other plugin using this exact JUCE module). It stops casual
  copying, which is the realistic bar for this product category.

## Update Manager

`Source/Update/UpdateManager.{h,cpp}` is a manual "Check for Updates" button
(top-right of the editor header) that fetches a small JSON manifest
(`{"latestVersion": "...", "changelog": "...", "downloadUrl": "..."}`) on a
background thread (`juce::Thread::launch`) and reports back on the message
thread via `juce::MessageManager::callAsync`. `compareVersions()` and
`parseManifest()` are pure logic, unit-tested in
`Tests/UpdateManagerSelfTest.cpp` (semver comparison, malformed-JSON
handling, missing-field handling — all against untrusted external input,
since a manifest is fetched from the network).

Deliberately **not** implemented: any form of automatic or silent update.
The manifest URL in `PluginProcessor.h` is a placeholder — point it at a
real static JSON file before shipping — and there is currently no live
manifest to test the network path against, so that half is exercised only
by the wrapper's obvious correctness (`juce::URL::createInputStream` into
the same `parseManifest()` the tests cover), not by an integration test.

Why check-and-notify instead of auto-update: a plugin binary
(.vst3/.component) can be memory-mapped and loaded inside a running DAW
process. Silently overwriting that file — or worse, trying to relaunch the
host — is a well-known way to corrupt a session or crash a DAW mid-project.
Every other option (auto-download-then-prompt, install-on-next-launch) adds
real complexity for a benefit (one click saved) that isn't worth the risk
class. The user gets a link; installing it is the same one extra step every
other audio plugin vendor already asks for.

## Factory presets

`Presets/Factory/*.twinspreset` — 10 presets covering every named "flavor"
in the product brief's VOICINGS list that isn't already a literal
engine parameter (Close/Open/Wide/Drop2/Drop3 are the `VoicingStyle`
dropdown itself, not presets):

| Preset | Mode | Extension | Voicing | Bass | Notes |
|---|---|---|---|---|---|
| Neo Soul Extended | Performance+ | 9th | Drop 2 | Automatic | Dorian |
| Jazz Comping | Composer | 13th | Drop 3 | Walking | Major |
| Trap Chords | Performance+ | 7th | Close | 808 | Harmonic Minor |
| RnB Silk | Performance+ | 9th | Open | Root | Dorian |
| Afrobeats Pulse | Live | 7th | Close | Walking | Mixolydian |
| Pop Anthem | Chord Performance | Triad | Wide | Octave | Major |
| Orchestral Epic | Orchestra | 7th | Wide | Octave | Harmonic Minor |
| Film Score Tension | Orchestra | 11th | Wide | Octave | Spanish Gypsy |
| Solo Piano | Piano | — | — | — | chromatic, no chord engine |
| Acoustic Guitar Comping | Guitar | 7th | Open | Root | Major |

**These are not hand-written XML.** `Source/Presets/FactoryPresetGenerator.cpp`
(a dev-only console app, `TWINS_FactoryPresetGenerator`) drives a real
`juce::AudioProcessorValueTreeState` built from the exact same
`createTwinsParameterLayout()` the plugin uses, sets each preset's
parameters by ID, writes the resulting XML, then **immediately reloads that
file into a second, fresh APVTS and asserts every value round-tripped
exactly** before reporting success. This is what actually guarantees the
committed files are loadable and correct — hand-writing APVTS XML is easy
to get subtly wrong (parameter IDs, or normalized-vs-denormalized values),
and this generator makes that class of mistake structurally impossible:
re-run it after any parameter change and it regenerates + re-verifies all
10 in seconds.

**Packaging status**: `PresetManager` now accepts an optional read-only
factory directory alongside the user preset directory, and
`TwinsAudioProcessor::resolveFactoryPresetDirectory()` looks for
`Resources/Presets/Factory` near the running plugin binary (matching where
`.github/workflows/twins-build.yml`'s packaging step now copies
`Presets/Factory/` inside the built `.vst3`/`.component` bundles). This
logic is written to the correct convention for VST3/AU bundles but has
**not been run against a real macOS/Windows build** — there's no toolchain
for either here — so treat it as a documented best effort to verify once
CI produces real artifacts, not a guarantee. If it doesn't resolve on some
host, `allPresets()` just shows zero factory presets rather than erroring.

**UI**: `PluginEditor` now has a preset browser row (below Root/Scale/Mode/
etc.) — a `ComboBox` listing factory presets first then user presets
(favorites and the `[factory]` tag shown inline), a name field, and Save/
Delete buttons. Selecting a preset calls `apvts.replaceState()`, which
automatically drives every `ComboBoxAttachment`/`SliderAttachment`/
`ButtonAttachment` already wired to those parameters — the browser doesn't
need to manually sync any other control. Delete refuses (with a message)
on factory presets; Save writes through `PresetManager::savePreset()` using
the plugin's current live state.

## Open work for a commercial release

In priority order:

1. **Grow the scale table** past 95 with a few more sourced, verifiable scales.
2. **Real UI artwork** — hyperrealistic piano keys, the serif TWINS logo
   lockup, knob textures — from a graphic designer, then swap into
   `TwinsLookAndFeel`/`KeyboardComponent` painting code.
3. **AAX target**, once Avid SDK access exists.
4. **Code signing + notarization + installers** for both platforms.
5. **Host a real update manifest** and point `PluginProcessor.h`'s
   placeholder URL at it.
6. **Verify factory-preset bundle placement** on a real Windows/macOS build
   (see "Factory presets" above) and adjust `resolveFactoryPresetDirectory()`
   if the real bundle layout doesn't match what was assumed here.
