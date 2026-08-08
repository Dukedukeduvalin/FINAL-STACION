#pragma once

#include <vector>
#include <string>
#include "MusicTypes.h"

namespace twins {

// Fixed-quality chord types, used by Custom/manual chord entry and by
// Single-type quick-access UI. Values are semitone offsets from the root;
// numbers >= 12 encode upper-octave tensions (9 = 14, 11 = 17, 13 = 21).
enum class ChordType : int
{
    Major, Minor, Dim, Aug, Sus2, Sus4, Power,
    Maj6, Min6,
    Maj7, Min7, Dom7, Dim7, HalfDim7, MinMaj7,
    Maj9, Min9, Dom9, Add9,
    Eleven, Min11,
    Thirteen, Maj13,
    Maj7Sharp11,
    Custom
};

// Raw, unvoiced chord: a root pitch class (0-11) plus ascending semitone
// offsets from that root. Octave/inversion is decided later by
// VoiceLeadingEngine — ChordEngine's only job is "which notes, never wrong".
struct RawChord
{
    int rootPitchClass = 0;
    std::vector<int> offsets; // ascending, offsets[0] == 0
    std::string quality;      // e.g. "m7", "dim", "maj7#11"
};

class ChordEngine
{
public:
    static const std::vector<int>& intervalsFor(ChordType type);

    static RawChord buildFixedChord(int rootPitchClass, ChordType type,
                                     const std::vector<int>* customOffsets = nullptr);

    // The heart of "one key = one perfect chord": stacks the scale in thirds
    // starting at `degree`, so the chord quality is always whatever the
    // scale naturally produces there (Cm, Ddim, Eb... never an invalid chord).
    // extension selects how many scale-thirds are stacked (Triad=3 notes,
    // Seventh=4, Ninth=5, Eleventh=6, Thirteenth=7).
    static RawChord buildDiatonicChord(const std::vector<int>& scaleIntervals,
                                        int scaleRootPitchClass,
                                        int degree,
                                        ExtensionLevel extension);

    // V7 of `targetRootPitchClass` — a dominant 7th chord a perfect fifth
    // above the target. Used for secondary-dominant "black key" slots and by
    // the Progression Engine's cadence suggestions.
    static RawChord secondaryDominant(int targetRootPitchClass);

    // Human readable quality string derived purely from the interval
    // pattern (works for both fixed and diatonic chords).
    static std::string qualityFromOffsets(const std::vector<int>& offsets);

private:
    ChordEngine() = delete;
};

} // namespace twins
