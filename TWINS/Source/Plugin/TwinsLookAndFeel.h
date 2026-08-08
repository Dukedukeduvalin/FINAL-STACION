#pragma once

#include <JuceHeader.h>

namespace twins {

// Visual identity: ivory + black + gold, minimalist, "$300 instrument" feel.
// No copied vendor UI — a few shared constants + LookAndFeel overrides give
// TWINS its own consistent skin across every control.
struct TwinsColours
{
    static const juce::Colour ivory;
    static const juce::Colour ivoryShadow;
    static const juce::Colour inkBlack;
    static const juce::Colour gold;
    static const juce::Colour goldDim;
    static const juce::Colour panelBackground;
};

class TwinsLookAndFeel : public juce::LookAndFeel_V4
{
public:
    TwinsLookAndFeel();

    void drawRotarySlider(juce::Graphics&, int x, int y, int width, int height,
                           float sliderPosPercent, float rotaryStartAngle,
                           float rotaryEndAngle, juce::Slider&) override;

    void drawComboBox(juce::Graphics&, int width, int height, bool isButtonDown,
                       int buttonX, int buttonY, int buttonW, int buttonH,
                       juce::ComboBox&) override;

    void drawButtonBackground(juce::Graphics&, juce::Button&, const juce::Colour& backgroundColour,
                               bool shouldDrawButtonAsHighlighted, bool shouldDrawButtonAsDown) override;

    juce::Font getLabelFont(juce::Label&) override;
    juce::Font getComboBoxFont(juce::ComboBox&) override;
};

} // namespace twins
