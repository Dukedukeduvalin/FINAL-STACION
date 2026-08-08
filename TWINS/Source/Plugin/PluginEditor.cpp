#include "PluginEditor.h"
#include "ParameterIDs.h"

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

    setSize(760, 480);
    setResizable(true, true);
    setResizeLimits(620, 400, 1400, 900);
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
    logoLabel.setBounds(header.removeFromTop(56));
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
    keyboard.setBounds(area);
}

} // namespace twins
