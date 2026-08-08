#include "ProgressionEngine.h"
#include "ChordEngine.h"
#include "ScaleEngine.h"
#include <algorithm>

namespace twins {

namespace {

struct KnownProgression
{
    const char* name;
    std::vector<int> degrees; // 0-based scale degrees, e.g. I-V-vi-IV = {0,4,5,3}
};

const std::vector<KnownProgression>& knownProgressions()
{
    static const std::vector<KnownProgression> kTable = {
        { "I - V - vi - IV",        {0,4,5,3} },
        { "vi - IV - I - V",        {5,3,0,4} },
        { "I - IV - V",             {0,3,4} },
        { "ii - V - I",             {1,4,0} },
        { "I - vi - IV - V",        {0,5,3,4} },
        { "I - vi - ii - V",        {0,5,1,4} },
        { "vi - V - IV - V",        {5,4,3,4} },
        { "I - V - vi - iii - IV - I - IV - V", {0,4,5,2,3,0,3,4} },
        { "iv - V - i (minor)",     {3,4,0} },
    };
    return kTable;
}

// Functional resolution tendency: for each current degree, the most likely
// (strongest) next degree in tonal harmony.
int resolutionTarget(int degree)
{
    switch (degree)
    {
        case 0: return 3; // I -> IV
        case 1: return 4; // ii -> V
        case 2: return 5; // iii -> vi
        case 3: return 4; // IV -> V
        case 4: return 0; // V -> I
        case 5: return 3; // vi -> IV
        case 6: return 0; // vii -> I
        default: return 0;
    }
}

} // namespace

void ProgressionEngine::reset() { degreeHistory.clear(); }

void ProgressionEngine::noteChordPlayed(int scaleDegree)
{
    degreeHistory.push_back(scaleDegree);
    if (degreeHistory.size() > 32)
        degreeHistory.erase(degreeHistory.begin());
}

std::string ProgressionEngine::detectProgression() const
{
    for (const auto& known : knownProgressions())
    {
        const size_t len = known.degrees.size();
        if (degreeHistory.size() < len)
            continue;

        if (std::equal(known.degrees.begin(), known.degrees.end(),
                        degreeHistory.end() - static_cast<long>(len)))
        {
            return known.name;
        }
    }
    return {};
}

int ProgressionEngine::suggestNextDegree() const
{
    if (degreeHistory.empty())
        return 3; // I -> IV is a safe, musical default opener
    return resolutionTarget(degreeHistory.back());
}

RawChord ProgressionEngine::suggestSecondaryDominant(int scaleRootPitchClass,
                                                      const std::vector<int>& scaleIntervals) const
{
    const int targetDegree = suggestNextDegree();
    const int targetPc = wrapPitchClass(
        ScaleEngine::degreeToMidi(scaleIntervals, scaleRootPitchClass, targetDegree));
    return ChordEngine::secondaryDominant(targetPc);
}

} // namespace twins
