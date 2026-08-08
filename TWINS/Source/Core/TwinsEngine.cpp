#include "TwinsEngine.h"
#include <algorithm>

namespace twins {

TwinsEngine::TwinsEngine(TwinsSettings initial) : state(std::move(initial)) {}

void TwinsEngine::setSettings(const TwinsSettings& newSettings) { state = newSettings; }

const std::vector<int>& TwinsEngine::activeScaleIntervals() const
{
    if (state.scale == ScaleType::Custom && !state.customScaleIntervals.empty())
        return state.customScaleIntervals;
    return ScaleEngine::intervalsFor(state.scale);
}

int TwinsEngine::rootPitchClass() const { return static_cast<int>(state.root); }

ExtensionLevel TwinsEngine::resolveExtension(ExtensionLevel base, bool shift, bool ctrl, bool alt, bool space)
{
    // Highest modifier held wins: Space (13) > Alt (11) > Ctrl (9) > Shift (7).
    if (space) return ExtensionLevel::Thirteenth;
    if (alt)   return ExtensionLevel::Eleventh;
    if (ctrl)  return ExtensionLevel::Ninth;
    if (shift) return ExtensionLevel::Seventh;
    return base;
}

PlayResult TwinsEngine::keyDown(char physicalKey, bool shift, bool ctrl, bool alt, bool space)
{
    PlayResult result;
    const KeySlot slot = KeyboardEngine::resolveKey(physicalKey);
    if (!slot.valid)
        return result;

    const bool chromaticMode = (state.mode == PerformanceMode::SingleNote
                              || state.mode == PerformanceMode::Piano);

    if (chromaticMode)
    {
        const int octaveBase = state.centerMidi - (((state.centerMidi % 12) + 12) % 12);
        const int rowOffset = (slot.row == KeyRow::Upper) ? 12 : 0;
        result.hasSound = true;
        result.singleNote = octaveBase + rowOffset + slot.chromaticSlot;
        result.velocity = humanizer.humanizeVelocity(100, state.humanize);
        result.timingOffsetMs = humanizer.humanizeTimingMs(state.humanize);
        return result;
    }

    const auto& scaleIntervals = activeScaleIntervals();
    const int rootPc = rootPitchClass();

    RawChord raw;
    bool isSecondaryDominant = false;

    if (slot.isDiatonic)
    {
        const ExtensionLevel extension = resolveExtension(state.baseExtension, shift, ctrl, alt, space);
        raw = ChordEngine::buildDiatonicChord(scaleIntervals, rootPc, slot.diatonicDegree, extension);
    }
    else if (state.secondaryDominantsOnBlackKeys && slot.secondaryTargetDegree >= 0)
    {
        const int targetPc = wrapPitchClass(
            ScaleEngine::degreeToMidi(scaleIntervals, rootPc, slot.secondaryTargetDegree));
        raw = ChordEngine::secondaryDominant(targetPc);
        isSecondaryDominant = true;
    }
    else
    {
        return result; // dead black key: secondary dominants disabled
    }

    VoicingStyle voicing = state.voicing;
    if (state.mode == PerformanceMode::Guitar)
        voicing = VoicingStyle::Open;
    else if (state.mode == PerformanceMode::Orchestra)
        voicing = VoicingStyle::Wide;

    const int center = state.centerMidi + (slot.row == KeyRow::Upper ? 12 : 0);
    const std::vector<int> voiced = VoiceLeadingEngine::voiceChord(raw, lastVoicing, center, voicing);
    lastVoicing = voiced;

    result.hasSound = true;
    result.notesOn = voiced;
    result.chordLabel = std::string(rootNoteName(static_cast<RootNote>(raw.rootPitchClass))) + raw.quality;
    result.velocity = humanizer.humanizeVelocity(100, state.humanize);
    result.timingOffsetMs = humanizer.humanizeTimingMs(state.humanize);

    const bool useSmartBass = state.smartBassEnabled
        && (state.mode == PerformanceMode::PerformancePlus
         || state.mode == PerformanceMode::Live
         || state.mode == PerformanceMode::Composer
         || state.mode == PerformanceMode::Guitar
         || state.mode == PerformanceMode::Orchestra);

    if (useSmartBass)
    {
        BassMode bassMode = state.bassMode;
        if (state.mode == PerformanceMode::Orchestra)
            bassMode = BassMode::Octave;

        result.bassNote = BassEngine::generateBassNote(raw, bassMode, lastBassNote, state.bassOctaveMidi);
        lastBassNote = result.bassNote;
    }

    if (!isSecondaryDominant && slot.isDiatonic)
        progression.noteChordPlayed(slot.diatonicDegree);

    return result;
}

} // namespace twins
