#include "BassEngine.h"
#include <algorithm>
#include <cmath>
#include <set>

namespace twins {

namespace {

int nearestOctavePlacement(int pitchClass, int reference)
{
    const int k = static_cast<int>(std::lround((reference - pitchClass) / 12.0));
    return pitchClass + 12 * k;
}

} // namespace

int BassEngine::generateBassNote(const RawChord& chord, BassMode mode,
                                  int previousBassNote, int bassOctaveMidi)
{
    int pitchClass = chord.rootPitchClass;
    if (mode == BassMode::Fifth)
        pitchClass = wrapPitchClass(chord.rootPitchClass + 7);

    int reference = bassOctaveMidi;
    if (mode == BassMode::SubBass808)
        reference -= 12;
    else if (mode == BassMode::Automatic && previousBassNote >= 0)
        reference = previousBassNote;

    return nearestOctavePlacement(pitchClass, reference);
}

std::vector<int> BassEngine::walkingBassLine(int fromRootPitchClass, int toRootPitchClass,
                                              const std::vector<int>& scaleIntervals,
                                              int bassOctaveMidi)
{
    // Build the set of pitch classes in the active scale, anchored so that
    // fromRootPitchClass sits at scale-degree 0 — every walking-bass tone is
    // then guaranteed to be diatonic.
    const int n = static_cast<int>(scaleIntervals.size());
    if (n == 0)
        return { fromRootPitchClass };

    std::vector<int> pcs(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i)
        pcs[static_cast<size_t>(i)] = wrapPitchClass(fromRootPitchClass + scaleIntervals[static_cast<size_t>(i)]);

    // Locate toRootPitchClass within that same anchored scale so we can pick
    // a diatonic leading tone into it (works whether it's diatonic to this
    // key or a secondary-dominant root borrowed for the next chord).
    int toIndex = 0;
    int bestDistance = 12;
    for (int i = 0; i < n; ++i)
    {
        const int d = std::abs(wrapPitchClass(pcs[static_cast<size_t>(i)] - toRootPitchClass));
        const int wrapped = std::min(d, 12 - d);
        if (wrapped < bestDistance)
        {
            bestDistance = wrapped;
            toIndex = i;
        }
    }

    const int thirdPc  = pcs[static_cast<size_t>((2) % n)];
    const int fifthPc  = pcs[static_cast<size_t>((4) % n)];
    const int leadPc   = pcs[static_cast<size_t>((toIndex - 1 + n) % n)];

    std::vector<int> line;
    int reference = bassOctaveMidi;

    for (int pc : { fromRootPitchClass, thirdPc, fifthPc, leadPc })
    {
        const int note = nearestOctavePlacement(pc, reference);
        line.push_back(note);
        reference = note;
    }

    return line;
}

} // namespace twins
