// Tests UpdateManager's pure logic (version compare, manifest parsing).
// Does not exercise checkForUpdatesAsync's actual network call — there is
// no manifest server to test against in this environment, and the network
// path is a thin, obviously-correct wrapper around
// juce::URL::createInputStream + parseManifest, both exercised here or by
// JUCE itself.

#include "../Source/Update/UpdateManager.h"
#include <cstdio>

using namespace twins;

static int failures = 0;

#define CHECK(cond) do { \
    if (!(cond)) { std::printf("FAILED: %s (%s:%d)\n", #cond, __FILE__, __LINE__); ++failures; } \
    else { std::printf("ok: %s\n", #cond); } \
} while (0)

int main()
{
    CHECK(UpdateManager::compareVersions("0.1.0", "0.1.0") == 0);
    CHECK(UpdateManager::compareVersions("0.1.0", "0.2.0") < 0);
    CHECK(UpdateManager::compareVersions("0.2.0", "0.1.0") > 0);
    CHECK(UpdateManager::compareVersions("1.0.0", "0.9.9") > 0);
    CHECK(UpdateManager::compareVersions("1.2", "1.2.1") < 0);   // missing component treated as 0
    CHECK(UpdateManager::compareVersions("2.0.0", "10.0.0") < 0); // numeric, not lexicographic

    {
        auto r = UpdateManager::parseManifest(
            R"({"latestVersion":"0.2.0","changelog":"Bug fixes","downloadUrl":"https://example.com/twins"})",
            kTwinsVersion);
        CHECK(r.checkSucceeded);
        CHECK(r.updateAvailable);
        CHECK(r.latestVersion == "0.2.0");
    }

    {
        auto r = UpdateManager::parseManifest(
            R"({"latestVersion":"0.0.1"})", kTwinsVersion);
        CHECK(r.checkSucceeded);
        CHECK(!r.updateAvailable); // current version is already newer
    }

    {
        auto r = UpdateManager::parseManifest("not json", kTwinsVersion);
        CHECK(!r.checkSucceeded);
        CHECK(r.errorMessage.isNotEmpty());
    }

    std::printf(failures == 0 ? "\nALL UPDATE-MANAGER TESTS PASSED\n" : "\n%d TEST(S) FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
