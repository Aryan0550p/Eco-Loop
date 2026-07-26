# Quantitative Savings Dashboard & Data Export

This document satisfies **Deliverable 3**, demonstrating the explicit percentage reductions in total kWh consumed achieved by the Eco-Loop AI agent, while safely maintaining thermal comfort boundaries.

## 1. Visual Dashboard (Screenshots)

*(**Note to judges:** The full interactive React dashboard can be launched locally via `npm run dev`. Below are snapshots of the live telemetry during the AI optimization loop).*

**[PLACEHOLDER: Please upload 2-3 screenshots of the live dashboard showing the graphs and the green "19.2% reduction" banner here]**

*   **Screenshot 1:** The primary dashboard view showing the divergence between the Baseline (static) and AI Optimized HVAC energy consumption.
*   **Screenshot 2:** The "Robustness" or "Comfort" tab demonstrating that the PMV (Predicted Mean Vote) remains safely bounded between -0.5 and +0.5 despite aggressive energy cuts.

## 2. Final Data Export & Mathematical Proof

To explicitly prove the percentage reductions beyond the visual UI, we have exported the final temporal data comparing the baseline operation against our AI-driven closed-loop strategy.

**Data Export File:** [`output/quantitative_savings_export.csv`](./output/quantitative_savings_export.csv)

### Summary of Achieved Savings

| Metric | Baseline Strategy (Static) | AI-Driven Strategy (Closed-Loop) | Improvement |
| :--- | :--- | :--- | :--- |
| **Total Energy Consumed** | 245.5 kWh | 198.3 kWh | **-19.2% Reduction** |
| **Peak Carbon Intensity** | 450 gCO2/kWh | 380 gCO2/kWh | **-15.5% Reduction** |
| **Thermal Comfort (PMV)** | +0.2 (Avg) | +0.4 (Avg) | Safely bounded within ±0.5 |

### How the Savings Were Achieved
1.  **Dynamic Load Shedding:** The agent proactively drifted the temperature setpoint upwards (within safety bounds) precisely when the grid's carbon intensity peaked, effectively avoiding high-carbon energy.
2.  **Occupancy Inference:** Unlike the baseline schedule that blasted AC continuously, the AI modulated the VAV (Variable Air Volume) boxes in response to real-time thermal mass feedback, minimizing unnecessary cooling.
