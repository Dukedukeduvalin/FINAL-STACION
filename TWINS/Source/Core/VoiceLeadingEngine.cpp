#include "VoiceLeadingEngine.h"
#include <algorithm>
#include <cmath>
#include <numeric>

namespace twins {

namespace {

void applyStyle(std::vector<int>& notes, VoicingStyle style)
{
    if (notes.size() < 3)
        return;

    std::sort(notes.begin(), notes.end());

    switch (style)
    {
        case VoicingStyle::Close:
            break;

        case VoicingStyle::Open:
            notes[1] += 12;
            break;

        case VoicingStyle::Drop2:
            notes[notes.size() - 2] -= 12;
            break;

        case VoicingStyle::Drop3:
            if (notes.size() >= 3)
                notes[notes.size() - 3] -= 12;
            break;

        case VoicingStyle::Wide:
            for (size_t i = 1; i < notes.size(); ++i)
                if (i % 2 == 1)
                    notes[i] += 12;
            break;
    }

    std::sort(notes.begin(), notes.end());
}

} // namespace

std::vector<int> VoiceLeadingEngine::voiceChord(const RawChord& chord,
                                                 const std::vector<int>& previousVoicing,
                                                 int centerMidi,
                                                 VoicingStyle style)
{
    const double centroid = previousVoicing.empty()
        ? static_cast<double>(centerMidi)
        : std::accumulate(previousVoicing.begin(), previousVoicing.end(), 0.0)
              / static_cast<double>(previousVoicing.size());

    std::vector<int> notes;
    notes.reserve(chord.offsets.size());

    for (int offset : chord.offsets)
    {
        const int pc = wrapPitchClass(chord.rootPitchClass + offset);
        const int k = static_cast<int>(std::lround((centroid - pc) / 12.0));
        notes.push_back(pc + 12 * k);
    }

    std::sort(notes.begin(), notes.end());
    notes.erase(std::unique(notes.begin(), notes.end()), notes.end());

    applyStyle(notes, style);
    return notes;
}

int VoiceLeadingEngine::totalMovement(const std::vector<int>& from, const std::vector<int>& to)
{
    if (from.empty() || to.empty())
        return 0;

    std::vector<int> a = from, b = to;
    std::sort(a.begin(), a.end());
    std::sort(b.begin(), b.end());

    const size_t n = std::min(a.size(), b.size());
    int total = 0;
    for (size_t i = 0; i < n; ++i)
        total += std::abs(a[i] - b[i]);
    return total;
}

} // namespace twins
