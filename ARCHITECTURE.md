# Eco-Loop: System Architecture Document

Eco-Loop is a sophisticated, agentic framework designed to bridge the gap between high-fidelity physics simulations (via EnergyPlus) and dynamic Large Language Model (LLM) reasoning. This document outlines the complex interplay between our system components, emphasizing our tool-calling architecture, prompt engineering strategies, latency management, and data ingestion pipelines for large-scale simulation logs.

## 1. System Overview & Component DAG

Our architecture is modeled as a Directed Acyclic Graph (DAG) of specialized micro-services communicating via a centralized state bus.

1. **Frontend Presentation Layer**: A React-based Digital Twin interface providing real-time telemetry (kWh, PMV, Carbon).
2. **FastAPI Communication Bus**: The central nerve center handling synchronous UI updates and asynchronous simulation triggers.
3. **PyEnergyPlus Wrapper**: A deterministic bridge to the EnergyPlus `.idf` physics engine.
4. **Agent Orchestration Logic**: A multi-agent LLM framework executing ReAct (Reasoning and Acting) loops.
5. **Deterministic Safety Critic**: A hardcoded guardrail layer preventing physical hardware damage from AI hallucinations.

## 2. Tool-Calling Architecture

Eco-Loop abandons traditional static control flow in favor of dynamic LLM tool-calling (function calling). The agent is provided with an arsenal of tools explicitly mapped to JSON schemas.

### Tool Registration & Execution
Our `mcp_server` (Model Context Protocol) defines highly specific tools:
*   `read_building_state`: Fetches $T_{zone}$, $PMV$, and Carbon Intensity.
*   `evaluate_comfort`: Calculates expected ASHRAE deviation.
*   `update_hvac_setpoints`: Sends action payloads back to the PyEnergyPlus wrapper.

When the LLM decides an action is required, it returns a structured JSON payload defining the target tool and its arguments. The orchestrator intercepts this, executes the deterministic Python function, and returns the physical observation back into the LLM's context window. This creates a true **Closed-Loop Tool-Calling System**.

## 3. Prompt Engineering Strategies

To force the LLM to act as a rigorous facility manager rather than a conversational assistant, we utilize several advanced prompt engineering strategies:

*   **Role-Based Access Control (RBAC) Persona Prompting**: The system prompt rigidly defines the agent as a "Level 5 Automated Facility Engineer."
*   **Chain-of-Thought (CoT) Enforcement**: We force the LLM to output a `Thought` block before outputting an `Action` block. By forcing the LLM to explicitly write out its evaluation of the PMV and Carbon Intensity metrics, we drastically reduce erratic setpoint swings.
*   **Few-Shot Bounding**: The system prompt includes explicit examples of optimal state transitions (e.g., "If Grid Carbon > 450g/kWh and PMV is -0.2, drift setpoint upwards by 1.5°C to shed load").

## 4. Prompt Latency Management

Running an LLM loop inside a physics simulation loop introduces extreme latency bottlenecks. We mitigate this through:

1. **Asynchronous Generation**: The agentic reasoning loop operates on a separate thread from the PyEnergyPlus simulation loop. 
2. **Context Window Pruning**: Instead of sending the entire history of building states to the LLM on every tick, we use a **Sliding Window Context** (only the last $N=5$ states are preserved in the prompt). This drastically reduces token count, speeding up Time-To-First-Token (TTFT) from the LLM provider.
3. **Caching Static Vectors**: Static building parameters (Volume, Ceiling Height, Window-to-Wall ratio) are embedded in a static system prompt block, avoiding dynamic re-tokenization overhead.

## 5. Technical Approach to Handling Lengthy Simulation Logs

EnergyPlus natively generates massive `.csv`, `.eso`, and `.sql` output files that can easily exceed hundreds of megabytes. Feeding these into an LLM would immediately overflow the context window and cause catastrophic latency.

### The Aggregation & Filtering Pipeline
To solve this, we built a dedicated `MetricsDB` (SQLite-backed) that acts as a middleware buffer between EnergyPlus and the LLM.

1. **Selective Polling**: We do not parse the raw `eplusout.eso` file. Instead, we use the PyEnergyPlus API to hook directly into memory addresses for specific variables (`Zone Mean Air Temperature`, `Facility Total HVAC Electric Demand Power`).
2. **Temporal Downsampling**: The data is aggregated and written to SQLite. The LLM only receives a downsampled, rolling average of the metrics, not the millisecond-level tick data.
3. **Structured Extraction**: When a historical analysis is required by the agent, we use SQL queries (via a tool call) to extract min/max/avg vectors, completely avoiding raw text log ingestion.

## 6. Deterministic Safety Guardrails

Despite advanced prompt engineering, LLMs are probabilistic and prone to hallucination. 

To guarantee safety, every `update_hvac_setpoints` tool call is intercepted by our **Safety Critic** (`src/safety/guardrails.py`). The critic applies hardcoded physics logic:
*   `IF setpoint < 20°C OR setpoint > 26°C -> Reject Action`
*   `IF rate_of_change > 2.0°C/hr -> Clamp Action`

This creates a hybrid system: Probabilistic AI reasoning bounded by Deterministic Engineering physics.
