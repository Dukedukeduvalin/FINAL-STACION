#pragma once

#include <JuceHeader.h>
#include <array>
#include <unordered_map>
#include "../Core/TwinsEngine.h"

namespace twins {

// TWINS ships as a MIDI Effect: it never renders audio. It reads the
// physical QWERTY keyboard (via KeyboardComponent, independent of any DAW's
// own "typing keyboard to piano" feature) and writes intelligent MIDI that
// the host routes into any instrument (Kontakt, Omnisphere, Serum, FL Keys,
// ...), exactly like Scaler/Captain Chords.
class TwinsAudioProcessor : public juce::AudioProcessor
{
public:
    TwinsAudioProcessor();
    ~TwinsAudioProcessor() override;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return "TWINS"; }

    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return true; }
    bool isMidiEffect() const override { return true; }
    double getTailLengthSeconds() const override { return 0.0; }

    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return {}; }
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock& destData) override;
    void setStateInformation(const void* data, int sizeInBytes) override;

    // Called from the message thread by KeyboardComponent on a key
    // transition. Runs the engine and enqueues MIDI for the audio thread.
    void handleTwinsKeyDown(char physicalKey, bool shift, bool ctrl, bool alt, bool space);
    void handleTwinsKeyUp(char physicalKey);

    juce::AudioProcessorValueTreeState apvts;
    TwinsEngine& engine() { return twinsEngine; }

    static constexpr int kChordChannel = 1;
    static constexpr int kBassChannel = 2;

private:
    static juce::AudioProcessorValueTreeState::ParameterLayout createParameterLayout();
    TwinsSettings buildSettingsFromParameters() const;

    struct QueuedEvent
    {
        bool noteOn = false;
        int channel = 1;
        int note = 0;
        int velocity = 100;
    };

    TwinsEngine twinsEngine;

    // Lock-free UI-thread -> audio-thread bridge. The message thread (key
    // polling) is the producer, processBlock is the sole consumer.
    static constexpr int kFifoSize = 512;
    juce::AbstractFifo midiFifo { kFifoSize };
    std::array<QueuedEvent, kFifoSize> midiFifoBuffer;

    void pushEvent(const QueuedEvent& event);

    // Which MIDI notes are currently sounding for each physical key, so
    // key-up releases exactly what key-down started (voicings change
    // between presses, so this can't be recomputed at release time).
    std::unordered_map<char, std::vector<int>> activeChordNotesForKey;
    std::unordered_map<char, int> activeBassNoteForKey;
    std::unordered_map<char, int> activeSingleNoteForKey;

    juce::AudioParameterChoice* rootParam = nullptr;
    juce::AudioParameterChoice* scaleParam = nullptr;
    juce::AudioParameterChoice* modeParam = nullptr;
    juce::AudioParameterChoice* extensionParam = nullptr;
    juce::AudioParameterChoice* voicingParam = nullptr;
    juce::AudioParameterChoice* bassModeParam = nullptr;
    juce::AudioParameterBool* smartBassParam = nullptr;
    juce::AudioParameterBool* secondaryDominantsParam = nullptr;
    juce::AudioParameterFloat* humanizeTimingParam = nullptr;
    juce::AudioParameterFloat* humanizeVelocityParam = nullptr;
    juce::AudioParameterFloat* swingParam = nullptr;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TwinsAudioProcessor)
};

} // namespace twins
