#pragma once

#include <JuceHeader.h>

namespace twins {

// TWINS' License Manager. Built on JUCE's own juce::OnlineUnlockStatus,
// which is exactly the offline-first RSA key-file scheme most indie JUCE
// plugins ship with: no license server required for v1 — the vendor runs
// twins_license_tool (Source/License/LicenseTool.cpp) offline to produce a
// small signed key-file (perpetual or time-limited/trial) and emails it to
// the customer; applyKeyFile() verifies the RSA signature and the machine
// ID entirely locally. See docs/ARCHITECTURE.md "License Manager" section
// for the full key-issuing workflow and its honest limitations.
class TwinsUnlockStatus : public juce::OnlineUnlockStatus
{
public:
    TwinsUnlockStatus();

    juce::String getProductID() override { return "TWINS"; }
    bool doesProductIDMatch(const juce::String& returnedIDFromServer) override
    {
        return returnedIDFromServer.equalsIgnoreCase(getProductID());
    }

    // Generated once by Source/License/LicenseTool.cpp's "genkeypair" mode
    // and pasted in here — this is the PUBLIC half only. The matching
    // private key must never be committed to source control; see
    // docs/ARCHITECTURE.md for where to store it.
    juce::RSAKey getPublicKey() override;

    void saveState(const juce::String& data) override;
    juce::String getState() override;

    juce::String getWebsiteName() override { return "TWINS"; }
    juce::URL getServerAuthenticationURL() override { return {}; }
    juce::String readReplyFromWebserver(const juce::String&, const juce::String&) override
    {
        // No activation server in v1: activation is entirely offline via
        // applyKeyFile(). Online activation can be added later without
        // changing the key format by implementing this method.
        return {};
    }

    // Trial handling: a licensed key-file always wins; absent one, TWINS
    // runs fully-featured for kTrialLengthDays from first launch, then
    // TwinsAudioProcessor restricts Root/Scale until a key is entered.
    static constexpr int kTrialLengthDays = 14;
    bool isTrialActive() const;
    int trialDaysRemaining() const;
    bool isTrialExpired() const { return !isTrialActive() && !static_cast<bool>(isUnlocked()); }

private:
    juce::File installMarkerFile() const;
    juce::Time getOrCreateInstallDate() const;

    std::unique_ptr<juce::PropertiesFile> properties;
};

} // namespace twins
