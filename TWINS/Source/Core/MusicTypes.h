#pragma once

#include <array>
#include <string>
#include <vector>

namespace twins {

// A root note, independent of octave. Value = semitone offset from C.
enum class RootNote : int
{
    C = 0, CSharp, D, DSharp, E, F, FSharp, G, GSharp, A, ASharp, B
};

inline constexpr std::array<const char*, 12> kRootNoteNames = {
    "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"
};

inline const char* rootNoteName(RootNote r) { return kRootNoteNames[static_cast<size_t>(r)]; }

// Extension level used by the Shift System (Shift/Ctrl/Alt/Space) and by
// Composer/Performance modes when stacking a diatonic chord in thirds.
enum class ExtensionLevel : int
{
    Triad = 0,
    Seventh,
    Ninth,
    Eleventh,
    Thirteenth
};

// A fully resolved chord voicing: absolute MIDI note numbers (already voiced,
// already voice-led) plus a human readable label for the UI.
struct VoicedChord
{
    std::vector<int> midiNotes; // sorted ascending, empty == silence
    std::string label;          // e.g. "Cm7", "F#dim", "Bb/D"
    int rootPitchClass = 0;     // 0-11, root of the chord (not the voicing's lowest note)
};

inline int wrapPitchClass(int semitone)
{
    int pc = semitone % 12;
    return pc < 0 ? pc + 12 : pc;
}

} // namespace twins
