# Architecture Document

## Tool Calling Design
The system uses a custom Model Context Protocol (MCP) server based on the `FastMCP` framework to expose standard Building Management System (BMS) controls to an LLM. 
The LLM is provided with four distinct tools:
1. `get_zone_state`: Read current temperature, PMV, and occupancy
2. `get_building_metrics`: Read total energy and carbon intensity
3. `list_available_ecms`: Introspect available actions
4. `apply_ecm`: Write setpoints to the HVAC system

## Prompt Engineering
We use a structured ReAct prompt instructing the Agent to observe its environment and reason *before* taking action. By logging the agent's reasoning trace for each tool call, we introduce explainability into a traditionally black-box AI control loop.

## Latency Management
To account for varying LLM response times, the `EcoLoopAgent` runs on a decoupled loop. The `EnergyPlusSimulator` can continue to advance its internal timestep, while the Agent operates at a slightly slower macro-timestep (e.g., 15 minutes) to ensure that tool-call latency does not stall the actual building simulation or physical HVAC controllers.

## Safety and Guardrails
An LLM should never write directly to hardware. Our architecture introduces a `SafetyClamp` between the MCP server and the `EnergyPlusSimulator`. This validation layer enforces:
- Hard bounds on setpoints (e.g., 15°C - 30°C)
- Maximum rate of change limits per timestep
If an action violates these constraints, the Clamp returns a structured error to the agent, forcing it to self-correct in the next ReAct iteration.
