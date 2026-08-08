#include "PluginProcessor.h"
#include "PluginEditor.h"
#include "ParameterIDs.h"
#include "../KeyboardEngine/KeyboardEngine.h"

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

juce::AudioProcessorValueTreeState::ParameterLayout TwinsAudioProcessor::createParameterLayout()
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

TwinsAudioProcessor::TwinsAudioProcessor()
    : AudioProcessor(BusesProperties()) // no audio buses at all: pure MIDI effect
    , apvts(*this, nullptr, "TWINS", createParameterLayout())
{
    rootParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::root));
    scaleParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::scale));
    modeParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::mode));
    extensionParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::extension));
    voicingParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::voicing));
    bassModeParam = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(ParamID::bassMode));
    smartBassParam = dynamic_cast<juce::AudioParameterBool*>(apvts.getParameter(ParamID::smartBass));
    secondaryDominantsParam = dynamic_cast<juce::AudioParameterBool*>(apvts.getParameter(ParamID::secondaryDominants));
    humanizeTimingParam = dynamic_cast<juce::AudioParameterFloat*>(apvts.getParameter(ParamID::humanizeTiming));
    humanizeVelocityParam = dynamic_cast<juce::AudioParameterFloat*>(apvts.getParameter(ParamID::humanizeVelocity));
    swingParam = dynamic_cast<juce::AudioParameterFloat*>(apvts.getParameter(ParamID::swing));
}

TwinsAudioProcessor::~TwinsAudioProcessor() = default;

TwinsSettings TwinsAudioProcessor::buildSettingsFromParameters() const
{
    TwinsSettings s;
    s.root = static_cast<RootNote>(rootParam->getIndex());
    s.scale = ScaleEngine::allScales()[static_cast<size_t>(scaleParam->getIndex())].type;
    s.mode = static_cast<PerformanceMode>(modeParam->getIndex());
    s.baseExtension = static_cast<ExtensionLevel>(extensionParam->getIndex());
    s.voicing = static_cast<VoicingStyle>(voicingParam->getIndex());
    s.bassMode = static_cast<BassMode>(bassModeParam->getIndex());
    s.smartBassEnabled = smartBassParam->get();
    s.secondaryDominantsOnBlackKeys = secondaryDominantsParam->get();
    s.humanize.timingJitterMs = humanizeTimingParam->get();
    s.humanize.velocityRandom = humanizeVelocityParam->get();
    s.humanize.swingAmount = swingParam->get();
    s.centerMidi = 60;
    s.bassOctaveMidi = 36;
    return s;
}

void TwinsAudioProcessor::prepareToPlay(double, int) {}
void TwinsAudioProcessor::releaseResources() {}

void TwinsAudioProcessor::pushEvent(const QueuedEvent& event)
{
    const auto scope = midiFifo.write(1);
    if (scope.blockSize1 > 0)
        midiFifoBuffer[static_cast<size_t>(scope.startIndex1)] = event;
    else if (scope.blockSize2 > 0)
        midiFifoBuffer[static_cast<size_t>(scope.startIndex2)] = event;
    // If the fifo is full we silently drop the event rather than blocking
    // the message thread — losing one note during a very fast run is far
    // better than a UI stall.
}

void TwinsAudioProcessor::handleTwinsKeyDown(char physicalKey, bool shift, bool ctrl, bool alt, bool space)
{
    twinsEngine.setSettings(buildSettingsFromParameters());
    const PlayResult result = twinsEngine.keyDown(physicalKey, shift, ctrl, alt, space);
    if (!result.hasSound)
        return;

    if (result.singleNote >= 0)
    {
        activeSingleNoteForKey[physicalKey] = result.singleNote;
        pushEvent({ true, kChordChannel, result.singleNote, result.velocity });
        return;
    }

    activeChordNotesForKey[physicalKey] = result.notesOn;
    for (int note : result.notesOn)
        pushEvent({ true, kChordChannel, note, result.velocity });

    if (result.bassNote >= 0)
    {
        activeBassNoteForKey[physicalKey] = result.bassNote;
        pushEvent({ true, kBassChannel, result.bassNote, result.velocity });
    }
}

void TwinsAudioProcessor::handleTwinsKeyUp(char physicalKey)
{
    if (auto it = activeSingleNoteForKey.find(physicalKey); it != activeSingleNoteForKey.end())
    {
        pushEvent({ false, kChordChannel, it->second, 0 });
        activeSingleNoteForKey.erase(it);
    }

    if (auto it = activeChordNotesForKey.find(physicalKey); it != activeChordNotesForKey.end())
    {
        for (int note : it->second)
            pushEvent({ false, kChordChannel, note, 0 });
        activeChordNotesForKey.erase(it);
    }

    if (auto it = activeBassNoteForKey.find(physicalKey); it != activeBassNoteForKey.end())
    {
        pushEvent({ false, kBassChannel, it->second, 0 });
        activeBassNoteForKey.erase(it);
    }
}

void TwinsAudioProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)
{
    buffer.clear(); // MIDI effect: no audio in, none out

    const int ready = midiFifo.getNumReady();
    if (ready <= 0)
        return;

    const auto scope = midiFifo.read(ready);
    auto appendBlock = [&](int start, int count)
    {
        for (int i = 0; i < count; ++i)
        {
            const auto& event = midiFifoBuffer[static_cast<size_t>(start + i)];
            const auto msg = event.noteOn
                ? juce::MidiMessage::noteOn(event.channel, event.note, static_cast<juce::uint8>(event.velocity))
                : juce::MidiMessage::noteOff(event.channel, event.note);
            midi.addEvent(msg, 0);
        }
    };

    if (scope.blockSize1 > 0) appendBlock(scope.startIndex1, scope.blockSize1);
    if (scope.blockSize2 > 0) appendBlock(scope.startIndex2, scope.blockSize2);
}

juce::AudioProcessorEditor* TwinsAudioProcessor::createEditor()
{
    return new TwinsAudioProcessorEditor(*this);
}

void TwinsAudioProcessor::getStateInformation(juce::MemoryBlock& destData)
{
    const auto state = apvts.copyState();
    std::unique_ptr<juce::XmlElement> xml(state.createXml());
    copyXmlToBinary(*xml, destData);
}

void TwinsAudioProcessor::setStateInformation(const void* data, int sizeInBytes)
{
    std::unique_ptr<juce::XmlElement> xml(getXmlFromBinary(data, sizeInBytes));
    if (xml != nullptr && xml->hasTagName(apvts.state.getType()))
        apvts.replaceState(juce::ValueTree::fromXml(*xml));
}

} // namespace twins

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new twins::TwinsAudioProcessor();
}
