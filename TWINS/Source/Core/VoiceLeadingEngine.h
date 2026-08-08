#pragma once

#include <vector>
#include "MusicTypes.h"
#include "ChordEngine.h"

namespace twins {

enum class VoicingStyle : int
{
    Close, Open, Wide, Drop2, Drop3
};

// Turns a RawChord (pitch classes only) into absolute MIDI notes, always
// choosing the octave placement closest to whatever was just played. This is
// the "voice leading AI": minimum motion, natural sound, never a random
// register jump between chords.
class VoiceLeadingEngine
{
public:
    static std::vector<int> voiceChord(const RawChord& chord,
                                        const std::vector<int>& previousVoicing,
                                        int centerMidi,
                                        VoicingStyle style = VoicingStyle::Close);

    // Total absolute semitone movement between two voicings matched by
    // nearest-neighbour — exposed mainly for tests/telemetry.
    static int totalMovement(const std::vector<int>& from, const std::vector<int>& to);

private:
    VoiceLeadingEngine() = delete;
};

} // namespace twins
