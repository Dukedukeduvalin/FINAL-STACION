#include "UpdateManager.h"

namespace twins {

UpdateManager::UpdateManager(juce::URL url) : manifestUrl(std::move(url)) {}

int UpdateManager::compareVersions(const juce::String& a, const juce::String& b)
{
    const auto partsA = juce::StringArray::fromTokens(a, ".", "");
    const auto partsB = juce::StringArray::fromTokens(b, ".", "");
    const int n = juce::jmax(partsA.size(), partsB.size());

    for (int i = 0; i < n; ++i)
    {
        const int va = i < partsA.size() ? partsA[i].getIntValue() : 0;
        const int vb = i < partsB.size() ? partsB[i].getIntValue() : 0;
        if (va != vb)
            return va < vb ? -1 : 1;
    }
    return 0;
}

UpdateCheckResult UpdateManager::parseManifest(const juce::String& manifestJson,
                                                const juce::String& currentVersion)
{
    UpdateCheckResult result;

    const auto parsed = juce::JSON::parse(manifestJson);
    if (!parsed.isObject())
    {
        result.errorMessage = "Update manifest was not valid JSON.";
        return result;
    }

    const juce::String latest = parsed.getProperty("latestVersion", "").toString();
    if (latest.isEmpty())
    {
        result.errorMessage = "Update manifest did not specify a latestVersion.";
        return result;
    }

    result.checkSucceeded = true;
    result.latestVersion = latest;
    result.changelog = parsed.getProperty("changelog", "").toString();
    result.downloadUrl = parsed.getProperty("downloadUrl", "").toString();
    result.updateAvailable = compareVersions(currentVersion, latest) < 0;
    return result;
}

void UpdateManager::checkForUpdatesAsync(std::function<void(UpdateCheckResult)> callback)
{
    auto url = manifestUrl;

    juce::Thread::launch([url, callback]
    {
        UpdateCheckResult result;

        const auto options = juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inAddress)
                                  .withConnectionTimeoutMs(4000);

        if (auto stream = url.createInputStream(options))
        {
            const auto text = stream->readEntireStreamAsString();
            result = parseManifest(text, kTwinsVersion);
        }
        else
        {
            result.errorMessage = "Could not reach the update server.";
        }

        juce::MessageManager::callAsync([callback, result] { callback(result); });
    });
}

} // namespace twins
