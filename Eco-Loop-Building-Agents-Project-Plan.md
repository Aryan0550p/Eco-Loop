# Eco-Loop Building Agents
### Autonomous LLM-Driven Building Energy Optimization — Project Architecture & Execution Plan

---

## 1. Problem Restatement

Buildings account for ~40% of global energy use and carbon emissions. Traditional Building
Management Systems (BMS) are rule-based and static — they cannot adapt to real-time shifts in
weather, occupancy, or grid carbon intensity. This project builds a **closed-loop autonomous
agent** that pairs a physics-based simulator (**EnergyPlus**) with an **open-source LLM**,
communicating through the **Model Context Protocol (MCP)**, to continuously observe building
state, reason about energy/comfort/carbon tradeoffs, and inject corrective control actions —
with zero human-in-the-loop code changes.

**Core loop:** `EnergyPlus (simulate) → MCP tools (observe) → LLM (reason) → MCP tools (act) → EnergyPlus (re-simulate)`

---

## 2. Required Deliverables (from prompt)

| # | Deliverable | Format |
|---|---|---|
| 1 | Fully functional source code (Python preferred) — EnergyPlus API wrapper, LLM agent orchestration, communication bus | GitHub repo |
| 2 | Building models (.idf) — baseline + runtime-modified versions | `/models` |
| 3 | Quantitative savings dashboard — baseline vs. AI-driven kWh reduction, comfort boundaries | Dashboard (Streamlit) |
| 4 | System architecture document — tool-calling design, prompt engineering, latency handling | Markdown report |
| 5 | PoC demo video (≤3 min) — live loop, EnergyPlus → LLM → control action | .mp4 |
| 6 | Presentation slides (per provided template) | .pptx |
| 7 | GitHub repo URL submitted in assessment portal | URL |

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          ECO-LOOP ORCHESTRATOR                       │
│                     (Python asyncio event loop)                      │
└─────────────────────────────────────────────────────────────────────┘
        │                         │                          │
        ▼                         ▼                          ▼
┌───────────────┐        ┌────────────────┐         ┌──────────────────┐
│  ENERGYPLUS    │◄──────►│   MCP SERVER    │◄───────►│   LLM AGENT       │
│  SIMULATION    │  eppy/ │  (tool bus)     │  MCP    │  (Llama3/Qwen/    │
│  ENGINE        │  BCVTB │                 │ protocol│   Mistral, local  │
│                │        │  Tools exposed: │         │   via Ollama)     │
│  - baseline.idf│        │  - get_zone_    │         │                   │
│  - runtime.idf │        │    state()      │         │  Reasoning:       │
│  - weather.epw │        │  - get_pmv()    │         │  - comfort target │
│  - EMS actuators│        │  - get_carbon_  │         │  - carbon target  │
│                │        │    intensity()  │         │  - ECM library    │
└───────┬────────┘        │  - set_setpoint()│        │  - safety bounds  │
        │                 │  - apply_ecm()  │         └────────┬──────────┘
        │ FMU/EMS         │  - log_action() │                  │
        │ callback        └────────┬────────┘                  │
        ▼                          │                            │
┌───────────────┐                  │                            │
│ METRICS STORE  │◄─────────────────┘                            │
│ (PostgreSQL/   │                                                │
│  SQLite +      │◄───────────────────────────────────────────────┘
│  TimescaleDB)  │        Forward injection of control decision
└───────┬────────┘
        │
        ▼
┌────────────────┐
│ STREAMLIT       │
│ SAVINGS         │
│ DASHBOARD        │
│ (kWh, cost, CO2,│
│  comfort delta) │
└────────────────┘
```

### 3.1 Component Breakdown

**A. Simulation Layer (EnergyPlus)**
- Use `eppy` to parse/modify `.idf` files programmatically, or `pyenergyplus` (EMS Python API)
  for in-loop actuator control without restarting the simulation each timestep — this is the
  key differentiator for a *true* closed loop vs. a slow restart-per-step loop.
- Expose Energy Management System (EMS) actuators for: zone thermostat setpoints, supply air
  temperature, lighting fraction, economizer high-limit, and DCV (demand-controlled ventilation)
  minimum outdoor air fraction.
- Run on a fast timestep (10–15 min) so the demo shows visible convergence within the video's
  3-minute limit.

**B. Communication Bus (MCP Server)**
- Implement a custom MCP server (Python, `mcp` SDK) exposing typed tools — do **not** let the
  LLM free-text into EnergyPlus. Every tool call is schema-validated (Pydantic), and every write
  action passes through a **safety clamp** before being applied (see §4.3).
- Tools to expose:
  - `get_zone_state(zone_id)` → temp, humidity, occupancy, PMV
  - `get_building_metrics()` → total kWh, peak demand, carbon intensity, cost/kWh
  - `list_available_ecms()` → catalog of Energy Conservation Measures the LLM can invoke
  - `apply_ecm(ecm_id, params)` → validated write, returns before/after diff
  - `get_action_history(n)` → for the LLM's own memory/context, since it's stateless per-call

**C. Cognitive Engine (LLM Agent)**
- Any local OSS model via Ollama (Llama 3.1 8B/70B, Qwen2.5, Mistral). Use a smaller quantized
  model (7–8B, Q4) for demo speed; note tradeoffs in the architecture doc.
- Structured **ReAct-style loop**: Observe → Think → Act → Observe again, capped at N steps per
  control cycle to bound latency and avoid runaway tool loops.
- System prompt encodes: comfort band (ASHRAE 55 PMV ±0.5), carbon target, peak demand
  threshold, and **hard safety constraints** (setpoint min/max, rate-of-change limits).

**D. Persistence & Dashboard**
- PostgreSQL (or SQLite for lightweight demo) logging every timestep: raw sensor state, LLM
  reasoning trace (for explainability), action taken, resulting metrics.
- Streamlit dashboard: baseline-vs-AI kWh overlay, cumulative $ and CO₂ saved, comfort violation
  count, and a live "agent reasoning" feed showing the LLM's justification for each action —
  this last piece is a strong differentiator (see §5).

---

## 4. Novel Features to Stand Out

These go beyond the literal spec and target the stated evaluation criteria: **reliability,
energy savings, comfort, AI autonomy, code quality, presentation.**

### 4.1 Explainable Reasoning Trace (targets: AI autonomy, presentation)
Every control action is logged with the LLM's chain-of-thought justification, displayed live in
the dashboard next to the metric it affected — e.g. *"Reduced supply air temp 0.5°C: PMV was
+0.3 (slightly warm), carbon intensity dropped to 220gCO2/kWh (cheap+clean grid window), safe to
pre-cool."* This turns a black-box control loop into an auditable one, which is exactly what
BMS operators need to trust autonomy — a strong narrative point for judges.

### 4.2 Counterfactual "What-If" Simulation Branching (targets: energy savings, AI autonomy)
Before committing an action, spin up a lightweight **shadow simulation** (short-horizon
look-ahead, e.g. next 2 hours) to let the LLM compare 2–3 candidate ECM combinations and pick
the one with the best predicted savings/comfort tradeoff, rather than reasoning about a single
proposed action. Frame this as "Model Predictive Control via LLM reasoning" — directly echoes
control-theory language judges will recognize favorably.

### 4.3 Safety Clamp / Guardrail Layer (targets: reliability, code quality)
A deterministic, non-LLM validation layer sits between the agent's proposed action and the MCP
`apply_ecm` tool: hard bounds on setpoint ranges, max rate-of-change per timestep, and rollback
if a proposed action would push PMV outside ±1.0 or occupancy-critical zones out of code-required
ventilation minimums. This demonstrates you understand that **LLM autonomy needs deterministic
guardrails** in safety-relevant systems — a maturity signal that's rare in hackathon submissions
and directly derisks "AI autonomy" as a judged criterion instead of it reading as reckless.

### 4.4 Grid-Aware Carbon Arbitrage (targets: carbon goals, novelty)
Pull (or simulate) a time-varying grid carbon-intensity signal and let the agent shift
flexible loads (pre-cooling, DHW heating) into low-carbon windows, not just low-cost windows —
explicitly optimizing a 3-way objective (energy, comfort, carbon) rather than the more common
2-way (energy, comfort) that most teams will submit.

### 4.5 Self-Correcting Failure Recovery (targets: reliability, code quality)
If EnergyPlus returns a runtime error or the LLM's tool call is malformed, the MCP server
catches it, feeds the structured error back to the LLM as an observation ("last action failed:
schema validation — setpoint 45°C exceeds max 30°C"), and the agent retries with a corrected
action — directly fulfilling the spec's "extract runtime errors" requirement in a visible,
demoable way rather than just handling it silently in a try/except.

### 4.6 Multi-Building / Multi-Zone Scaling Demo (targets: reliability at scale)
Even a small proof — running the same agent loop against 2 EnergyPlus instances (different
building archetypes) concurrently via asyncio — shows the architecture isn't hard-coded to one
building, which strengthens the "production-grade" narrative for judges without much extra work
since your MCP tools are already parameterized by building/zone ID.

---

## 5. Making the Codebase Pass Automated Evaluation

Assume graders run static analysis, linting, test suites, and possibly an LLM-based code
reviewer against the repo. Structure accordingly:

### 5.1 Repository Structure
```
eco-loop-building-agents/
├── README.md                  # setup, architecture summary, quickstart
├── ARCHITECTURE.md             # required deliverable #4
├── requirements.txt / pyproject.toml
├── .env.example                 # no real secrets committed
├── src/
│   ├── energyplus_wrapper/     # eppy/pyenergyplus interface
│   ├── mcp_server/              # tool definitions, schemas
│   ├── agent/                   # LLM orchestration, prompts, ReAct loop
│   ├── safety/                  # guardrail/clamp layer
│   ├── metrics/                 # DB models, aggregation
│   └── dashboard/                # streamlit app
├── models/
│   ├── baseline.idf
│   └── runtime_modified/
├── tests/
│   ├── test_mcp_tools.py
│   ├── test_safety_clamp.py
│   └── test_agent_loop.py
├── notebooks/                    # exploratory analysis, savings validation
└── demo/
    └── demo_video.mp4 (or link)
```

### 5.2 Code Quality Checklist (what automated graders typically check)
- [ ] **Type hints** on all public functions; run `mypy` clean
- [ ] **Docstrings** (Google or NumPy style) on every module, class, and public function
- [ ] **Linting**: `ruff` or `flake8` clean, `black`/`ruff format` applied
- [ ] **No bare `except:`** — always catch specific exceptions, log them
- [ ] **No hardcoded secrets/paths** — use `.env` + `python-dotenv` or `pydantic-settings`
- [ ] **Unit tests** for: safety clamp boundary conditions, MCP tool schema validation, error
      recovery path — aim for visible coverage (`pytest --cov`, include badge/report in README)
- [ ] **CI workflow** (`.github/workflows/ci.yml`) running lint + tests on push — even a minimal
      one signals engineering maturity to both human and automated reviewers
- [ ] **Logging**, not print statements — structured logs (`structlog` or stdlib `logging`) so
      the "handling lengthy simulation logs" requirement is demonstrably solved
- [ ] **Config-driven, not hardcoded** — comfort bands, carbon targets, and safety bounds live in
      a YAML/JSON config, not buried in code, so the system reads as reusable/production-grade
- [ ] **README quickstart** that actually runs — `pip install -r requirements.txt && python
      run_demo.py` should work with a fresh clone; broken quickstarts are the #1 way automated
      or first-pass human graders down-rank a repo in minutes

### 5.3 Prompt Engineering Notes (for ARCHITECTURE.md)
- Document your system prompt design explicitly: role definition, tool schemas provided,
  reasoning format enforced (e.g. structured JSON action output validated by Pydantic before
  being passed to MCP — never parse free text for control actions).
- Document latency handling: token streaming, timeout + fallback-to-last-safe-state if the LLM
  doesn't respond within the control cycle window — this answers the "latency management"
  requirement directly and is a common gap in rushed submissions.

---

## 6. Build Priority Order

Sequence matters more than a fixed schedule. Build in this order, and treat each phase as "done
enough to demo" before moving on — a working, safe, explainable loop beats a feature-rich but
flaky one on every judged criterion:

1. **Minimal EnergyPlus wrapper** — get the small-office example model running standalone via
   `eppy`/EMS API, confirm you can read zone state and write a setpoint programmatically.
2. **MCP server, read tools only** — `get_zone_state`, `get_building_metrics` working end-to-end
   with a stubbed/manual caller before wiring in the LLM.
3. **Safety clamp (4.3)** — deterministic bounds-checking layer, since every write action routes
   through it; cheap to build, high credibility payoff, and needed before the agent writes
   anything.
4. **Write tools + minimal agent loop** — `apply_ecm`, then a bare ReAct loop that observes,
   proposes one action, and commits it through the clamp. This is your core closed loop —
   the single most important thing to have working.
5. **Explainable reasoning trace (4.1)** — log the LLM's justification alongside each action;
   cheap once the loop works, and it's your strongest presentation differentiator.
6. **Minimal dashboard** — even a single Streamlit page with baseline-vs-AI kWh and a
   reasoning feed is enough; polish only if time remains.
7. **README + ARCHITECTURE.md** — write these as you go rather than at the end, since they're
   graded deliverables and the fastest thing to run out of time for.
8. **Demo video** — record last, once the loop is stable; keep it under 3 minutes and script it
   tightly around one clear before/after savings number.

**Cut in this order if needed (last cut first):** additional novel features (4.2, 4.4, 4.5,
4.6) → dashboard polish → unit tests/CI → everything else. Do not cut the safety clamp or the
reasoning trace — they're what separates this submission from a bare scripted loop.

---

## 7. Evaluation Criteria Mapping

| Judged Criterion | Where it's addressed |
|---|---|
| Reliability | Safety clamp (4.3), self-correcting error recovery (4.5), CI/tests (5.2) |
| Energy savings | Counterfactual look-ahead (4.2), carbon arbitrage (4.4), dashboard proof |
| Comfort | PMV-bounded reasoning, guardrail layer, comfort-delta metric in dashboard |
| AI autonomy | Full closed loop with zero human code intervention, ReAct agent, tool-only actions |
| Code quality | §5.1–5.2 checklist, typed/tested/linted/CI'd repo |
| Presentation | Explainable reasoning trace (4.1), clean dashboard, concise demo video |

---

*This document is intended as your working ARCHITECTURE.md draft and internal build plan —
refine the specifics (model choice, exact ECM catalog, DB schema) once you've confirmed local
compute constraints for running the LLM and EnergyPlus simultaneously.*
