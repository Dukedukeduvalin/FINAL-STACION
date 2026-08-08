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
    bool isFactory = false; // read-only: can't be deleted, favorite is still user-settable
};

// Simple, dependency-free preset store: each preset is a self-contained
// .twinspreset XML file (the plugin's full APVTS state). User presets live
// in the user's TWINS presets folder with an index.json alongside for tags/
// favorites; factory presets are an optional second, read-only directory
// (see docs/ARCHITECTURE.md "Factory presets" for where that needs to be
// installed relative to the plugin binary — that part isn't wired up yet,
// there's no installer to place it there).
class PresetManager
{
public:
    explicit PresetManager(juce::File presetDirectory = defaultPresetDirectory(),
                            juce::File factoryDirectory = {});

    static juce::File defaultPresetDirectory();

    bool savePreset(const juce::String& name, const juce::ValueTree& state,
                     const juce::StringArray& tags = {});
    bool loadPreset(const juce::String& name, juce::ValueTree& outState) const;
    bool deletePreset(const juce::String& name); // refuses (returns false) for factory presets

    void setFavorite(const juce::String& name, bool isFavorite);

    std::vector<PresetInfo> allPresets() const; // user presets first, then factory
    std::vector<PresetInfo> search(const juce::String& query) const; // matches name or tag

private:
    juce::File presetDir;
    juce::File factoryDir;
    juce::File indexFile() const { return presetDir.getChildFile("index.json"); }

    juce::var readIndex() const;
    void writeIndex(const juce::var& index) const;

    bool isFactoryPresetName(const juce::String& name) const;
};

} // namespace twins
