#pragma once

#include <string>

namespace twins {

// TWINS KEYBOARD ENGINE
//
// Converts the physical QWERTY keyboard into a musical keyboard, independent
// of any DAW/OS "typing keyboard to piano" feature. Two rows, laid out
// exactly like the white/black keys of a piano:
//
//   Lower row (octave N):   Z S X D C V G B H N J M
//   Upper row (octave N+1): Q 2 W 3 E R 5 T 6 Y 7 U
//
// The "white key" positions (Z X C V B N M / Q W E R T Y U) are the seven
// diatonic scale degrees. The "black key" positions (S D G H J / 2 3 5 6 7)
// sit exactly where a piano's black keys would, and in Chord Performance
// mode they are used for secondary-dominant / passing chords instead of
// being dead keys.
enum class KeyRow { Lower, Upper };

struct KeySlot
{
    bool valid = false;
    KeyRow row = KeyRow::Lower;

    // Position within the row, 0-11, following the physical black/white
    // layout of one piano octave (0=C position ... 11=B position). Used
    // directly as a semitone offset in Single Note / Piano modes.
    int chromaticSlot = -1;

    bool isDiatonic = false;   // true for white-key (Z X C V B N M) positions
    int diatonicDegree = -1;   // 0-6 when isDiatonic is true

    // When !isDiatonic (a black-key slot), this is the scale degree (0-6)
    // of the diatonic chord this key sits just to the left of — the natural
    // target for a secondary dominant / passing chord.
    int secondaryTargetDegree = -1;
};

class KeyboardEngine
{
public:
    static const std::string& lowerRowLayout(); // "ZSXDCVGBHNJM"
    static const std::string& upperRowLayout(); // "Q2W3ER5T6Y7U"

    // Resolves a single keystroke (case-insensitive) to its musical slot.
    // Returns KeySlot{valid=false} for keys outside the two rows.
    static KeySlot resolveKey(char key);

private:
    KeyboardEngine() = delete;
};

} // namespace twins
