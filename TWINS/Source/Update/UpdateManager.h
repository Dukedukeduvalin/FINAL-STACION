#pragma once

#include <JuceHeader.h>

namespace twins {

// TWINS' current version. Bump this on every release; UpdateManager compares
// it against whatever a JSON manifest reports as the latest.
inline constexpr const char* kTwinsVersion = "0.1.0";

struct UpdateCheckResult
{
    bool checkSucceeded = false;
    bool updateAvailable = false;
    juce::String latestVersion;
    juce::String changelog;
    juce::String downloadUrl;
    juce::String errorMessage;
};

// Deliberately check-and-notify only: it fetches a small JSON manifest and
// tells the user a newer version exists, with a link to go download it
// themselves. It never downloads or replaces the plugin binary while it's
// loaded in a host — a plugin silently overwriting its own .vst3/.component
// file out from under a running DAW is a real way to crash sessions and
// corrupt projects, and auto-restarting a DAW is not something a plugin
// gets to decide to do. Manual install after the user closes their DAW is
// the same one extra step every other plugin vendor asks for.
class UpdateManager
{
public:
    explicit UpdateManager(juce::URL manifestUrl);

    // Runs the network fetch on a background thread and calls `callback` on
    // the message thread when done. Safe to call from a UI button handler.
    void checkForUpdatesAsync(std::function<void(UpdateCheckResult)> callback);

    // Pure logic, exposed for testing: parses a manifest JSON string and
    // decides whether it describes a newer version than `currentVersion`.
    static UpdateCheckResult parseManifest(const juce::String& manifestJson,
                                            const juce::String& currentVersion);

    // Semantic-version compare: returns <0, 0, >0 for a<b, a==b, a>b.
    // Tolerates missing/non-numeric components (treats them as 0) rather
    // than throwing, since a manifest is external, untrusted input.
    static int compareVersions(const juce::String& a, const juce::String& b);

private:
    juce::URL manifestUrl;
};

} // namespace twins
