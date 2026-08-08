#pragma once

#include <string>
#include <vector>
#include "MusicTypes.h"
#include "ScaleEngine.h"
#include "ChordEngine.h"
#include "VoiceLeadingEngine.h"
#include "BassEngine.h"
#include "HumanizeEngine.h"
#include "ProgressionEngine.h"
#include "../KeyboardEngine/KeyboardEngine.h"

namespace twins {

enum class PerformanceMode : int
{
    SingleNote,       // raw chromatic piano, no scale lock
    Piano,            // same as SingleNote, spans both rows as one instrument
    ChordMode,        // one key = one diatonic chord (triad, fixed extension)
    ChordPerformance, // ChordMode + Shift System (7/9/11/13 modifiers)
    PerformancePlus,  // ChordPerformance + voice leading + smart bass + humanize
    Live,             // PerformancePlus tuned for low-latency real-time playing
    Composer,         // PerformancePlus + progression suggestions/history
    Guitar,           // ChordPerformance with guitar-style open voicing
    Orchestra         // ChordPerformance with wide/epic voicing + doubled bass
};

struct TwinsSettings
{
    RootNote root = RootNote::C;
    ScaleType scale = ScaleType::NaturalMinor;
    std::vector<int> customScaleIntervals; // used only when scale == ScaleType::Custom

    ExtensionLevel baseExtension = ExtensionLevel::Triad;
    VoicingStyle voicing = VoicingStyle::Close;
    BassMode bassMode = BassMode::Root;
    PerformanceMode mode = PerformanceMode::ChordPerformance;
    HumanizeSettings humanize;

    int centerMidi = 60;     // register the lower row voices around (C4)
    int bassOctaveMidi = 36; // register the bass note is placed around (C2)

    bool smartBassEnabled = true;
    bool secondaryDominantsOnBlackKeys = true;
};

struct PlayResult
{
    bool hasSound = false;
    std::vector<int> notesOn; // chord voicing (empty in single-note modes)
    int singleNote = -1;      // valid in SingleNote/Piano modes, -1 otherwise
    int bassNote = -1;        // -1 = no bass note this event
    std::string chordLabel;
    double timingOffsetMs = 0.0;
    int velocity = 100;
};

// Facade that wires KeyboardEngine + ScaleEngine + ChordEngine +
// VoiceLeadingEngine + BassEngine + HumanizeEngine + ProgressionEngine
// together. This is the object the JUCE plugin layer talks to — it never
// touches JUCE types, so it is fully unit-testable on its own.
class TwinsEngine
{
public:
    explicit TwinsEngine(TwinsSettings initial = {});

    void setSettings(const TwinsSettings& newSettings);
    const TwinsSettings& getSettings() const { return state; }

    // physicalKey: 'A'-'Z' or the digits used by the upper row layout.
    PlayResult keyDown(char physicalKey, bool shift, bool ctrl, bool alt, bool space);

    ProgressionEngine& progressionEngine() { return progression; }

private:
    TwinsSettings state;
    std::vector<int> lastVoicing;
    int lastBassNote = -1;
    ProgressionEngine progression;
    HumanizeEngine humanizer;

    const std::vector<int>& activeScaleIntervals() const;
    int rootPitchClass() const;
    static ExtensionLevel resolveExtension(ExtensionLevel base, bool shift, bool ctrl, bool alt, bool space);
};

} // namespace twins
