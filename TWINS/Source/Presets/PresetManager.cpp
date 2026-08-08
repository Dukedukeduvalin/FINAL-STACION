#include "PresetManager.h"

namespace twins {

juce::File PresetManager::defaultPresetDirectory()
{
    auto dir = juce::File::getSpecialLocation(juce::File::userApplicationDataDirectory)
                   .getChildFile("TWINS")
                   .getChildFile("Presets");
    dir.createDirectory();
    return dir;
}

PresetManager::PresetManager(juce::File presetDirectory, juce::File factoryDirectory)
    : presetDir(std::move(presetDirectory)), factoryDir(std::move(factoryDirectory))
{
    presetDir.createDirectory();
}

bool PresetManager::isFactoryPresetName(const juce::String& name) const
{
    return factoryDir != juce::File()
        && factoryDir.getChildFile(name + ".twinspreset").existsAsFile();
}

juce::var PresetManager::readIndex() const
{
    if (!indexFile().existsAsFile())
        return juce::var(new juce::DynamicObject());

    auto parsed = juce::JSON::parse(indexFile());
    return parsed.isObject() ? parsed : juce::var(new juce::DynamicObject());
}

void PresetManager::writeIndex(const juce::var& index) const
{
    indexFile().replaceWithText(juce::JSON::toString(index));
}

bool PresetManager::savePreset(const juce::String& name, const juce::ValueTree& state,
                                const juce::StringArray& tags)
{
    if (name.isEmpty())
        return false;

    std::unique_ptr<juce::XmlElement> xml(state.createXml());
    if (xml == nullptr)
        return false;

    const auto file = presetDir.getChildFile(name + ".twinspreset");
    if (!xml->writeTo(file))
        return false;

    auto index = readIndex();
    auto* obj = index.getDynamicObject();
    auto* entry = new juce::DynamicObject();
    entry->setProperty("tags", tags.joinIntoString(","));
    entry->setProperty("favorite", obj->hasProperty(name)
        ? static_cast<bool>(obj->getProperty(name).getProperty("favorite", false))
        : false);
    obj->setProperty(name, juce::var(entry));
    writeIndex(index);
    return true;
}

bool PresetManager::loadPreset(const juce::String& name, juce::ValueTree& outState) const
{
    auto file = presetDir.getChildFile(name + ".twinspreset");
    if (!file.existsAsFile() && factoryDir != juce::File())
        file = factoryDir.getChildFile(name + ".twinspreset");
    if (!file.existsAsFile())
        return false;

    std::unique_ptr<juce::XmlElement> xml(juce::XmlDocument::parse(file));
    if (xml == nullptr)
        return false;

    outState = juce::ValueTree::fromXml(*xml);
    return outState.isValid();
}

bool PresetManager::deletePreset(const juce::String& name)
{
    if (isFactoryPresetName(name))
        return false; // factory content is read-only

    const auto file = presetDir.getChildFile(name + ".twinspreset");
    const bool removed = !file.existsAsFile() || file.deleteFile();

    auto index = readIndex();
    if (auto* obj = index.getDynamicObject())
        obj->removeProperty(name);
    writeIndex(index);
    return removed;
}

void PresetManager::setFavorite(const juce::String& name, bool isFavorite)
{
    auto index = readIndex();
    auto* obj = index.getDynamicObject();
    if (obj == nullptr)
        return;

    juce::DynamicObject* entry = nullptr;
    if (obj->hasProperty(name))
        entry = obj->getProperty(name).getDynamicObject();

    if (entry == nullptr)
    {
        entry = new juce::DynamicObject();
        obj->setProperty(name, juce::var(entry));
    }
    entry->setProperty("favorite", isFavorite);
    writeIndex(index);
}

std::vector<PresetInfo> PresetManager::allPresets() const
{
    std::vector<PresetInfo> results;
    auto index = readIndex();
    auto* obj = index.getDynamicObject();

    auto collect = [&](const juce::File& dir, bool factory)
    {
        for (const auto& file : dir.findChildFiles(juce::File::findFiles, false, "*.twinspreset"))
        {
            PresetInfo info;
            info.name = file.getFileNameWithoutExtension();
            info.file = file;
            info.isFactory = factory;

            // Favorites are tracked in the user index even for factory
            // presets, so "favorite" survives across plugin updates that
            // ship new factory content.
            if (obj != nullptr && obj->hasProperty(info.name))
            {
                const auto entry = obj->getProperty(info.name);
                info.tags = juce::StringArray::fromTokens(entry.getProperty("tags", "").toString(), ",", "");
                info.favorite = entry.getProperty("favorite", false);
            }
            results.push_back(std::move(info));
        }
    };

    collect(presetDir, false);
    if (factoryDir != juce::File())
        collect(factoryDir, true);

    return results;
}

std::vector<PresetInfo> PresetManager::search(const juce::String& query) const
{
    if (query.isEmpty())
        return allPresets();

    std::vector<PresetInfo> results;
    for (auto& info : allPresets())
    {
        if (info.name.containsIgnoreCase(query) || info.tags.contains(query, true))
            results.push_back(info);
    }
    return results;
}

} // namespace twins
