// Standalone, JUCE-free correctness tests for the TWINS core engines.
// Build & run directly with g++, no plugin SDK required:
//   g++ -std=c++17 -I../Source -I../Source/Core -I../Source/KeyboardEngine \
//       CoreEngineTests.cpp ../Source/Core/*.cpp ../Source/KeyboardEngine/*.cpp \
//       -o twins_core_tests && ./twins_core_tests

#include <cassert>
#include <cstdio>
#include <string>

#include "../Source/Core/ScaleEngine.h"
#include "../Source/Core/ChordEngine.h"
#include "../Source/Core/VoiceLeadingEngine.h"
#include "../Source/Core/BassEngine.h"
#include "../Source/Core/ProgressionEngine.h"
#include "../Source/Core/TwinsEngine.h"
#include "../Source/KeyboardEngine/KeyboardEngine.h"

using namespace twins;

static int failures = 0;

#define CHECK(cond) do { \
    if (!(cond)) { \
        std::printf("FAILED: %s  (%s:%d)\n", #cond, __FILE__, __LINE__); \
        ++failures; \
    } else { \
        std::printf("ok: %s\n", #cond); \
    } \
} while (0)

static std::string chordName(const RawChord& c)
{
    return std::string(rootNoteName(static_cast<RootNote>(c.rootPitchClass))) + c.quality;
}

int main()
{
    // --- ScaleEngine ---------------------------------------------------
    const auto& naturalMinor = ScaleEngine::intervalsFor(ScaleType::NaturalMinor);
    CHECK((naturalMinor == std::vector<int>{0,2,3,5,7,8,10}));

    // Every scale must be a well-formed ascending 12-EDO interval set
    // starting at 0 and wrapping to exactly 12 semitones — this is what
    // makes it safe to add scales by just appending table rows.
    {
        bool allWellFormed = true;
        for (const auto& info : ScaleEngine::allScales())
        {
            const auto& ivs = info.intervals;
            if (ivs.empty() || ivs.front() != 0) { allWellFormed = false; break; }
            for (size_t i = 1; i < ivs.size(); ++i)
                if (ivs[i] <= ivs[i - 1] || ivs[i] >= 12) { allWellFormed = false; break; }
        }
        std::printf("  scale library size: %zu\n", ScaleEngine::allScales().size());
        CHECK(allWellFormed);
        CHECK(ScaleEngine::allScales().size() >= 90);
    }

    // --- ChordEngine: the exact "Root C / Natural Minor" example from spec
    {
        const int rootPc = static_cast<int>(RootNote::C);
        const char* expected[7] = { "Cm", "Ddim", "Eb", "Fm", "Gm", "Ab", "Bb" };
        for (int degree = 0; degree < 7; ++degree)
        {
            RawChord c = ChordEngine::buildDiatonicChord(naturalMinor, rootPc, degree, ExtensionLevel::Triad);
            std::string name = chordName(c);
            std::printf("  degree %d -> %s (expected %s)\n", degree, name.c_str(), expected[degree]);
            CHECK(name == expected[degree]);
        }
    }

    // --- ChordEngine: the "Root D / Natural Minor" example from spec ---
    {
        const int rootPc = static_cast<int>(RootNote::D);
        const char* expected[7] = { "Dm", "Edim", "F", "Gm", "Am", "Bb", "C" };
        for (int degree = 0; degree < 7; ++degree)
        {
            RawChord c = ChordEngine::buildDiatonicChord(naturalMinor, rootPc, degree, ExtensionLevel::Triad);
            std::string name = chordName(c);
            std::printf("  degree %d -> %s (expected %s)\n", degree, name.c_str(), expected[degree]);
            CHECK(name == expected[degree]);
        }
    }

    // --- Shift System: Z key (degree 0) through all extension levels ---
    {
        const int rootPc = static_cast<int>(RootNote::C);
        struct { ExtensionLevel ext; const char* expected; } cases[] = {
            { ExtensionLevel::Triad,      "Cm" },
            { ExtensionLevel::Seventh,    "Cm7" },
            { ExtensionLevel::Ninth,      "Cm9" },
            { ExtensionLevel::Eleventh,   "Cm11" },
            { ExtensionLevel::Thirteenth, "Cm13" },
        };
        for (auto& tc : cases)
        {
            RawChord c = ChordEngine::buildDiatonicChord(naturalMinor, rootPc, 0, tc.ext);
            std::string name = chordName(c);
            std::printf("  shift-system -> %s (expected %s)\n", name.c_str(), tc.expected);
            CHECK(name == tc.expected);
        }
    }

    // --- KeyboardEngine layout -------------------------------------------
    {
        KeySlot z = KeyboardEngine::resolveKey('Z');
        CHECK(z.valid && z.isDiatonic && z.diatonicDegree == 0 && z.row == KeyRow::Lower);

        KeySlot s = KeyboardEngine::resolveKey('S');
        CHECK(s.valid && !s.isDiatonic && s.secondaryTargetDegree == 1);

        KeySlot q = KeyboardEngine::resolveKey('Q');
        CHECK(q.valid && q.isDiatonic && q.diatonicDegree == 0 && q.row == KeyRow::Upper);

        KeySlot m = KeyboardEngine::resolveKey('M');
        CHECK(m.valid && m.isDiatonic && m.diatonicDegree == 6);

        KeySlot bogus = KeyboardEngine::resolveKey('!');
        CHECK(!bogus.valid);
    }

    // --- VoiceLeadingEngine: consecutive diatonic chords stay close ----
    {
        const int rootPc = static_cast<int>(RootNote::C);
        RawChord cm = ChordEngine::buildDiatonicChord(naturalMinor, rootPc, 0, ExtensionLevel::Triad);
        RawChord ddim = ChordEngine::buildDiatonicChord(naturalMinor, rootPc, 1, ExtensionLevel::Triad);

        std::vector<int> v1 = VoiceLeadingEngine::voiceChord(cm, {}, 60);
        std::vector<int> v2 = VoiceLeadingEngine::voiceChord(ddim, v1, 60);

        int movement = VoiceLeadingEngine::totalMovement(v1, v2);
        std::printf("  voice leading movement Cm->Ddim = %d semitones (voicing sizes %zu/%zu)\n",
                    movement, v1.size(), v2.size());
        CHECK(movement <= 6); // should be small, never a random octave jump
    }

    // --- BassEngine ------------------------------------------------------
    {
        RawChord cm = ChordEngine::buildDiatonicChord(naturalMinor, static_cast<int>(RootNote::C), 0, ExtensionLevel::Triad);
        int bass = BassEngine::generateBassNote(cm, BassMode::Root, -1, 36);
        CHECK(bass % 12 == 0); // C, any octave
        CHECK(bass >= 30 && bass <= 42); // placed near the requested octave
    }

    // --- ProgressionEngine -------------------------------------------
    {
        ProgressionEngine prog;
        prog.noteChordPlayed(0);
        prog.noteChordPlayed(4);
        prog.noteChordPlayed(5);
        prog.noteChordPlayed(3);
        std::string name = prog.detectProgression();
        std::printf("  detected progression: '%s'\n", name.c_str());
        CHECK(name == "I - V - vi - IV");
        CHECK(prog.suggestNextDegree() == 4); // IV -> V
    }

    // --- TwinsEngine facade: end-to-end key press ----------------------
    {
        TwinsSettings settings;
        settings.root = RootNote::C;
        settings.scale = ScaleType::NaturalMinor;
        settings.mode = PerformanceMode::PerformancePlus;
        settings.bassMode = BassMode::Root;

        TwinsEngine engine(settings);
        PlayResult r = engine.keyDown('Z', false, false, false, false);
        std::printf("  TwinsEngine 'Z' -> label=%s notes=%zu bass=%d\n",
                    r.chordLabel.c_str(), r.notesOn.size(), r.bassNote);
        CHECK(r.hasSound);
        CHECK(r.chordLabel == "Cm");
        CHECK(r.notesOn.size() == 3);
        CHECK(r.bassNote % 12 == 0);

        PlayResult r7 = engine.keyDown('Z', true, false, false, false); // Shift+Z = Cm7
        CHECK(r7.chordLabel == "Cm7");
        CHECK(r7.notesOn.size() == 4);
    }

    std::printf(failures == 0 ? "\nALL TESTS PASSED\n" : "\n%d TEST(S) FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
