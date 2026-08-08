#pragma once

#include <JuceHeader.h>

namespace twins {

// The one true definition of TWINS' automatable parameter set. Shared
// between the plugin itself (PluginProcessor) and
// Source/Presets/FactoryPresetGenerator.cpp, a dev-only tool that builds
// factory .twinspreset files by driving a real
// juce::AudioProcessorValueTreeState — so factory presets can never drift
// out of sync with the plugin's actual parameter IDs/ranges/choice lists.
juce::AudioProcessorValueTreeState::ParameterLayout createTwinsParameterLayout();

} // namespace twins
