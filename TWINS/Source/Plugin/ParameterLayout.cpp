#include "ParameterLayout.h"
#include "ParameterIDs.h"
#include "../Core/ScaleEngine.h"
#include "../Core/MusicTypes.h"

namespace twins {

namespace {

juce::StringArray rootChoices()
{
    juce::StringArray choices;
    for (auto* name : kRootNoteNames) choices.add(name);
    return choices;
}

juce::StringArray scaleChoices()
{
    juce::StringArray choices;
    for (const auto& info : ScaleEngine::allScales()) choices.add(info.name);
    return choices;
}

} // namespace

juce::AudioProcessorValueTreeState::ParameterLayout createTwinsParameterLayout()
{
    std::vector<std::unique_ptr<juce::RangedAudioParameter>> params;

    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::root, "Root", rootChoices(), 0));
    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::scale, "Scale", scaleChoices(), 1)); // default: Natural Minor
    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::mode, "Mode",
        juce::StringArray { "Single Note", "Piano", "Chord Mode", "Chord Performance",
                             "Performance+", "Live", "Composer", "Guitar", "Orchestra" },
        3));
    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::extension, "Extension",
        juce::StringArray { "Triad", "7th", "9th", "11th", "13th" }, 0));
    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::voicing, "Voicing",
        juce::StringArray { "Close", "Open", "Wide", "Drop 2", "Drop 3" }, 0));
    params.push_back(std::make_unique<juce::AudioParameterChoice>(
        ParamID::bassMode, "Bass Mode",
        juce::StringArray { "Root", "Fifth", "Octave", "Walking", "808", "Manual", "Automatic" }, 0));
    params.push_back(std::make_unique<juce::AudioParameterBool>(
        ParamID::smartBass, "Smart Bass", true));
    params.push_back(std::make_unique<juce::AudioParameterBool>(
        ParamID::secondaryDominants, "Secondary Dominants", true));
    params.push_back(std::make_unique<juce::AudioParameterFloat>(
        ParamID::humanizeTiming, "Humanize Timing", 0.0f, 30.0f, 0.0f));
    params.push_back(std::make_unique<juce::AudioParameterFloat>(
        ParamID::humanizeVelocity, "Humanize Velocity", 0.0f, 1.0f, 0.0f));
    params.push_back(std::make_unique<juce::AudioParameterFloat>(
        ParamID::swing, "Swing", 0.0f, 1.0f, 0.0f));

    return { params.begin(), params.end() };
}

} // namespace twins
