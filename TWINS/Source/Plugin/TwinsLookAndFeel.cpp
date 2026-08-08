#include "TwinsLookAndFeel.h"

namespace twins {

const juce::Colour TwinsColours::ivory           { 0xfff5f0e6 };
const juce::Colour TwinsColours::ivoryShadow     { 0xffd8d0bd };
const juce::Colour TwinsColours::inkBlack        { 0xff14120f };
const juce::Colour TwinsColours::gold            { 0xffc9a24b };
const juce::Colour TwinsColours::goldDim         { 0xff8a7239 };
const juce::Colour TwinsColours::panelBackground { 0xffe9e2d0 };

TwinsLookAndFeel::TwinsLookAndFeel()
{
    setColour(juce::ResizableWindow::backgroundColourId, TwinsColours::panelBackground);
    setColour(juce::ComboBox::backgroundColourId, TwinsColours::ivory);
    setColour(juce::ComboBox::outlineColourId, TwinsColours::inkBlack);
    setColour(juce::ComboBox::textColourId, TwinsColours::inkBlack);
    setColour(juce::Label::textColourId, TwinsColours::inkBlack);
    setColour(juce::Slider::thumbColourId, TwinsColours::gold);
    setColour(juce::Slider::trackColourId, TwinsColours::goldDim);
    setColour(juce::Slider::rotarySliderFillColourId, TwinsColours::gold);
    setColour(juce::Slider::rotarySliderOutlineColourId, TwinsColours::inkBlack);
    setColour(juce::TextButton::buttonColourId, TwinsColours::ivory);
    setColour(juce::TextButton::textColourOffId, TwinsColours::inkBlack);
}

void TwinsLookAndFeel::drawRotarySlider(juce::Graphics& g, int x, int y, int width, int height,
                                         float sliderPosPercent, float rotaryStartAngle,
                                         float rotaryEndAngle, juce::Slider&)
{
    const auto bounds = juce::Rectangle<float>(static_cast<float>(x), static_cast<float>(y),
                                                static_cast<float>(width), static_cast<float>(height))
                             .reduced(4.0f);
    const float radius = juce::jmin(bounds.getWidth(), bounds.getHeight()) * 0.5f;
    const auto centre = bounds.getCentre();
    const float angle = rotaryStartAngle + sliderPosPercent * (rotaryEndAngle - rotaryStartAngle);

    // Soft drop shadow, then the ivory knob body.
    g.setColour(TwinsColours::ivoryShadow.withAlpha(0.6f));
    g.fillEllipse(bounds.translated(0.0f, 1.5f));

    g.setColour(TwinsColours::ivory);
    g.fillEllipse(bounds);
    g.setColour(TwinsColours::inkBlack);
    g.drawEllipse(bounds, 1.4f);

    // Gold indicator line.
    juce::Path pointer;
    const float pointerLength = radius * 0.72f;
    pointer.addRectangle(-1.6f, -pointerLength, 3.2f, pointerLength);
    pointer.applyTransform(juce::AffineTransform::rotation(angle).translated(centre));
    g.setColour(TwinsColours::gold);
    g.fillPath(pointer);

    g.setColour(TwinsColours::goldDim);
    juce::Path arc;
    arc.addCentredArc(centre.x, centre.y, radius - 2.0f, radius - 2.0f, 0.0f,
                       rotaryStartAngle, angle, true);
    g.strokePath(arc, juce::PathStrokeType(2.2f));
}

void TwinsLookAndFeel::drawComboBox(juce::Graphics& g, int width, int height, bool,
                                     int buttonX, int buttonY, int buttonW, int buttonH,
                                     juce::ComboBox&)
{
    juce::Rectangle<float> bounds(0, 0, static_cast<float>(width), static_cast<float>(height));
    g.setColour(TwinsColours::ivory);
    g.fillRoundedRectangle(bounds.reduced(1.0f), 4.0f);
    g.setColour(TwinsColours::inkBlack);
    g.drawRoundedRectangle(bounds.reduced(1.0f), 4.0f, 1.2f);

    juce::Path arrow;
    const float cx = static_cast<float>(buttonX) + static_cast<float>(buttonW) * 0.5f;
    const float cy = static_cast<float>(buttonY) + static_cast<float>(buttonH) * 0.5f;
    arrow.addTriangle(cx - 4.0f, cy - 2.0f, cx + 4.0f, cy - 2.0f, cx, cy + 3.0f);
    g.setColour(TwinsColours::gold);
    g.fillPath(arrow);
}

void TwinsLookAndFeel::drawButtonBackground(juce::Graphics& g, juce::Button& button,
                                             const juce::Colour&, bool isOver, bool isDown)
{
    auto bounds = button.getLocalBounds().toFloat().reduced(1.0f);
    const auto fill = isDown ? TwinsColours::goldDim
                     : isOver ? TwinsColours::gold.withAlpha(0.85f)
                              : TwinsColours::ivory;
    g.setColour(fill);
    g.fillRoundedRectangle(bounds, 5.0f);
    g.setColour(TwinsColours::inkBlack);
    g.drawRoundedRectangle(bounds, 5.0f, 1.2f);
}

juce::Font TwinsLookAndFeel::getLabelFont(juce::Label&)
{
    return juce::Font(juce::FontOptions(14.0f));
}

juce::Font TwinsLookAndFeel::getComboBoxFont(juce::ComboBox&)
{
    return juce::Font(juce::FontOptions(14.0f));
}

} // namespace twins
