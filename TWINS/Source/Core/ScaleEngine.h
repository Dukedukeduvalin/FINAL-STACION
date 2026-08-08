#pragma once

#include <string>
#include <vector>
#include "MusicTypes.h"

namespace twins {

// Every scale TWINS ships with. The table is data-driven (see ScaleEngine.cpp)
// so growing the library towards 100+ entries is a matter of adding rows,
// never touching engine logic (ChordEngine, VoiceLeadingEngine, etc. only
// ever see the resulting interval set).
enum class ScaleType : int
{
    Major, NaturalMinor, HarmonicMinor, MelodicMinor,
    Dorian, Phrygian, Lydian, Mixolydian, Locrian,

    MajorPentatonic, MinorPentatonic, Blues,
    Egyptian, Ritusen, Hirajoshi, InSen, Iwato, Chinese,

    WholeTone, Chromatic,

    HarmonicMajor, DoubleHarmonic, HungarianMinor, HungarianMajor,
    NeapolitanMinor, NeapolitanMajor, Persian, SpanishGypsy, RomanianMinor,
    UkrainianDorian, Enigmatic, EnigmaticMinor,

    OctatonicWholeHalf, OctatonicHalfWhole,

    BebopDominant, BebopMajor,

    // Melodic-minor mode family
    DorianB2, LydianAugmented, LydianDominant, MixolydianB6,
    LocrianNatural2, AlteredScale,

    // Harmonic-minor mode family
    LocrianNatural6, IonianAugmented, LydianSharp2, UltraLocrian,

    // Indian / Carnatic-inspired
    Purvi, Todi, Marva, Bhairav, AhirBhairav,

    Custom,

    Count
};

struct ScaleInfo
{
    ScaleType type;
    const char* name;
    std::vector<int> intervals; // ascending pitch classes relative to root, first is always 0
};

class ScaleEngine
{
public:
    // Returns the ascending pitch-class interval set for a built-in scale.
    static const std::vector<int>& intervalsFor(ScaleType type);

    static const char* nameFor(ScaleType type);

    static const std::vector<ScaleInfo>& allScales();

    // Absolute MIDI pitch (no octave folding) for scale degree `degree`
    // (0-based, may be negative or exceed scale size — it wraps and shifts
    // octaves automatically), given a root pitch class and a reference octave
    // expressed as the MIDI note of the root in that octave (e.g. 60 = C4).
    static int degreeToMidi(const std::vector<int>& intervals, int rootMidi, int degree);

private:
    ScaleEngine() = delete;
};

} // namespace twins
