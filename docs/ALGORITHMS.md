# Investment analysis score

The 0–100 investment score is a weighted sum of three independently normalized
metrics. The client and server use the same breakpoints and weights:

- **Net yield (Cap Rate), 45%:** annual net operating income (rent less
  operating expenses) divided by total investment cost (purchase price plus
  acquisition costs). A 2% yield scores 0; 5.5% or higher scores 100, with
  linear interpolation between.
- **Debt service coverage ratio (DSCR), 35%:** monthly net operating income
  divided by the monthly mortgage payment. A ratio of 0.75 scores 0, 1.00 scores 50, and
  1.30 or higher scores 100, with linear interpolation between those points.
  When there is no mortgage payment, the score is 100.
- **Cash-on-cash return, 20%:** annual cash flow after operating expenses and
  mortgage payments divided by invested equity (equity plus acquisition costs).
  A return of -3% scores 0; 4% or higher scores 100, with linear interpolation.

Each component is clamped to 0–100. The weighted sum is rounded to the nearest
integer. Acquisition costs default to zero for older analyses that do not have
that input.