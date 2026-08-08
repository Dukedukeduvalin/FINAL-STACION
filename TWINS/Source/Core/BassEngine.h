#pragma once

#include <vector>
#include "MusicTypes.h"
#include "ChordEngine.h"

namespace twins {

enum class BassMode : int
{
    Root, Fifth, Octave, Walking, SubBass808, Manual, Automatic
};

class BassEngine
{
public:
    // Single sustained bass note for a chord change (Root/Fifth/Octave/808/Manual).
    // `previousBassNote` is only used by Automatic to keep register continuity.
    static int generateBassNote(const RawChord& chord, BassMode mode,
                                 int previousBassNote, int bassOctaveMidi);

    // A 4-step walking bass line from the current chord root towards the
    // next chord root: root, scale approach tone, fifth, leading tone into
    // the target — the classic jazz/R&B walking pattern, always built from
    // the active scale so it can never leave key.
    static std::vector<int> walkingBassLine(int fromRootPitchClass, int toRootPitchClass,
                                             const std::vector<int>& scaleIntervals,
                                             int bassOctaveMidi);

private:
    BassEngine() = delete;
};

} // namespace twins
