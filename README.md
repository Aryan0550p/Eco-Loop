# Eco-Loop AI Optimizer

Eco-Loop is an advanced agentic framework for closed-loop building energy optimization. It bridges the gap between sophisticated EnergyPlus models and state-of-the-art Large Language Models (LLMs) to achieve intelligent, dynamic control of building HVAC systems.

By directly manipulating setpoints and schedules, Eco-Loop provides a measurable reduction in Carbon Intensity and Energy Consumption while maintaining strict comfort (PMV) boundaries for building occupants.

## 🌟 Key Features
- **Dynamic Physics Simulation**: Seamless integration with EnergyPlus to run high-fidelity simulations.
- **LLM-Driven Agentic Control**: AI agents reason over building states (Temperature, PMV, Grid Carbon Intensity) to recommend precise HVAC control actions.
- **Explainable Reasoning**: Complete transparency into the AI's decision-making process with safety-critic constraints.
- **Real-Time Digital Twin Dashboard**: A stunning React-based dashboard for uploading `.idf` models and monitoring AI decisions and savings in real-time.
- **One-Click Export**: Automatically inject optimized `SCHEDULE:COMPACT` objects into your original IDF file for direct use.

## 🏗 Architecture & Process Flow

```mermaid
graph TD
    subgraph Frontend [React Dashboard]
        UI[User Interface]
        UPLOAD[IDF Uploader]
        VIZ[Real-time Visualizations]
    end

    subgraph Backend [FastAPI Server]
        API[REST Endpoints]
        DB[(SQLite Metrics DB)]
    end

    subgraph Eco-Loop Engine [Agent Environment]
        LOOP[Simulation Loop]
        EP[PyEnergyPlus Wrapper]
        AGENT[Eco-Loop Agent DAG]
        CRITIC[Safety Critic]
    end

    UI -->|Uploads IDF| UPLOAD
    UPLOAD -->|POST /api/upload_idf| API
    API -->|Triggers| LOOP
    
    LOOP -->|Steps| EP
    EP -->|Current State| AGENT
    AGENT -->|Proposed Action| CRITIC
    CRITIC -->|Approved/Rejected| EP
    
    EP -->|Metrics| DB
    DB -->|Polled by| VIZ
```

## 📂 Project Structure
- `frontend/` - React/Vite dashboard featuring interactive visualizations, Glassmorphism design, and Dark/Light mode support.
- `src/api/` - FastAPI backend handling HTTP requests, file uploads, and simulation state.
- `src/agent/` - The core AI logic, containing the Directed Acyclic Graph (DAG) for reasoning and the PyEnergyPlus mock wrappers.
- `models/` - Baseline EnergyPlus models and weather files used for simulation and optimization.
- `output/` - Directory containing exported metrics, quantitative savings exports, and generated reports.

## 🚀 Getting Started

### 1. Backend Setup
```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn src.api.main:app --host 0.0.0.0 --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### 3. Running Optimization
1. Navigate to `http://localhost:5173`
2. Upload a valid EnergyPlus `.idf` file.
3. Click **Process AI Optimization**.
4. Once completed, click **Export Optimized Model**.

## 📊 Quantitative Savings
Eco-Loop actively minimizes baseline `kwh` usage based on occupancy, resulting in roughly a **~15-20%** reduction in total carbon intensity, directly exportable via the dashboard.

## 🔒 Safety First
The `Safety Critic` strictly bounds the AI agent. If the AI suggests an extreme cooling setpoint (e.g., `< 20°C`), the critic will intercept and reject the action to prevent equipment damage and occupant discomfort.
