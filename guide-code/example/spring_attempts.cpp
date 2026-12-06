// EXAMPLE for the format check: two ways to step a mass on a spring.
// docs/widgets/example-spring.html ports these lines exactly; run this to compare numbers.
// Usage: example_spring_attempts <1|2>     prints t,x,v,E every 0.5 s
#include <cstdlib>
#include "guide_csv.h"

int main(int argc, char** argv)
{
    const int attempt = argc > 1 ? std::atoi(argv[1]) : 1;
    const double k = 20.0, m = 1.0, dt = 1.0 / 120.0;   // N/m, kg, s
    double x = 1.0, v = 0.0;                            // m, m/s

    csvHeader("t,x,v,E");
    for (int step = 0; step <= 720; ++step)
    {
        if (step % 60 == 0) csvRow(step * dt, x, v, 0.5 * k * x * x + 0.5 * m * v * v);
        if (attempt == 1)
        {   // Attempt 1: position first, using the old velocity
            const double a = -k * x / m;
            x += v * dt;
            v += a * dt;
        }
        else
        {   // Attempt 2: velocity first, then position with the new velocity
            v += (-k * x / m) * dt;
            x += v * dt;
        }
    }
}
