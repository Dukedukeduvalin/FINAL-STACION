// twins_license_tool — a VENDOR-SIDE console utility. It is never linked
// into the TWINS plugin itself; it's a separate executable the person
// selling TWINS runs offline to (1) generate the one RSA key pair the
// product will ever use, and (2) issue signed key-files to paying
// customers. See docs/ARCHITECTURE.md "License Manager" for the full
// workflow and why this can all happen with zero server infrastructure.
//
// Usage:
//   twins_license_tool genkeypair
//   twins_license_tool perpetual <email> <machineIds> <privateKey>
//   twins_license_tool trial <email> <days> <machineIds> <privateKey>
//
// <machineIds> is a REQUIRED comma-separated list of the customer's machine
// IDs — ask them to run TWINS once and copy the ID(s) shown in its license
// panel (backed by juce::OnlineUnlockStatus::getLocalMachineIDs()). JUCE's
// key-file scheme only unlocks when at least one ID in the key matches a
// local machine ID, so an empty list can never validate on any machine —
// don't pass "" expecting an unrestricted key, it will silently never work.

#include <juce_core/juce_core.h>
#include <juce_cryptography/juce_cryptography.h>
#include <juce_events/juce_events.h>
#include <juce_data_structures/juce_data_structures.h>
#include <juce_product_unlocking/juce_product_unlocking.h>

#include <cstdio>

using namespace juce;

namespace {

void printUsageAndExit()
{
    std::fprintf(stderr,
        "twins_license_tool - vendor-side offline license issuing tool\n\n"
        "  twins_license_tool genkeypair\n"
        "  twins_license_tool perpetual <email> <machineIds> <privateKey>\n"
        "  twins_license_tool trial <email> <days> <machineIds> <privateKey>\n\n"
        "<machineIds>: REQUIRED comma-separated machine ID string(s) copied from\n"
        "the customer's TWINS license panel. A key can only ever unlock a machine\n"
        "whose ID appears in this list, so it may not be empty.\n");
    std::exit(1);
}

} // namespace

int main(int argc, char* argv[])
{
    StringArray args;
    for (int i = 1; i < argc; ++i)
        args.add(argv[i]);

    if (args.isEmpty())
        printUsageAndExit();

    if (args[0] == "genkeypair")
    {
        // JUCE's key-file scheme signs the *entire* license XML (app name,
        // email, machine ID list, date) as one raw RSA-exponentiated block
        // with no padding/hashing — so the modulus must comfortably exceed
        // the byte length of that XML, or the round-trip silently corrupts
        // it. 4096 bits (512 bytes) gives generous headroom even for a long
        // email plus several comma-separated machine IDs.
        RSAKey publicKey, privateKey;
        RSAKey::createKeyPair(publicKey, privateKey, 4096);

        std::printf("PUBLIC KEY  (paste into TwinsUnlockStatus::getPublicKey()):\n  %s\n\n",
                    publicKey.toString().toRawUTF8());
        std::printf("PRIVATE KEY (KEEP SECRET - store in a password manager / offline vault.\n"
                     "             NEVER commit this to git, paste it in chat, or store it\n"
                     "             in this repository. Anyone with it can mint unlimited\n"
                     "             valid TWINS licenses):\n  %s\n",
                    privateKey.toString().toRawUTF8());
        return 0;
    }

    if (args[0] == "perpetual" && args.size() == 4)
    {
        const String email = args[1];
        const String machineIds = args[2];
        const RSAKey privateKey(args[3]);

        if (machineIds.trim().isEmpty())
        {
            std::fprintf(stderr, "error: <machineIds> is required and cannot be empty (see usage).\n");
            return 1;
        }

        std::printf("%s\n", KeyGeneration::generateKeyFile("TWINS", email, email, machineIds, privateKey)
                                 .toRawUTF8());
        return 0;
    }

    if (args[0] == "trial" && args.size() == 5)
    {
        const String email = args[1];
        const int days = args[2].getIntValue();
        const String machineIds = args[3];
        const RSAKey privateKey(args[4]);

        if (machineIds.trim().isEmpty())
        {
            std::fprintf(stderr, "error: <machineIds> is required and cannot be empty (see usage).\n");
            return 1;
        }

        const auto expiry = Time::getCurrentTime() + RelativeTime::days(days);

        std::printf("%s\n", KeyGeneration::generateExpiringKeyFile("TWINS", email, email, machineIds,
                                                                     expiry, privateKey)
                                 .toRawUTF8());
        return 0;
    }

    printUsageAndExit();
    return 1;
}
