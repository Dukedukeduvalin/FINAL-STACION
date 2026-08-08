#include "HumanizeEngine.h"
#include <algorithm>
#include <cmath>

namespace twins {

HumanizeEngine::HumanizeEngine(unsigned int seed) : rng(seed) {}

int HumanizeEngine::humanizeVelocity(int baseVelocity, const HumanizeSettings& settings)
{
    if (settings.velocityRandom <= 0.0f)
        return baseVelocity;

    const int range = static_cast<int>(settings.velocityRandom * 40.0f); // up to +/-40
    std::uniform_int_distribution<int> dist(-range, range);
    return std::clamp(baseVelocity + dist(rng), 1, 127);
}

double HumanizeEngine::humanizeTimingMs(const HumanizeSettings& settings)
{
    if (settings.timingJitterMs <= 0.0f)
        return 0.0;

    std::uniform_real_distribution<double> dist(-settings.timingJitterMs, settings.timingJitterMs);
    return dist(rng);
}

double HumanizeEngine::applySwing(double beatPosition, float swingAmount, float shuffleAmount)
{
    const double fractional = beatPosition - std::floor(beatPosition);

    // 8th-note swing: delay the "and" (0.5) subdivision.
    if (std::abs(fractional - 0.5) < 1e-6)
        return beatPosition + 0.5 * static_cast<double>(swingAmount) * 0.33;

    // 16th-note shuffle: delay the "e" and "a" subdivisions (0.25 / 0.75).
    if (std::abs(fractional - 0.25) < 1e-6 || std::abs(fractional - 0.75) < 1e-6)
        return beatPosition + 0.25 * static_cast<double>(shuffleAmount) * 0.33;

    return beatPosition;
}

} // namespace twins
