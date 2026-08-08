#include "ChordEngine.h"
#include "ScaleEngine.h"
#include <algorithm>
#include <map>

namespace twins {

namespace {

const std::vector<int>& fixedTable(ChordType type)
{
    static const std::map<ChordType, std::vector<int>> kTable = {
        { ChordType::Major,       {0,4,7} },
        { ChordType::Minor,       {0,3,7} },
        { ChordType::Dim,         {0,3,6} },
        { ChordType::Aug,         {0,4,8} },
        { ChordType::Sus2,        {0,2,7} },
        { ChordType::Sus4,        {0,5,7} },
        { ChordType::Power,       {0,7} },
        { ChordType::Maj6,        {0,4,7,9} },
        { ChordType::Min6,        {0,3,7,9} },
        { ChordType::Maj7,        {0,4,7,11} },
        { ChordType::Min7,        {0,3,7,10} },
        { ChordType::Dom7,        {0,4,7,10} },
        { ChordType::Dim7,        {0,3,6,9} },
        { ChordType::HalfDim7,    {0,3,6,10} },
        { ChordType::MinMaj7,     {0,3,7,11} },
        { ChordType::Maj9,        {0,4,7,11,14} },
        { ChordType::Min9,        {0,3,7,10,14} },
        { ChordType::Dom9,        {0,4,7,10,14} },
        { ChordType::Add9,        {0,4,7,14} },
        { ChordType::Eleven,      {0,4,7,10,14,17} },
        { ChordType::Min11,       {0,3,7,10,14,17} },
        { ChordType::Thirteen,    {0,4,7,10,14,17,21} },
        { ChordType::Maj13,       {0,4,7,11,14,21} },
        { ChordType::Maj7Sharp11, {0,4,7,11,18} },
    };
    static const std::vector<int> empty;
    auto it = kTable.find(type);
    return it != kTable.end() ? it->second : empty;
}

int extensionToVoiceCount(ExtensionLevel ext)
{
    switch (ext)
    {
        case ExtensionLevel::Triad:      return 3;
        case ExtensionLevel::Seventh:    return 4;
        case ExtensionLevel::Ninth:      return 5;
        case ExtensionLevel::Eleventh:   return 6;
        case ExtensionLevel::Thirteenth: return 7;
    }
    return 3;
}

} // namespace

const std::vector<int>& ChordEngine::intervalsFor(ChordType type)
{
    return fixedTable(type);
}

RawChord ChordEngine::buildFixedChord(int rootPitchClass, ChordType type,
                                       const std::vector<int>* customOffsets)
{
    RawChord chord;
    chord.rootPitchClass = wrapPitchClass(rootPitchClass);
    chord.offsets = (type == ChordType::Custom && customOffsets != nullptr)
                        ? *customOffsets
                        : fixedTable(type);
    chord.quality = qualityFromOffsets(chord.offsets);
    return chord;
}

RawChord ChordEngine::buildDiatonicChord(const std::vector<int>& scaleIntervals,
                                          int scaleRootPitchClass,
                                          int degree,
                                          ExtensionLevel extension)
{
    RawChord chord;
    const int voices = std::min(extensionToVoiceCount(extension),
                                 static_cast<int>(scaleIntervals.size()));

    // Stack the scale in thirds: degree, degree+2, degree+4, ... Using
    // ScaleEngine's own degree->pitch mapping guarantees every tone stays on
    // the scale, so the resulting chord can never be "wrong".
    std::vector<int> absolutePitches;
    absolutePitches.reserve(static_cast<size_t>(voices));
    for (int v = 0; v < voices; ++v)
    {
        int step = degree + 2 * v;
        absolutePitches.push_back(ScaleEngine::degreeToMidi(scaleIntervals, scaleRootPitchClass, step));
    }

    const int chordRootMidi = absolutePitches.front();
    chord.rootPitchClass = wrapPitchClass(chordRootMidi);
    chord.offsets.reserve(absolutePitches.size());
    for (int p : absolutePitches)
        chord.offsets.push_back(p - chordRootMidi);

    chord.quality = qualityFromOffsets(chord.offsets);
    return chord;
}

RawChord ChordEngine::secondaryDominant(int targetRootPitchClass)
{
    const int dominantRoot = wrapPitchClass(targetRootPitchClass + 7); // a 5th above target
    return buildFixedChord(dominantRoot, ChordType::Dom7);
}

std::string ChordEngine::qualityFromOffsets(const std::vector<int>& offsets)
{
    if (offsets.size() <= 1)
        return "";

    bool hasMinor3 = false, hasMajor3 = false, hasSus2 = false, hasSus4 = false;
    bool hasDim5 = false, hasPerfect5 = false, hasAug5 = false;
    bool has6 = false, hasMin7 = false, hasMaj7 = false;
    bool has9 = false, has11 = false, hasSharp11 = false, has13 = false;
    bool onlyRootAndFifth = (offsets.size() == 2);

    for (int off : offsets)
    {
        if (off == 0) continue;
        const int pc = ((off % 12) + 12) % 12;
        const bool extended = off >= 13;

        if (!extended)
        {
            switch (pc)
            {
                case 2: hasSus2 = true; break;
                case 3: hasMinor3 = true; break;
                case 4: hasMajor3 = true; break;
                case 5: hasSus4 = true; break;
                case 6: hasDim5 = true; break;
                case 7: hasPerfect5 = true; break;
                case 8: hasAug5 = true; break;
                case 9: has6 = true; break;
                case 10: hasMin7 = true; break;
                case 11: hasMaj7 = true; break;
                default: break;
            }
        }
        else
        {
            switch (pc)
            {
                // Collapse b9/9/#9 and b13/13 into their tier ("9"/"13") —
                // the Shift System's tier (7/9/11/13) reflects how many
                // scale-thirds were stacked, not whether that tone happens
                // to be altered (e.g. natural minor's diatonic 13 is a b13).
                case 1: case 2: case 3: has9 = true; break;
                case 5: has11 = true; break;
                case 6: hasSharp11 = true; break;
                case 8: case 9: has13 = true; break;
                default: break;
            }
        }
    }

    std::string base;
    if (onlyRootAndFifth && hasPerfect5)
        base = "5";
    else if (hasMinor3 && hasDim5 && !hasPerfect5)
        base = has6 ? "dim7" : (hasMin7 ? "m7b5" : "dim");
    else if (hasMinor3)
        base = "m";
    else if (hasMajor3 && hasAug5 && !hasPerfect5)
        base = "aug";
    else if (hasSus2 && !hasMajor3 && !hasMinor3)
        base = "sus2";
    else if (hasSus4 && !hasMajor3 && !hasMinor3)
        base = "sus4";
    else
        base = ""; // plain major triad

    std::string seventh;
    if (hasMaj7) seventh = "maj7";
    else if (hasMin7 && base != "dim7" && base != "m7b5") seventh = "7";
    else if (has6 && base != "dim7") seventh = "6";

    std::string numericTail;
    if (has13) numericTail = "13";
    else if (has11) numericTail = "11";
    else if (has9) numericTail = seventh.empty() ? "add9" : "9";

    std::string result = base;
    if (!numericTail.empty() && numericTail != "add9")
    {
        // 9/11/13 already imply the 7th in the label per jazz convention.
        result += numericTail;
    }
    else
    {
        result += seventh;
        result += numericTail; // "" or "add9"
    }

    if (hasSharp11)
        result += "#11";

    return result;
}

} // namespace twins
