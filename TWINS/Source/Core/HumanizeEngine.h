#pragma once

#include <random>

namespace twins {

struct HumanizeSettings
{
    float timingJitterMs = 0.0f;   // +/- range applied to note-on timing
    float velocityRandom = 0.0f;   // 0..1, fraction of velocity range randomized
    float swingAmount = 0.0f;      // 0..1, delays every off-beat subdivision
    float shuffleAmount = 0.0f;    // 0..1, extra swing applied to 16ths
    bool grooveEnabled = false;
};

// Deterministic-per-seed humanization so the same performance can be
// reproduced (needed for MIDI export / undo), but musically randomized.
class HumanizeEngine
{
public:
    explicit HumanizeEngine(unsigned int seed = std::random_device{}());

    int humanizeVelocity(int baseVelocity, const HumanizeSettings& settings);
    double humanizeTimingMs(const HumanizeSettings& settings);

    // Shifts a beat position (in beats, e.g. 0.5 = the "and" of beat 1) later
    // in time according to swing/shuffle. Only off-beat subdivisions move.
    static double applySwing(double beatPosition, float swingAmount, float shuffleAmount);

private:
    std::mt19937 rng;
};

} // namespace twins
