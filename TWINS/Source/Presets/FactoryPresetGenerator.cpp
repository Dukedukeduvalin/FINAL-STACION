// twins_factory_preset_generator — a DEV-ONLY tool, never shipped. It drives
// a real juce::AudioProcessorValueTreeState (the exact same
// createTwinsParameterLayout() the plugin itself uses) to write out the
// factory .twinspreset XML files under Presets/Factory/, so a preset can
// never drift out of sync with the plugin's actual parameter IDs, choice
// lists, or value ranges — hand-writing this XML would risk exactly that.
//
// Run it (from the TWINS/ directory) and it (re)writes every file listed
// below; commit the results.

#include <JuceHeader.h>
#include "../Plugin/ParameterLayout.h"
#include "../Plugin/ParameterIDs.h"
#include <cstdio>
#include <cmath>

using namespace twins;

namespace {

// A do-nothing AudioProcessor: APVTS needs an owning AudioProcessor&, but
// this tool never plays audio or MIDI, so every override is a stub.
class DummyProcessor : public juce::AudioProcessor
{
public:
    DummyProcessor() : AudioProcessor(BusesProperties()) {}
    const juce::String getName() const override { return "generator"; }
    void prepareToPlay(double, int) override {}
    void releaseResources() override {}
    using AudioProcessor::processBlock;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override {}
    double getTailLengthSeconds() const override { return 0.0; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return true; }
    juce::AudioProcessorEditor* createEditor() override { return nullptr; }
    bool hasEditor() const override { return false; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return {}; }
    void changeProgramName(int, const juce::String&) override {}
    void getStateInformation(juce::MemoryBlock&) override {}
    void setStateInformation(const void*, int) override {}
};

struct FactoryPreset
{
    const char* fileName;
    int root, scale, mode, extension, voicing, bassMode;
    bool smartBass, secondaryDominants;
    float humanizeTiming, humanizeVelocity, swing;
};

// Scale indices into ScaleEngine::allScales() (see ScaleEngine.cpp's
// table() for the authoritative order): Major=0, NaturalMinor=1,
// HarmonicMinor=2, Dorian=4, Mixolydian=7, SpanishGypsy(PhrygianDom)=27.
//
// Mode indices (createTwinsParameterLayout()'s "Mode" choice list order):
// SingleNote=0 Piano=1 ChordMode=2 ChordPerformance=3 Performance+=4
// Live=5 Composer=6 Guitar=7 Orchestra=8.
// Extension: Triad=0 7th=1 9th=2 11th=3 13th=4.
// Voicing: Close=0 Open=1 Wide=2 Drop2=3 Drop3=4.
// BassMode: Root=0 Fifth=1 Octave=2 Walking=3 808=4 Manual=5 Automatic=6.
const FactoryPreset kFactoryPresets[] = {
    // name                    root scale mode ext voi bass  smartBass secDom  timing vel  swing
    { "Neo Soul Extended",       0,   4,    4,   2,  3,  6,     true,   true,    8.0f, 0.25f, 0.15f },
    { "Jazz Comping",            0,   0,    6,   4,  4,  3,     true,   true,   10.0f, 0.30f, 0.20f },
    { "Trap Chords",             0,   2,    4,   1,  0,  4,     true,   true,    2.0f, 0.10f, 0.00f },
    { "RnB Silk",                0,   4,    4,   2,  1,  0,     true,   true,    5.0f, 0.15f, 0.10f },
    { "Afrobeats Pulse",         0,   7,    5,   1,  0,  3,     true,   true,    4.0f, 0.15f, 0.25f },
    { "Pop Anthem",              0,   0,    3,   0,  2,  2,     true,   true,    2.0f, 0.05f, 0.00f },
    { "Orchestral Epic",         0,   2,    8,   1,  2,  2,     true,   true,    5.0f, 0.10f, 0.00f },
    { "Film Score Tension",      0,  27,    8,   3,  2,  2,     true,   true,    3.0f, 0.05f, 0.00f },
    { "Solo Piano",              0,   1,    1,   0,  0,  0,     false,  false,   0.0f, 0.00f, 0.00f },
    { "Acoustic Guitar Comping", 0,   0,    7,   1,  1,  0,     true,   true,    6.0f, 0.20f, 0.10f },
};

void setChoiceParam(juce::AudioProcessorValueTreeState& apvts, const juce::String& id, int index)
{
    auto* param = dynamic_cast<juce::AudioParameterChoice*>(apvts.getParameter(id));
    jassert(param != nullptr);
    param->setValueNotifyingHost(param->convertTo0to1(static_cast<float>(index)));
}

void setBoolParam(juce::AudioProcessorValueTreeState& apvts, const juce::String& id, bool value)
{
    auto* param = dynamic_cast<juce::AudioParameterBool*>(apvts.getParameter(id));
    jassert(param != nullptr);
    param->setValueNotifyingHost(value ? 1.0f : 0.0f);
}

void setFloatParam(juce::AudioProcessorValueTreeState& apvts, const juce::String& id, float value)
{
    auto* param = dynamic_cast<juce::AudioParameterFloat*>(apvts.getParameter(id));
    jassert(param != nullptr);
    param->setValueNotifyingHost(param->convertTo0to1(value));
}

} // namespace

int main()
{
    const auto outputDir = juce::File::getCurrentWorkingDirectory().getChildFile("Presets/Factory");
    outputDir.createDirectory();

    int written = 0;
    for (const auto& preset : kFactoryPresets)
    {
        DummyProcessor processor;
        juce::AudioProcessorValueTreeState apvts(processor, nullptr, "TWINS", createTwinsParameterLayout());

        setChoiceParam(apvts, ParamID::root, preset.root);
        setChoiceParam(apvts, ParamID::scale, preset.scale);
        setChoiceParam(apvts, ParamID::mode, preset.mode);
        setChoiceParam(apvts, ParamID::extension, preset.extension);
        setChoiceParam(apvts, ParamID::voicing, preset.voicing);
        setChoiceParam(apvts, ParamID::bassMode, preset.bassMode);
        setBoolParam(apvts, ParamID::smartBass, preset.smartBass);
        setBoolParam(apvts, ParamID::secondaryDominants, preset.secondaryDominants);
        setFloatParam(apvts, ParamID::humanizeTiming, preset.humanizeTiming);
        setFloatParam(apvts, ParamID::humanizeVelocity, preset.humanizeVelocity);
        setFloatParam(apvts, ParamID::swing, preset.swing);

        const auto state = apvts.copyState();
        std::unique_ptr<juce::XmlElement> xml(state.createXml());
        const auto file = outputDir.getChildFile(juce::String(preset.fileName) + ".twinspreset");

        if (!xml->writeTo(file))
        {
            std::fprintf(stderr, "FAILED to write %s\n", file.getFullPathName().toRawUTF8());
            continue;
        }

        // Round-trip verify: reload the file we just wrote into a *fresh*
        // APVTS and confirm every value survived exactly. This is what
        // actually proves the generator (and the file format) is correct,
        // not just that writeTo() didn't return false.
        DummyProcessor reloadProcessor;
        juce::AudioProcessorValueTreeState reloadApvts(reloadProcessor, nullptr, "TWINS", createTwinsParameterLayout());
        std::unique_ptr<juce::XmlElement> reloadedXml(juce::XmlDocument::parse(file));
        bool roundTripOk = reloadedXml != nullptr;

        if (roundTripOk)
        {
            reloadApvts.replaceState(juce::ValueTree::fromXml(*reloadedXml));

            auto checkChoice = [&](const juce::String& id, int expected)
            { return dynamic_cast<juce::AudioParameterChoice*>(reloadApvts.getParameter(id))->getIndex() == expected; };
            auto checkBool = [&](const juce::String& id, bool expected)
            { return dynamic_cast<juce::AudioParameterBool*>(reloadApvts.getParameter(id))->get() == expected; };
            auto checkFloat = [&](const juce::String& id, float expected)
            { return std::abs(dynamic_cast<juce::AudioParameterFloat*>(reloadApvts.getParameter(id))->get() - expected) < 0.001f; };

            roundTripOk = checkChoice(ParamID::root, preset.root)
                       && checkChoice(ParamID::scale, preset.scale)
                       && checkChoice(ParamID::mode, preset.mode)
                       && checkChoice(ParamID::extension, preset.extension)
                       && checkChoice(ParamID::voicing, preset.voicing)
                       && checkChoice(ParamID::bassMode, preset.bassMode)
                       && checkBool(ParamID::smartBass, preset.smartBass)
                       && checkBool(ParamID::secondaryDominants, preset.secondaryDominants)
                       && checkFloat(ParamID::humanizeTiming, preset.humanizeTiming)
                       && checkFloat(ParamID::humanizeVelocity, preset.humanizeVelocity)
                       && checkFloat(ParamID::swing, preset.swing);
        }

        if (roundTripOk)
        {
            std::printf("wrote + verified %s\n", file.getFullPathName().toRawUTF8());
            ++written;
        }
        else
        {
            std::fprintf(stderr, "FAILED round-trip verification for %s\n", file.getFullPathName().toRawUTF8());
        }
    }

    std::printf("%d/%d factory presets written to %s\n", written,
                static_cast<int>(std::size(kFactoryPresets)), outputDir.getFullPathName().toRawUTF8());
    return written == static_cast<int>(std::size(kFactoryPresets)) ? 0 : 1;
}
