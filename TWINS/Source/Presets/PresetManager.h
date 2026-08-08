#pragma once

#include <JuceHeader.h>
#include <vector>

namespace twins {

struct PresetInfo
{
    juce::String name;
    juce::StringArray tags;
    bool favorite = false;
    juce::File file;
};

// Simple, dependency-free preset store: each preset is a self-contained
// .twinspreset XML file (the plugin's full APVTS state) inside the user's
// TWINS presets folder; a single index.json alongside it tracks tags and
// favorites so the browser can filter/search without opening every file.
class PresetManager
{
public:
    explicit PresetManager(juce::File presetDirectory = defaultPresetDirectory());

    static juce::File defaultPresetDirectory();

    bool savePreset(const juce::String& name, const juce::ValueTree& state,
                     const juce::StringArray& tags = {});
    bool loadPreset(const juce::String& name, juce::ValueTree& outState) const;
    bool deletePreset(const juce::String& name);

    void setFavorite(const juce::String& name, bool isFavorite);

    std::vector<PresetInfo> allPresets() const;
    std::vector<PresetInfo> search(const juce::String& query) const; // matches name or tag

private:
    juce::File presetDir;
    juce::File indexFile() const { return presetDir.getChildFile("index.json"); }

    juce::var readIndex() const;
    void writeIndex(const juce::var& index) const;
};

} // namespace twins
