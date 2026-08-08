#include "TwinsUnlockStatus.h"

namespace twins {

namespace {
juce::File dataDirectory()
{
    auto dir = juce::File::getSpecialLocation(juce::File::userApplicationDataDirectory)
                   .getChildFile("TWINS");
    dir.createDirectory();
    return dir;
}
} // namespace

TwinsUnlockStatus::TwinsUnlockStatus()
{
    juce::PropertiesFile::Options options;
    options.applicationName = "TWINS";
    options.filenameSuffix = "settings";
    options.folderName = dataDirectory().getFullPathName();
    options.storageFormat = juce::PropertiesFile::storeAsXML;
    properties = std::make_unique<juce::PropertiesFile>(options);

    load(); // juce::OnlineUnlockStatus::load() reads getState() into memory
    getOrCreateInstallDate();
}

juce::RSAKey TwinsUnlockStatus::getPublicKey()
{
    // Generated once via `TWINS_LicenseTool genkeypair` (see
    // docs/ARCHITECTURE.md). This is the PUBLIC half only — safe to commit.
    // The matching private half was handed to the project owner directly
    // and deliberately does not exist anywhere in this repository; without
    // it, nobody (including future contributors reading this file) can
    // mint new TWINS licenses.
    return juce::RSAKey("5,d8190a685d48fa0442c77e6b5c519e9ee568c81bc4454a9b63e85b91e1fff3b535cca899b9a47853e5e7b1fc692bf7ea8562f63230781715e0e63667aa0453b91a3b1544387fe3cea5bfc8e4ffa8a76e347bd7a1001e8ebe276b3038f7df1d22b1e571a42cdec1c98bd05edceb27a1efb948483f1336ecff48ec99fa4cdf88aa3d42b30ca5196f1daa16d361f71a02ad16da23d96cf8b4f76acef1b71c60044fbf68cfeb0702d3d02c3ad8e314d4538e4e88de76909cdcaa546e73338541daaa01256fec3eee3092481db9ff6cc4b06604ab4e659a416bb4016877ae5ff37829f85b3ed2072841c06664700d37d339013ec60ed449c9b137e33616583b3bcc5bbb83ebe16f55f1c429241774ee3285ae137199f8f47ad74d964fee660c3a4325d06a38d81f991e3f7c4ade3050e26283a108b99de084221459e2a474a0e677d47801a47465ee37920c3d2244749ea3adabd5d72144a49a0dd7e2ee59712beaca455c6d2af51d9074cef9aee33d50eb292fc435008de629ff18cfd89f0bee7d82d4672e548b2589060a950078a490729207127b26bbd7c34f9b6aca9db178450fda62288f80c64b277630899aa99473f601dc556356a4868fdc81ebdec9fd2e88b6d1990f30dd99c3cc95382b8a998240fb8f85cde04db605645835a781219ef553c1e7b3a0a9d23ac11d013e2cba76d166f19f8023c1cb8b1563f2bba133e453");
}

void TwinsUnlockStatus::saveState(const juce::String& data)
{
    properties->setValue("licenseState", data);
    properties->saveIfNeeded();
}

juce::String TwinsUnlockStatus::getState()
{
    return properties->getValue("licenseState");
}

juce::File TwinsUnlockStatus::installMarkerFile() const
{
    return dataDirectory().getChildFile("first_run.txt");
}

juce::Time TwinsUnlockStatus::getOrCreateInstallDate() const
{
    auto file = installMarkerFile();
    if (file.existsAsFile())
    {
        const auto ms = file.loadFileAsString().getLargeIntValue();
        if (ms > 0)
            return juce::Time(ms);
    }

    const auto now = juce::Time::getCurrentTime();
    file.replaceWithText(juce::String(now.toMilliseconds()));
    return now;
}

bool TwinsUnlockStatus::isTrialActive() const
{
    if (isUnlocked())
        return false; // licensed, not "trial"

    const auto installDate = getOrCreateInstallDate();
    const auto elapsedDays = (juce::Time::getCurrentTime() - installDate).inDays();
    return elapsedDays < static_cast<double>(kTrialLengthDays);
}

int TwinsUnlockStatus::trialDaysRemaining() const
{
    const auto installDate = getOrCreateInstallDate();
    const auto elapsedDays = (juce::Time::getCurrentTime() - installDate).inDays();
    const int remaining = kTrialLengthDays - static_cast<int>(elapsedDays);
    return juce::jmax(0, remaining);
}

} // namespace twins
