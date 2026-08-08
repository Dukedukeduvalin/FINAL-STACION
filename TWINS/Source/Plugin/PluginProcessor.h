#pragma once

#include <JuceHeader.h>
#include <array>
#include <unordered_map>
#include "../Core/TwinsEngine.h"
#include "../License/TwinsUnlockStatus.h"
#include "../Update/UpdateManager.h"
#include "../Presets/PresetManager.h"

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
    using AudioProcessor::processBlock;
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
    TwinsUnlockStatus& licenseStatus() { return unlockStatus; }
    UpdateManager& updateManager() { return updates; }
    PresetManager& presets() { return presetManager; }

    static constexpr int kChordChannel = 1;
    static constexpr int kBassChannel = 2;

private:
    TwinsSettings buildSettingsFromParameters() const;

    // Applies the trial/license gate in place: once the trial has expired
    // without a valid key, playing still works (no audio dropouts, no
    // random-mute watermarking of the user's ideas) but Root/Scale are
    // pinned to C Natural Minor until a key is entered. See
    // docs/ARCHITECTURE.md "License Manager" for why this restriction (not
    // a harsher one) was chosen.
    void applyLicenseGate(TwinsSettings& settings) const;

    // Best-effort location for factory content installed alongside the
    // plugin binary. Not yet verified against a real installer on Windows/
    // macOS (none exists yet) — see docs/ARCHITECTURE.md "Factory presets".
    // If nothing is found there, PresetManager simply shows zero factory
    // presets rather than failing.
    static juce::File resolveFactoryPresetDirectory();

    TwinsUnlockStatus unlockStatus;
    PresetManager presetManager { PresetManager::defaultPresetDirectory(), resolveFactoryPresetDirectory() };
    // No real manifest host exists for this project yet — this URL is a
    // placeholder. Point it at a real static JSON file (S3, GitHub Pages,
    // whatever) shaped like {"latestVersion":"0.2.0","changelog":"...",
    // "downloadUrl":"https://..."} before shipping, or update checks will
    // just fail closed (never blocks playing — see UpdateManager.h).
    UpdateManager updates { juce::URL("https://example.com/twins/update-manifest.json") };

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
