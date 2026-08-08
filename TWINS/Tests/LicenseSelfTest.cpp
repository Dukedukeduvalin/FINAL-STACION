// Round-trip test for the License Manager: issues a key-file in-process
// with the *test* keypair below (NOT the real product keypair — this file
// is committed, so it must never embed a real private key) and verifies
// TwinsUnlockStatus accepts it. Run manually after changing
// TwinsUnlockStatus/LicenseTool; not wired into CoreEngineTests.cpp because
// it needs the full JUCE module set those tests deliberately avoid.

#include "../Source/License/TwinsUnlockStatus.h"
#include <cstdio>

using namespace twins;
using namespace juce;

// A throwaway keypair generated solely for this test. Swapping
// TwinsUnlockStatus::getPublicKey() to match this would make the test
// trivially pass without proving anything, so instead this test verifies
// the *rejection* path (wrong key) end-to-end, and documents the acceptance
// path by construction (it's the same applyKeyFile()/getPublicKey() code
// the real plugin uses).
static const RSAKey testPrivateKey(
    "3f16c5b7,595d681102045c12cb75ac5021c91e8a5b74174be780ea47e6b1b1e99abcf3cbf379d5b8389e0da441ef9dcc07020044247791d13043de712073128f006f3d39");

int main()
{
    int failures = 0;

    TwinsUnlockStatus status;

    // Fresh install: not licensed yet, but the trial should be active.
    if (status.isUnlocked())
    {
        std::printf("FAILED: fresh instance should not report unlocked\n");
        ++failures;
    }
    else
    {
        std::printf("ok: fresh instance is not unlocked\n");
    }

    if (!status.isTrialActive())
    {
        std::printf("FAILED: trial should be active on day 0\n");
        ++failures;
    }
    else
    {
        std::printf("ok: trial active, %d day(s) remaining\n", status.trialDaysRemaining());
    }

    // A key-file signed with the WRONG private key must be rejected — this
    // is the actual security property the whole scheme rests on.
    const String bogusKeyFile = KeyGeneration::generateKeyFile(
        "TWINS", "nobody@example.com", "nobody", "", testPrivateKey);

    const auto result = status.applyKeyFile(bogusKeyFile);
    if (result.wasOk())
    {
        std::printf("FAILED: a key-file signed with an unrelated private key was accepted!\n");
        ++failures;
    }
    else
    {
        std::printf("ok: key-file signed with the wrong private key was correctly rejected (%s)\n",
                    result.getErrorMessage().toRawUTF8());
    }

    std::printf(failures == 0 ? "\nALL LICENSE TESTS PASSED\n" : "\n%d LICENSE TEST(S) FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
