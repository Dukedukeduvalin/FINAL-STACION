#pragma once

#include <JuceHeader.h>
#include "PluginProcessor.h"
#include "TwinsLookAndFeel.h"
#include "KeyboardComponent.h"
#include "../Presets/PresetManager.h"

namespace twins {

class TwinsAudioProcessorEditor : public juce::AudioProcessorEditor
{
public:
    explicit TwinsAudioProcessorEditor(TwinsAudioProcessor&);
    ~TwinsAudioProcessorEditor() override;

    void paint(juce::Graphics&) override;
    void resized() override;

private:
    using ComboAttachment = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using SliderAttachment = juce::AudioProcessorValueTreeState::SliderAttachment;
    using ButtonAttachment = juce::AudioProcessorValueTreeState::ButtonAttachment;

    TwinsAudioProcessor& processor;
    TwinsLookAndFeel lookAndFeel;

    juce::Label logoLabel, sloganLabel;

    juce::Label rootLabel, scaleLabel, modeLabel, extensionLabel, voicingLabel, bassLabel;
    juce::ComboBox rootBox, scaleBox, modeBox, extensionBox, voicingBox, bassBox;

    juce::ToggleButton smartBassToggle { "Smart Bass" };
    juce::ToggleButton secondaryDominantsToggle { "Secondary Dominants" };

    juce::Label humanizeLabel;
    juce::Slider timingSlider, velocitySlider, swingSlider;
    juce::Label timingLabel, velocityLabel, swingLabel;

    KeyboardComponent keyboard;

    std::unique_ptr<ComboAttachment> rootAttachment, scaleAttachment, modeAttachment,
                                      extensionAttachment, voicingAttachment, bassAttachment;
    std::unique_ptr<ButtonAttachment> smartBassAttachment, secondaryDominantsAttachment;
    std::unique_ptr<SliderAttachment> timingAttachment, velocityAttachment, swingAttachment;

    // License Manager panel: status text, this machine's ID (the customer
    // sends this to the vendor to receive a key-file), a box to paste the
    // key-file text into, and an Activate button.
    juce::Label licenseStatusLabel;
    juce::TextEditor keyFileEntry;
    juce::TextButton activateButton { "Activate" };
    void refreshLicenseStatusLabel();
    void attemptActivation();

    // Update Manager: manual check only (see UpdateManager.h for why it's
    // never automatic/silent).
    juce::TextButton checkForUpdatesButton { "Check for Updates" };
    juce::Label versionLabel;

    // Preset browser: factory presets first, then user presets, backed
    // directly by PresetManager. Selecting a preset calls
    // apvts.replaceState(), which drives every ComboAttachment/
    // SliderAttachment/ButtonAttachment automatically — no manual UI sync
    // needed beyond this box itself.
    juce::ComboBox presetBox;
    juce::TextEditor presetNameEntry;
    juce::TextButton savePresetButton { "Save" };
    juce::TextButton deletePresetButton { "Delete" };
    std::vector<PresetInfo> presetList;
    void refreshPresetList();
    void loadSelectedPreset();
    void saveCurrentAsPreset();
    void deleteSelectedPreset();

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TwinsAudioProcessorEditor)
};

} // namespace twins
