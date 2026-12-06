#pragma once
// Prints simulation results as CSV rows, so the same numbers can feed a plot,
// a lesson's output block, and a check against the matching JavaScript widget.
#include <cstdio>

inline void csvHeader(const char* columns) { std::printf("%s\n", columns); }

template <class... T>
void csvRow(double t, T... values)
{
    std::printf("%.6f", t);
    ((std::printf(",%.9g", static_cast<double>(values))), ...);
    std::printf("\n");
}
