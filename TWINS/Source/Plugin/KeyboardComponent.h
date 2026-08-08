#pragma once

#include <JuceHeader.h>
#include <unordered_map>

namespace twins {

class TwinsAudioProcessor; // fwd decl, see PluginProcessor.h

// TWINS KEYBOARD ENGINE input surface: polls the physical QWERTY keyboard
// while this component has focus (JUCE gives no cross-platform "key up"
// callback with the released key's code, so we poll juce::KeyPress state at
// a fast, fixed rate and diff it — the same technique every "typing
// keyboard" instrument plugin uses, independent of any DAW feature) and
// paints a stylised two-row piano-key visualisation of the current mapping.
class KeyboardComponent : public juce::Component, private juce::Timer
{
public:
    explicit KeyboardComponent(TwinsAudioProcessor& processorToControl);
    ~KeyboardComponent() override;

    void paint(juce::Graphics&) override;
    void resized() override;

    bool keyPressed(const juce::KeyPress&) override { return true; } // swallow, we poll instead
    bool keyStateChanged(bool) override { return true; }

private:
    void timerCallback() override;
    static const std::vector<char>& trackedKeys();

    TwinsAudioProcessor& processor;
    std::unordered_map<char, bool> keyWasDown;
};

} // namespace twins
