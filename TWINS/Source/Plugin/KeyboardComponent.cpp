#include "KeyboardComponent.h"
#include "PluginProcessor.h"
#include "TwinsLookAndFeel.h"
#include "../KeyboardEngine/KeyboardEngine.h"

namespace twins {

KeyboardComponent::KeyboardComponent(TwinsAudioProcessor& processorToControl)
    : processor(processorToControl)
{
    setWantsKeyboardFocus(true);
    for (char c : trackedKeys())
        keyWasDown[c] = false;
    startTimerHz(120); // fast poll: keeps performance latency imperceptible
}

KeyboardComponent::~KeyboardComponent() { stopTimer(); }

const std::vector<char>& KeyboardComponent::trackedKeys()
{
    static const std::vector<char> keys = [] {
        std::vector<char> k;
        for (char c : KeyboardEngine::lowerRowLayout()) k.push_back(c);
        for (char c : KeyboardEngine::upperRowLayout()) k.push_back(c);
        return k;
    }();
    return keys;
}

void KeyboardComponent::timerCallback()
{
    if (!hasKeyboardFocus(true))
    {
        // Losing focus must not leave stuck notes.
        for (auto& [key, wasDown] : keyWasDown)
        {
            if (wasDown)
            {
                processor.handleTwinsKeyUp(key);
                wasDown = false;
            }
        }
        return;
    }

    const auto mods = juce::ModifierKeys::getCurrentModifiers();
    const bool shift = mods.isShiftDown();
    const bool ctrl = mods.isCtrlDown();
    const bool alt = mods.isAltDown();
    const bool space = juce::KeyPress::isKeyCurrentlyDown(juce::KeyPress::spaceKey);

    bool anyChange = false;
    for (char key : trackedKeys())
    {
        const bool isDown = juce::KeyPress::isKeyCurrentlyDown(static_cast<int>(key));
        bool& wasDown = keyWasDown[key];

        if (isDown && !wasDown)
        {
            processor.handleTwinsKeyDown(key, shift, ctrl, alt, space);
            anyChange = true;
        }
        else if (!isDown && wasDown)
        {
            processor.handleTwinsKeyUp(key);
            anyChange = true;
        }
        wasDown = isDown;
    }

    if (anyChange)
        repaint();
}

void KeyboardComponent::paint(juce::Graphics& g)
{
    g.fillAll(TwinsColours::panelBackground);

    auto drawRow = [&](const std::string& layout, juce::Rectangle<int> rowBounds)
    {
        const int keyWidth = rowBounds.getWidth() / static_cast<int>(layout.size());
        for (size_t i = 0; i < layout.size(); ++i)
        {
            const char key = layout[i];
            const KeySlot slot = KeyboardEngine::resolveKey(key);
            auto keyBounds = rowBounds.withX(rowBounds.getX() + static_cast<int>(i) * keyWidth)
                                      .withWidth(keyWidth - 2);

            const bool active = keyWasDown.count(key) != 0 && keyWasDown.at(key);
            juce::Colour fill = slot.isDiatonic ? TwinsColours::ivory : TwinsColours::inkBlack;
            if (active)
                fill = TwinsColours::gold;

            g.setColour(fill);
            g.fillRoundedRectangle(keyBounds.toFloat(), 4.0f);
            g.setColour(TwinsColours::inkBlack);
            g.drawRoundedRectangle(keyBounds.toFloat(), 4.0f, 1.0f);

            g.setColour(slot.isDiatonic ? TwinsColours::inkBlack : TwinsColours::ivory);
            g.setFont(juce::Font(juce::FontOptions(13.0f)));
            g.drawText(juce::String::charToString(key), keyBounds, juce::Justification::centred);
        }
    };

    auto area = getLocalBounds().reduced(8);
    const int rowHeight = area.getHeight() / 2 - 4;
    drawRow(KeyboardEngine::upperRowLayout(), area.removeFromTop(rowHeight));
    area.removeFromTop(8);
    drawRow(KeyboardEngine::lowerRowLayout(), area.removeFromTop(rowHeight));
}

void KeyboardComponent::resized() {}

} // namespace twins
