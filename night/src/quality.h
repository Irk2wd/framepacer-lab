#pragma once

enum class Sampling { Full, Point, Coverage };

// Medium preset. Change only the right hand side for the two review rounds.
constexpr Sampling kMedium = Sampling::Full;
