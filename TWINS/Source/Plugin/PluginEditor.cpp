#include "PluginEditor.h"
#include "ParameterIDs.h"
#include <algorithm>

namespace twins {

namespace {

void styleSectionLabel(juce::Label& label, const juce::String& text)
{
    label.setText(text, juce::dontSendNotification);
    label.setJustificationType(juce::Justification::centredLeft);
    label.setColour(juce::Label::textColourId, TwinsColours::goldDim);
    label.setFont(juce::Font(juce::FontOptions(12.0f)).boldened());
}

} // namespace

TwinsAudioProcessorEditor::TwinsAudioProcessorEditor(TwinsAudioProcessor& p)
    : AudioProcessorEditor(&p), processor(p), keyboard(p)
{
    setLookAndFeel(&lookAndFeel);

    logoLabel.setText("TWINS", juce::dontSendNotification);
    logoLabel.setFont(juce::Font(juce::FontOptions(40.0f, juce::Font::bold)));
    logoLabel.setJustificationType(juce::Justification::centred);
    logoLabel.setColour(juce::Label::textColourId, TwinsColours::inkBlack);
    addAndMakeVisible(logoLabel);

    sloganLabel.setText(juce::String::fromUTF8("Play Ideas. Not Notes.   \xe2\x99\xa0 \xe2\x99\xa5 \xe2\x99\xa6 \xe2\x99\xa3"),
                         juce::dontSendNotification);
    sloganLabel.setJustificationType(juce::Justification::centred);
    sloganLabel.setColour(juce::Label::textColourId, TwinsColours::gold);
    sloganLabel.setFont(juce::Font(juce::FontOptions(14.0f)).italicised());
    addAndMakeVisible(sloganLabel);

    auto setupBox = [this](juce::ComboBox& box, juce::Label& label, const juce::String& labelText)
    {
        styleSectionLabel(label, labelText);
        addAndMakeVisible(label);
        addAndMakeVisible(box);
    };

    setupBox(rootBox, rootLabel, "ROOT");
    setupBox(scaleBox, scaleLabel, "SCALE");
    setupBox(modeBox, modeLabel, "MODE");
    setupBox(extensionBox, extensionLabel, "EXTENSION");
    setupBox(voicingBox, voicingLabel, "VOICING");
    setupBox(bassBox, bassLabel, "BASS");

    // ComboBoxAttachment populates from the parameter's own choice list, so
    // the boxes never need their items set manually here.
    rootAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::root, rootBox);
    scaleAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::scale, scaleBox);
    modeAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::mode, modeBox);
    extensionAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::extension, extensionBox);
    voicingAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::voicing, voicingBox);
    bassAttachment = std::make_unique<ComboAttachment>(processor.apvts, ParamID::bassMode, bassBox);

    addAndMakeVisible(smartBassToggle);
    addAndMakeVisible(secondaryDominantsToggle);
    smartBassAttachment = std::make_unique<ButtonAttachment>(processor.apvts, ParamID::smartBass, smartBassToggle);
    secondaryDominantsAttachment = std::make_unique<ButtonAttachment>(processor.apvts, ParamID::secondaryDominants, secondaryDominantsToggle);

    styleSectionLabel(humanizeLabel, "HUMANIZE");
    addAndMakeVisible(humanizeLabel);

    auto setupSlider = [this](juce::Slider& slider, juce::Label& label, const juce::String& text)
    {
        slider.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
        slider.setTextBoxStyle(juce::Slider::NoTextBox, false, 0, 0);
        addAndMakeVisible(slider);
        label.setText(text, juce::dontSendNotification);
        label.setJustificationType(juce::Justification::centred);
        label.setFont(juce::Font(juce::FontOptions(11.0f)));
        addAndMakeVisible(label);
    };

    setupSlider(timingSlider, timingLabel, "TIMING");
    setupSlider(velocitySlider, velocityLabel, "VELOCITY");
    setupSlider(swingSlider, swingLabel, "SWING");

    timingAttachment = std::make_unique<SliderAttachment>(processor.apvts, ParamID::humanizeTiming, timingSlider);
    velocityAttachment = std::make_unique<SliderAttachment>(processor.apvts, ParamID::humanizeVelocity, velocitySlider);
    swingAttachment = std::make_unique<SliderAttachment>(processor.apvts, ParamID::swing, swingSlider);

    addAndMakeVisible(keyboard);

    addAndMakeVisible(presetBox);
    presetBox.onChange = [this] { loadSelectedPreset(); };
    refreshPresetList();

    presetNameEntry.setTextToShowWhenEmpty("New preset name...", TwinsColours::goldDim.withAlpha(0.6f));
    addAndMakeVisible(presetNameEntry);

    savePresetButton.onClick = [this] { saveCurrentAsPreset(); };
    addAndMakeVisible(savePresetButton);

    deletePresetButton.onClick = [this] { deleteSelectedPreset(); };
    addAndMakeVisible(deletePresetButton);

    licenseStatusLabel.setJustificationType(juce::Justification::centredLeft);
    licenseStatusLabel.setFont(juce::Font(juce::FontOptions(11.0f)));
    licenseStatusLabel.setColour(juce::Label::textColourId, TwinsColours::goldDim);
    addAndMakeVisible(licenseStatusLabel);
    refreshLicenseStatusLabel();

    keyFileEntry.setMultiLine(true);
    keyFileEntry.setReturnKeyStartsNewLine(true);
    keyFileEntry.setTextToShowWhenEmpty("Paste your TWINS key-file here...",
                                         TwinsColours::goldDim.withAlpha(0.6f));
    addAndMakeVisible(keyFileEntry);

    activateButton.onClick = [this] { attemptActivation(); };
    addAndMakeVisible(activateButton);

    versionLabel.setText("v" + juce::String(kTwinsVersion), juce::dontSendNotification);
    versionLabel.setJustificationType(juce::Justification::centredRight);
    versionLabel.setColour(juce::Label::textColourId, TwinsColours::goldDim);
    versionLabel.setFont(juce::Font(juce::FontOptions(11.0f)));
    addAndMakeVisible(versionLabel);

    checkForUpdatesButton.onClick = [this]
    {
        checkForUpdatesButton.setEnabled(false);
        processor.updateManager().checkForUpdatesAsync([this](UpdateCheckResult result)
        {
            checkForUpdatesButton.setEnabled(true);

            if (!result.checkSucceeded)
            {
                juce::AlertWindow::showMessageBoxAsync(juce::MessageBoxIconType::WarningIcon,
                    "TWINS Update Check", "Couldn't check for updates: " + result.errorMessage);
                return;
            }

            const juce::String message = result.updateAvailable
                ? "A new version (" + result.latestVersion + ") is available.\n\n" + result.changelog
                      + "\n\nDownload: " + result.downloadUrl
                : "You're up to date (v" + juce::String(kTwinsVersion) + ").";

            juce::AlertWindow::showMessageBoxAsync(juce::MessageBoxIconType::InfoIcon,
                "TWINS Update Check", message);
        });
    };
    addAndMakeVisible(checkForUpdatesButton);

    setSize(760, 600);
    setResizable(true, true);
    setResizeLimits(620, 500, 1400, 1000);
}

TwinsAudioProcessorEditor::~TwinsAudioProcessorEditor()
{
    setLookAndFeel(nullptr);
}

void TwinsAudioProcessorEditor::paint(juce::Graphics& g)
{
    g.fillAll(TwinsColours::panelBackground);

    auto header = getLocalBounds().removeFromTop(90).toFloat();
    g.setColour(TwinsColours::ivory);
    g.fillRect(header);
    g.setColour(TwinsColours::gold);
    g.fillRect(header.removeFromBottom(2.0f));
}

void TwinsAudioProcessorEditor::resized()
{
    auto area = getLocalBounds();

    auto header = area.removeFromTop(90);
    auto headerTopRight = header.removeFromTop(20);
    checkForUpdatesButton.setBounds(headerTopRight.removeFromRight(130).reduced(2));
    versionLabel.setBounds(headerTopRight.removeFromRight(50));
    logoLabel.setBounds(header.removeFromTop(36));
    sloganLabel.setBounds(header);

    area.reduce(16, 12);

    auto controlsRow = area.removeFromTop(64);
    const int boxWidth = controlsRow.getWidth() / 6;
    auto placeBox = [&](juce::ComboBox& box, juce::Label& label)
    {
        auto slot = controlsRow.removeFromLeft(boxWidth).reduced(4);
        label.setBounds(slot.removeFromTop(16));
        box.setBounds(slot.removeFromTop(28));
    };
    placeBox(rootBox, rootLabel);
    placeBox(scaleBox, scaleLabel);
    placeBox(modeBox, modeLabel);
    placeBox(extensionBox, extensionLabel);
    placeBox(voicingBox, voicingLabel);
    placeBox(bassBox, bassLabel);

    area.removeFromTop(8);
    auto presetRow = area.removeFromTop(28);
    presetBox.setBounds(presetRow.removeFromLeft(presetRow.getWidth() * 2 / 5).reduced(2, 0));
    presetRow.removeFromLeft(4);
    deletePresetButton.setBounds(presetRow.removeFromRight(70).reduced(2, 0));
    savePresetButton.setBounds(presetRow.removeFromRight(70).reduced(2, 0));
    presetNameEntry.setBounds(presetRow.reduced(2, 0));

    area.removeFromTop(8);
    auto toggleRow = area.removeFromTop(28);
    smartBassToggle.setBounds(toggleRow.removeFromLeft(toggleRow.getWidth() / 2).reduced(4, 0));
    secondaryDominantsToggle.setBounds(toggleRow.reduced(4, 0));

    area.removeFromTop(8);
    auto humanizeRow = area.removeFromTop(90);
    humanizeLabel.setBounds(humanizeRow.removeFromTop(16));
    const int knobWidth = humanizeRow.getWidth() / 3;
    auto placeKnob = [&](juce::Slider& slider, juce::Label& label)
    {
        auto slot = humanizeRow.removeFromLeft(knobWidth);
        slider.setBounds(slot.removeFromTop(56).reduced(10));
        label.setBounds(slot);
    };
    placeKnob(timingSlider, timingLabel);
    placeKnob(velocitySlider, velocityLabel);
    placeKnob(swingSlider, swingLabel);

    area.removeFromTop(8);
    auto licenseRow = area.removeFromBottom(64);
    licenseStatusLabel.setBounds(licenseRow.removeFromTop(18));
    activateButton.setBounds(licenseRow.removeFromRight(90).reduced(0, 2));
    keyFileEntry.setBounds(licenseRow.reduced(0, 2));

    area.removeFromBottom(6);
    keyboard.setBounds(area);
}

void TwinsAudioProcessorEditor::refreshLicenseStatusLabel()
{
    auto& status = processor.licenseStatus();
    juce::String text;

    if (status.isUnlocked())
    {
        text = "Licensed to " + status.getUserEmail();
    }
    else if (status.isTrialActive())
    {
        text = "Trial - " + juce::String(status.trialDaysRemaining())
             + " day(s) remaining. This machine's ID: " + status.getLocalMachineIDs().joinIntoString(", ");
    }
    else
    {
        text = "Trial expired (Root/Scale locked to C Natural Minor). This machine's ID: "
             + status.getLocalMachineIDs().joinIntoString(", ")
             + " - send it to your vendor for a key-file, then paste it below.";
    }

    licenseStatusLabel.setText(text, juce::dontSendNotification);
}

void TwinsAudioProcessorEditor::attemptActivation()
{
    const auto result = processor.licenseStatus().applyKeyFile(keyFileEntry.getText());
    if (result.wasOk())
        keyFileEntry.clear();

    refreshLicenseStatusLabel();

    juce::AlertWindow::showMessageBoxAsync(
        result.wasOk() ? juce::MessageBoxIconType::InfoIcon : juce::MessageBoxIconType::WarningIcon,
        "TWINS License",
        result.wasOk() ? "Thanks - TWINS is now licensed on this machine." : result.getErrorMessage());
}

void TwinsAudioProcessorEditor::refreshPresetList()
{
    presetList = processor.presets().allPresets();
    std::sort(presetList.begin(), presetList.end(), [](const PresetInfo& a, const PresetInfo& b)
    {
        if (a.isFactory != b.isFactory)
            return a.isFactory; // factory presets first
        return a.name.compareIgnoreCase(b.name) < 0;
    });

    const auto previouslySelected = presetBox.getSelectedId() > 0
        ? presetBox.getText() : juce::String();

    presetBox.clear(juce::dontSendNotification);
    int idToSelect = 0;
    for (size_t i = 0; i < presetList.size(); ++i)
    {
        const auto& info = presetList[i];
        const juce::String label = info.name + (info.isFactory ? "  [factory]" : "")
                                  + (info.favorite ? "  *" : "");
        const int itemId = static_cast<int>(i) + 1;
        presetBox.addItem(label, itemId);
        if (info.name == previouslySelected)
            idToSelect = itemId;
    }

    if (idToSelect > 0)
        presetBox.setSelectedId(idToSelect, juce::dontSendNotification);
}

void TwinsAudioProcessorEditor::loadSelectedPreset()
{
    const int selected = presetBox.getSelectedId();
    if (selected <= 0 || static_cast<size_t>(selected) > presetList.size())
        return;

    const auto& info = presetList[static_cast<size_t>(selected - 1)];
    juce::ValueTree tree;
    if (processor.presets().loadPreset(info.name, tree))
        processor.apvts.replaceState(tree);
}

void TwinsAudioProcessorEditor::saveCurrentAsPreset()
{
    const auto name = presetNameEntry.getText().trim();
    if (name.isEmpty())
    {
        juce::AlertWindow::showMessageBoxAsync(juce::MessageBoxIconType::WarningIcon,
            "TWINS Presets", "Type a name for the preset first.");
        return;
    }

    if (processor.presets().savePreset(name, processor.apvts.copyState()))
    {
        presetNameEntry.clear();
        refreshPresetList();
    }
    else
    {
        juce::AlertWindow::showMessageBoxAsync(juce::MessageBoxIconType::WarningIcon,
            "TWINS Presets", "Couldn't save that preset.");
    }
}

void TwinsAudioProcessorEditor::deleteSelectedPreset()
{
    const int selected = presetBox.getSelectedId();
    if (selected <= 0 || static_cast<size_t>(selected) > presetList.size())
        return;

    const auto& info = presetList[static_cast<size_t>(selected - 1)];
    if (info.isFactory)
    {
        juce::AlertWindow::showMessageBoxAsync(juce::MessageBoxIconType::WarningIcon,
            "TWINS Presets", "Factory presets can't be deleted.");
        return;
    }

    if (processor.presets().deletePreset(info.name))
        refreshPresetList();
}

} // namespace twins
