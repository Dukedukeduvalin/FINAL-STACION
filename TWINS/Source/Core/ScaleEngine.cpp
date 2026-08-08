#include "ScaleEngine.h"
#include <stdexcept>

namespace twins {

namespace {

const std::vector<ScaleInfo>& table()
{
    static const std::vector<ScaleInfo> kScales = {
        { ScaleType::Major,              "Major (Ionian)",        {0,2,4,5,7,9,11} },
        { ScaleType::NaturalMinor,       "Natural Minor",         {0,2,3,5,7,8,10} },
        { ScaleType::HarmonicMinor,      "Harmonic Minor",        {0,2,3,5,7,8,11} },
        { ScaleType::MelodicMinor,       "Melodic Minor",         {0,2,3,5,7,9,11} },
        { ScaleType::Dorian,             "Dorian",                {0,2,3,5,7,9,10} },
        { ScaleType::Phrygian,           "Phrygian",              {0,1,3,5,7,8,10} },
        { ScaleType::Lydian,             "Lydian",                {0,2,4,6,7,9,11} },
        { ScaleType::Mixolydian,         "Mixolydian",            {0,2,4,5,7,9,10} },
        { ScaleType::Locrian,            "Locrian",               {0,1,3,5,6,8,10} },

        { ScaleType::MajorPentatonic,    "Major Pentatonic",      {0,2,4,7,9} },
        { ScaleType::MinorPentatonic,    "Minor Pentatonic",      {0,3,5,7,10} },
        { ScaleType::Blues,              "Blues",                 {0,3,5,6,7,10} },
        { ScaleType::Egyptian,           "Egyptian",              {0,2,5,7,10} },
        { ScaleType::Ritusen,            "Ritusen",               {0,2,5,7,9} },
        { ScaleType::Hirajoshi,          "Japanese (Hirajoshi)",  {0,2,3,7,8} },
        { ScaleType::InSen,              "In Sen",                {0,1,5,7,10} },
        { ScaleType::Iwato,              "Iwato",                 {0,1,5,6,10} },
        { ScaleType::Chinese,            "Chinese",               {0,4,6,7,11} },

        { ScaleType::WholeTone,          "Whole Tone",            {0,2,4,6,8,10} },
        { ScaleType::Chromatic,          "Chromatic",             {0,1,2,3,4,5,6,7,8,9,10,11} },

        { ScaleType::HarmonicMajor,      "Harmonic Major",        {0,2,4,5,7,8,11} },
        { ScaleType::DoubleHarmonic,     "Double Harmonic (Byzantine)", {0,1,4,5,7,8,11} },
        { ScaleType::HungarianMinor,     "Hungarian Minor",       {0,2,3,6,7,8,11} },
        { ScaleType::HungarianMajor,     "Hungarian Major",       {0,3,4,6,7,9,10} },
        { ScaleType::NeapolitanMinor,    "Neapolitan Minor",      {0,1,3,5,7,8,11} },
        { ScaleType::NeapolitanMajor,    "Neapolitan Major",      {0,1,3,5,7,9,11} },
        { ScaleType::Persian,            "Persian",               {0,1,4,5,6,8,11} },
        { ScaleType::SpanishGypsy,       "Spanish Gypsy (Phrygian Dominant)", {0,1,4,5,7,8,10} },
        { ScaleType::RomanianMinor,      "Romanian Minor",        {0,2,3,6,7,9,10} },
        { ScaleType::UkrainianDorian,    "Ukrainian Dorian",      {0,2,3,6,7,9,10} },
        { ScaleType::Enigmatic,          "Enigmatic",             {0,1,4,6,8,10,11} },
        { ScaleType::EnigmaticMinor,     "Enigmatic Minor",       {0,1,3,6,8,9,11} },

        { ScaleType::OctatonicWholeHalf, "Octatonic (Whole-Half)",{0,2,3,5,6,8,9,11} },
        { ScaleType::OctatonicHalfWhole, "Octatonic (Half-Whole)",{0,1,3,4,6,7,9,10} },

        { ScaleType::BebopDominant,      "Bebop Dominant",        {0,2,4,5,7,9,10,11} },
        { ScaleType::BebopMajor,         "Bebop Major",           {0,2,4,5,7,8,9,11} },

        { ScaleType::DorianB2,           "Dorian b2",             {0,1,3,5,7,9,10} },
        { ScaleType::LydianAugmented,    "Lydian Augmented",      {0,2,4,6,8,9,11} },
        { ScaleType::LydianDominant,     "Lydian Dominant",       {0,2,4,6,7,9,10} },
        { ScaleType::MixolydianB6,       "Mixolydian b6",         {0,2,4,5,7,8,10} },
        { ScaleType::LocrianNatural2,    "Locrian Natural 2",     {0,2,3,5,6,8,10} },
        { ScaleType::AlteredScale,       "Altered (Super Locrian)", {0,1,3,4,6,8,10} },

        { ScaleType::LocrianNatural6,    "Locrian Natural 6",     {0,1,3,5,6,9,10} },
        { ScaleType::IonianAugmented,    "Ionian #5 (Augmented)", {0,2,4,5,8,9,11} },
        { ScaleType::LydianSharp2,       "Lydian #2",             {0,3,4,6,7,9,11} },
        { ScaleType::UltraLocrian,       "Ultra Locrian",         {0,1,3,4,6,8,9} },

        { ScaleType::Purvi,              "Purvi",                 {0,1,4,6,7,8,11} },
        { ScaleType::Todi,               "Todi",                  {0,1,3,6,7,8,11} },
        { ScaleType::Marva,              "Marva",                 {0,1,4,6,7,9,11} },
        { ScaleType::Bhairav,            "Bhairav",               {0,1,4,5,7,8,11} },
        { ScaleType::AhirBhairav,        "Ahir Bhairav",          {0,1,4,5,7,9,10} },
    };
    return kScales;
}

} // namespace

const std::vector<int>& ScaleEngine::intervalsFor(ScaleType type)
{
    for (const auto& info : table())
        if (info.type == type)
            return info.intervals;

    static const std::vector<int> fallbackMajor = {0,2,4,5,7,9,11};
    return fallbackMajor;
}

const char* ScaleEngine::nameFor(ScaleType type)
{
    for (const auto& info : table())
        if (info.type == type)
            return info.name;
    return "Custom";
}

const std::vector<ScaleInfo>& ScaleEngine::allScales()
{
    return table();
}

int ScaleEngine::degreeToMidi(const std::vector<int>& intervals, int rootMidi, int degree)
{
    const int n = static_cast<int>(intervals.size());
    if (n == 0)
        return rootMidi;

    // Support negative degrees and degrees beyond one octave by folding
    // through full octaves of the scale.
    int octaveShift = 0;
    int idx = degree;
    while (idx < 0) { idx += n; octaveShift -= 1; }
    while (idx >= n) { idx -= n; octaveShift += 1; }

    return rootMidi + intervals[idx] + 12 * octaveShift;
}

} // namespace twins
