# TWINS — Architecture

## Module map

Every module named in the product brief, and where it lives in code today.

| Brief module            | Status | Location |
|---|---|---|
| Core (facade)            | Done | `Source/Core/TwinsEngine.{h,cpp}` |
| Scale Engine              | Done (50+ scales) | `Source/Core/ScaleEngine.{h,cpp}` |
| Chord Engine               | Done | `Source/Core/ChordEngine.{h,cpp}` |
| Keyboard Engine             | Done | `Source/KeyboardEngine/KeyboardEngine.{h,cpp}` |
| Voice Leading Engine         | Done | `Source/Core/VoiceLeadingEngine.{h,cpp}` |
| Bass Engine (Smart Bass)      | Done | `Source/Core/BassEngine.{h,cpp}` |
| Progression Engine           | Done (rule-based) | `Source/Core/ProgressionEngine.{h,cpp}` |
| Humanize                      | Done | `Source/Core/HumanizeEngine.{h,cpp}` |
| Preset Manager                  | Done (JSON index + XML snapshots) | `Source/Presets/PresetManager.{h,cpp}` |
| DSP                              | N/A — TWINS emits MIDI only, no audio DSP | — |
| UI / Renderer                     | Partial — functional layout, needs final art | `Source/Plugin/PluginEditor.*`, `TwinsLookAndFeel.*`, `KeyboardComponent.*` |
| Theme Manager                       | Partial — one theme (ivory/black/gold) hardcoded in `TwinsLookAndFeel` | `Source/Plugin/TwinsLookAndFeel.{h,cpp}` |
| Settings                              | Partial — via `AudioProcessorValueTreeState`; no separate global-settings file yet | `Source/Plugin/PluginProcessor.*` |
| License Manager                         | Not started — needs a vendor/scheme decision first | — |
| Update Manager                            | Not started | — |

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

## Extending the scale library toward 100+

`ScaleEngine.cpp`'s `table()` is the single place scales are defined, as
`{ enum value, display name, ascending pitch-class intervals }`. Nothing else
in the engine (`ChordEngine::buildDiatonicChord`, `BassEngine::walkingBassLine`,
`ProgressionEngine`) assumes a 7-note scale or any specific interval pattern
— they all operate generically over whatever `std::vector<int>` they're
given. Growing past the current ~50 entries is adding rows to that table (and
the matching `ScaleType` enum value); no other file needs to change.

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

## Open work for a commercial release

In priority order:

1. **License Manager** — pick a scheme (iLok, Gumroad-style serial + machine
   fingerprint, or a simpler offline-activation JSON) before writing code;
   this is a business decision, not an engineering one.
2. **Finish the scale table** to 100+ entries.
3. **Real UI artwork** — hyperrealistic piano keys, the serif TWINS logo
   lockup, knob textures — from a graphic designer, then swap into
   `TwinsLookAndFeel`/`KeyboardComponent` painting code.
4. **AAX target**, once Avid SDK access exists.
5. **Code signing + notarization + installers** for both platforms.
6. **A real preset content library** (the `PresetManager` mechanism exists;
   it currently ships with zero factory presets).
