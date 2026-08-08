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

    // Additional modal/symmetric/world scales (see ScaleEngine.cpp for the
    // full modal derivations of the Harmonic Major, Double Harmonic and
    // Neapolitan families, verified programmatically to be well-formed
    // 12-tone interval sets before being added here).
    MajorLocrian, LeadingWholeTone, AugmentedScale, AugmentedScaleInverted,
    Prometheus, PrometheusNeapolitan, TritoneScale, TwoSemitoneTritoneScale,
    CompositeBlues, MajorBlues, BebopMelodicMinor, BebopHarmonicMinor,
    ManGong, Kumoi, HonKumoiJoshi, PelogApprox, Spanish8Tone,

    // Cross-cultural aliases: the same pitch collection under the name a
    // different tradition knows it by (a real, common practice in scale
    // references — not a new sound, a familiar name for players coming
    // from that tradition). Named honestly, with the Western equivalent
    // spelled out in ScaleEngine.cpp's display name.
    Algerian, FreygishAhavaRaba, KafiThaat, BhairaviThaat, YamanThaat,
    KhamajThaat, AsavariThaat,

    HarmonicMajorII, HarmonicMajorIII, HarmonicMajorIV, HarmonicMajorVI, HarmonicMajorVII,
    DoubleHarmonicII, DoubleHarmonicIII, Oriental, DoubleHarmonicVI, DoubleHarmonicVII,
    NeapolitanMinorII, NeapolitanMinorIII, NeapolitanMinorIV, NeapolitanMinorV,
    NeapolitanMinorVI, NeapolitanMinorVII,
    NeapolitanMajorIII, NeapolitanMajorIV, NeapolitanMajorVI, NeapolitanMajorVII,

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
