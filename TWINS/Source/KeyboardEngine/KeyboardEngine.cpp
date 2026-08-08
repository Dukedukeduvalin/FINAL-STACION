#include "KeyboardEngine.h"
#include <array>
#include <cctype>

namespace twins {

namespace {

// Index in the row string -> is it a white key (diatonic) position?
// Mirrors one physical piano octave: C D E F G A B are white (indices
// 0,2,4,5,7,9,11), C# D# F# G# A# are black (indices 1,3,6,8,10).
constexpr std::array<bool, 12> kIsWhite = {
    true, false, true, false, true, true, false, true, false, true, false, true
};

// index -> diatonic degree (0-6) for white keys, -1 for black keys.
constexpr std::array<int, 12> kDegreeForSlot = {
    0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6
};

// index -> the diatonic degree immediately to the right, used as the
// secondary-dominant target for black-key slots.
constexpr std::array<int, 12> kSecondaryTargetForSlot = {
    -1, 1, -1, 2, -1, -1, 4, -1, 5, -1, 6, -1
};

} // namespace

const std::string& KeyboardEngine::lowerRowLayout()
{
    static const std::string layout = "ZSXDCVGBHNJM";
    return layout;
}

const std::string& KeyboardEngine::upperRowLayout()
{
    static const std::string layout = "Q2W3ER5T6Y7U";
    return layout;
}

KeySlot KeyboardEngine::resolveKey(char key)
{
    const char upper = static_cast<char>(std::toupper(static_cast<unsigned char>(key)));

    const auto& lower = lowerRowLayout();
    const auto& upperRow = upperRowLayout();

    int slotIndex = -1;
    KeyRow row = KeyRow::Lower;

    if (auto pos = lower.find(upper); pos != std::string::npos)
    {
        slotIndex = static_cast<int>(pos);
        row = KeyRow::Lower;
    }
    else if (auto pos2 = upperRow.find(upper); pos2 != std::string::npos)
    {
        slotIndex = static_cast<int>(pos2);
        row = KeyRow::Upper;
    }
    else
    {
        return KeySlot{};
    }

    KeySlot slot;
    slot.valid = true;
    slot.row = row;
    slot.chromaticSlot = slotIndex;
    slot.isDiatonic = kIsWhite[static_cast<size_t>(slotIndex)];
    slot.diatonicDegree = kDegreeForSlot[static_cast<size_t>(slotIndex)];
    slot.secondaryTargetDegree = kSecondaryTargetForSlot[static_cast<size_t>(slotIndex)];
    return slot;
}

} // namespace twins
