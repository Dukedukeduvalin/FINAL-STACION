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

        { ScaleType::MajorLocrian,       "Major Locrian",         {0,2,4,5,6,8,10} },
        { ScaleType::LeadingWholeTone,   "Leading Whole Tone",    {0,2,4,6,8,10,11} },
        { ScaleType::AugmentedScale,     "Augmented Scale",       {0,3,4,7,8,11} },
        { ScaleType::AugmentedScaleInverted, "Augmented Scale (Inverted)", {0,1,4,5,8,9} },
        { ScaleType::Prometheus,         "Prometheus",            {0,2,4,6,9,10} },
        { ScaleType::PrometheusNeapolitan, "Prometheus Neapolitan", {0,1,4,6,9,10} },
        { ScaleType::TritoneScale,       "Tritone Scale",         {0,1,4,6,7,10} },
        { ScaleType::TwoSemitoneTritoneScale, "Two-Semitone Tritone", {0,1,2,6,7,8} },
        { ScaleType::CompositeBlues,     "Composite Blues",       {0,2,3,4,5,7,9,10} },
        { ScaleType::MajorBlues,         "Major Blues",           {0,2,3,4,7,9} },
        { ScaleType::BebopMelodicMinor,  "Bebop Melodic Minor",   {0,2,3,5,7,9,10,11} },
        { ScaleType::BebopHarmonicMinor, "Bebop Harmonic Minor",  {0,2,3,5,7,8,9,11} },
        { ScaleType::ManGong,            "Man Gong",              {0,3,5,8,10} },
        { ScaleType::Kumoi,              "Kumoi",                 {0,2,3,7,9} },
        { ScaleType::HonKumoiJoshi,      "Hon Kumoi Joshi",       {0,1,5,7,8} },
        { ScaleType::PelogApprox,        "Pelog (approx.)",       {0,1,3,7,8} },
        { ScaleType::Spanish8Tone,       "Spanish 8-Tone",        {0,1,3,4,5,7,8,10} },

        // Cross-cultural aliases — same pitch collection, the name a
        // different tradition uses for it (Western equivalent spelled out).
        { ScaleType::Algerian,           "Algerian (= Hungarian Minor)", {0,2,3,6,7,8,11} },
        { ScaleType::FreygishAhavaRaba,  "Freygish / Ahava Raba (= Phrygian Dominant)", {0,1,4,5,7,8,10} },
        { ScaleType::KafiThaat,          "Kafi Thaat (= Dorian)", {0,2,3,5,7,9,10} },
        { ScaleType::BhairaviThaat,      "Bhairavi Thaat (= Phrygian)", {0,1,3,5,7,8,10} },
        { ScaleType::YamanThaat,         "Yaman Thaat (= Lydian)", {0,2,4,6,7,9,11} },
        { ScaleType::KhamajThaat,        "Khamaj Thaat (= Mixolydian)", {0,2,4,5,7,9,10} },
        { ScaleType::AsavariThaat,       "Asavari Thaat (= Natural Minor)", {0,2,3,5,7,8,10} },

        // Harmonic Major family (modes II, III, IV, VI, VII — mode I is
        // HarmonicMajor above, mode V duplicates Ahir Bhairav so it's
        // intentionally not listed twice).
        { ScaleType::HarmonicMajorII,    "Harmonic Major II",     {0,2,3,5,6,9,10} },
        { ScaleType::HarmonicMajorIII,   "Harmonic Major III",    {0,1,3,4,7,8,10} },
        { ScaleType::HarmonicMajorIV,    "Harmonic Major IV",     {0,2,3,6,7,9,11} },
        { ScaleType::HarmonicMajorVI,    "Harmonic Major VI",     {0,3,4,6,8,9,11} },
        { ScaleType::HarmonicMajorVII,   "Harmonic Major VII",    {0,1,3,5,6,8,9} },

        // Double Harmonic family (mode IV duplicates Algerian/Hungarian
        // Minor above so it's intentionally not listed twice; mode V is
        // the well-known "Oriental" scale).
        { ScaleType::DoubleHarmonicII,   "Double Harmonic II",    {0,3,4,6,7,10,11} },
        { ScaleType::DoubleHarmonicIII,  "Double Harmonic III",   {0,1,3,4,7,8,9} },
        { ScaleType::Oriental,           "Oriental",              {0,1,4,5,6,9,10} },
        { ScaleType::DoubleHarmonicVI,   "Double Harmonic VI",    {0,3,4,5,8,9,11} },
        { ScaleType::DoubleHarmonicVII,  "Double Harmonic VII",   {0,1,2,5,6,8,9} },

        // Neapolitan Minor family (modes II-VII)
        { ScaleType::NeapolitanMinorII,  "Neapolitan Minor II",   {0,2,4,6,7,10,11} },
        { ScaleType::NeapolitanMinorIII, "Neapolitan Minor III",  {0,2,4,5,8,9,10} },
        { ScaleType::NeapolitanMinorIV,  "Neapolitan Minor IV",   {0,2,3,6,7,8,10} },
        { ScaleType::NeapolitanMinorV,   "Neapolitan Minor V",    {0,1,4,5,6,8,10} },
        { ScaleType::NeapolitanMinorVI,  "Neapolitan Minor VI",   {0,3,4,5,7,9,11} },
        { ScaleType::NeapolitanMinorVII, "Neapolitan Minor VII",  {0,1,2,4,6,8,9} },

        // Neapolitan Major family (modes III, IV, VI, VII — modes II and V
        // duplicate Leading Whole Tone and Mixolydian b6 above).
        { ScaleType::NeapolitanMajorIII, "Neapolitan Major III",  {0,2,4,6,8,9,10} },
        { ScaleType::NeapolitanMajorIV,  "Neapolitan Major IV",   {0,2,4,6,7,8,10} },
        { ScaleType::NeapolitanMajorVI,  "Neapolitan Major VI",   {0,2,3,4,6,8,10} },
        { ScaleType::NeapolitanMajorVII, "Neapolitan Major VII",  {0,1,2,4,6,8,10} },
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

    return rootMidi + intervals[static_cast<size_t>(idx)] + 12 * octaveShift;
}

} // namespace twins
