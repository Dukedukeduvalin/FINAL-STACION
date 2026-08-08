#pragma once

#include <string>
#include <vector>
#include "MusicTypes.h"
#include "ChordEngine.h"

namespace twins {

// Rule-based harmonic assistant: not machine learning, but the same
// functional-harmony rules a trained musician applies. Tracks recently
// played scale degrees (roman-numeral position, 0-based) and:
//   - names the progression if it matches a known pattern,
//   - suggests a musically strong next degree,
//   - offers a secondary-dominant substitution for that suggestion.
class ProgressionEngine
{
public:
    void reset();
    void noteChordPlayed(int scaleDegree);

    // Longest known progression name matching the end of the history,
    // empty if no match.
    std::string detectProgression() const;

    // Best-guess next scale degree based on functional-harmony resolution
    // tendencies (V->I, ii->V, IV->V/I, vi->IV/ii ...).
    int suggestNextDegree() const;

    // A ready-to-play secondary dominant (V7/x) targeting the suggested
    // next degree, expressed in the current scale's pitch-class space.
    RawChord suggestSecondaryDominant(int scaleRootPitchClass,
                                       const std::vector<int>& scaleIntervals) const;

    const std::vector<int>& history() const { return degreeHistory; }

private:
    std::vector<int> degreeHistory;
};

} // namespace twins
