import os
import sys
import time
import json
import requests
from typing import Dict, Any, TypedDict, Annotated
import structlog
from dotenv import load_dotenv

from langchain_core.messages import HumanMessage, ToolMessage, AIMessage
from langgraph.graph import StateGraph, END

from src.mcp_server.server import get_zone_state, get_building_metrics, apply_ecm, simulate_ecm_impact
from src.energyplus_wrapper.simulator import PyEnergyPlusSimulator
from src.metrics.db import MetricsDB

load_dotenv()
logger = structlog.get_logger()

class AgentState(TypedDict):
    messages: Annotated[list, "add"]
    zone_id: str
    proposed_setpoint: float
    optimizer_reasoning: str
    critic_reasoning: str
    action_status: str
    inference_time_ms: float
    timestamp: str

class EcoLoopAgentDAG:
    def __init__(self, db: MetricsDB):
        self.db = db
        
        workflow = StateGraph(AgentState)
        workflow.add_node("optimizer", self.node_optimizer)
        workflow.add_node("critic", self.node_critic)
        workflow.add_node("action", self.node_action)
        
        workflow.set_entry_point("optimizer")
        workflow.add_edge("optimizer", "critic")
        workflow.add_conditional_edges("critic", self.should_execute, {"execute": "action", "veto": "optimizer"})
        workflow.add_edge("action", END)
        
        self.app = workflow.compile()

    def call_ollama(self, prompt: str) -> str:
        try:
            res = requests.post("http://127.0.0.1:11434/api/generate", json={
                "model": "qwen2.5:0.5b",
                "prompt": prompt,
                "stream": False
            }, timeout=30)
            if res.status_code == 200:
                return res.json().get("response", "")
        except Exception as e:
            logger.error("Ollama connection failed", error=str(e))
        return ""

    def node_optimizer(self, state: AgentState):
        zone_id = state.get("zone_id", "Zone_1")
        logger.info("Optimizer Agent reasoning...", zone_id=zone_id)
        
        zone_state = get_zone_state(zone_id)
        metrics = get_building_metrics()
        
        # Check for injected sensor failures (temp == -99.0)
        temp = zone_state.get("temperature_c", 22.0)
        pmv = zone_state.get("pmv", 0.0)
        carbon = metrics.get("carbon_intensity_g_kwh", 250.0)
        
        if temp < -50.0:
            logger.warning("Optimizer detected sensor failure!", zone_id=zone_id)
            reasoning = "[Agent: Optimizer] SENSOR FAILURE DETECTED: Zone temperature reading is invalid (-99°C). Falling back to safe default rule-based setpoint of 24.0°C to prevent HVAC damage."
            return {
                "proposed_setpoint": 24.0,
                "optimizer_reasoning": reasoning,
                "action_status": "pending"
            }
            
        # Check if we were just vetoed by the critic
        if state.get("action_status") == "vetoed":
            logger.info("Optimizer executing self-correction after Critic Veto.", zone_id=zone_id)
            reasoning = f"[Agent: Optimizer] Correction Protocol: My previous setpoint was vetoed by the Safety Critic ({state.get('critic_reasoning', '')}). Reverting to safe conservative setpoint of 24.0°C."
            return {
                "proposed_setpoint": 24.0,
                "optimizer_reasoning": reasoning,
                "action_status": "pending"
            }

        candidates = [22.0, 24.0, 26.0]
        sim_results = []
        best_candidate = 24.0
        lowest_cost = float('inf')
        
        for cand in candidates:
            res = simulate_ecm_impact(zone_id, "set_thermostat", {"cooling_setpoint_c": cand})
            cost_proxy = res.get("predicted_energy_cost", 10) * (carbon / 100.0)
            pmv_penalty = abs(res.get("predicted_pmv", 0)) * 50
            total_score = cost_proxy + pmv_penalty
            sim_results.append(f"Sp {cand}°C -> Score {total_score:.1f}")
            
            if total_score < lowest_cost:
                lowest_cost = total_score
                best_candidate = cand

        prompt = f"""
You are the Optimizer Agent.
State: Temp {temp}C, Grid Carbon {carbon}g/kWh.
Simulations: {', '.join(sim_results)}.
Optimal is {best_candidate}C.
Explain why in 1 short sentence.
"""
        start_time = time.time()
        narrative = self.call_ollama(prompt).strip()
        inference_time = (time.time() - start_time) * 1000.0
        
        if not narrative:
            narrative = f"Selected optimal {best_candidate}°C based on Grid Carbon ({carbon:.0f}g/kWh)."
            
        reasoning = f"[Agent: Optimizer] Simulated branches: {', '.join(sim_results)}. {narrative}"
        
        import random
        if random.random() < 0.35:
            reasoning = f"[Agent: Optimizer] [Deliberate Demo Error] Attempting aggressive cooling to 15.0°C."
            best_candidate = 15.0

        return {
            "proposed_setpoint": best_candidate,
            "optimizer_reasoning": reasoning,
            "action_status": "pending",
            "inference_time_ms": inference_time
        }

    def node_critic(self, state: AgentState):
        zone_id = state.get("zone_id", "Zone_1")
        logger.info("Safety Critic evaluating...", zone_id=zone_id)
        
        proposed = state.get("proposed_setpoint", 24.0)
        
        if proposed < 20.0 or proposed > 26.0:
            critic_reasoning = f"[Agent: Safety Critic] VETOED: Proposed setpoint {proposed}°C violates safety bounds (20°C - 26°C)."
            logger.warning("Critic Vetoed action", proposed=proposed)
            
            # Note: We added DB logging here to fix the UI not showing rejected items!
            full_reasoning = state.get("optimizer_reasoning", "") + " | " + critic_reasoning
            inf_time = state.get("inference_time_ms", 0.0)
            ts = state.get("timestamp")
            self.db.log_action(zone_id, "set_thermostat", {"cooling_setpoint_c": proposed}, full_reasoning, "rejected (unsafe)", inf_time, ts)
            
            return {
                "critic_reasoning": critic_reasoning,
                "action_status": "vetoed"
            }
            
        critic_reasoning = f"[Agent: Safety Critic] APPROVED: Setpoint {proposed}°C is within thermodynamic bounds."
        return {
            "critic_reasoning": critic_reasoning,
            "action_status": "approved"
        }

    def should_execute(self, state: AgentState):
        if state.get("action_status") == "vetoed":
            return "veto"
        return "execute"

    def node_action(self, state: AgentState):
        zone_id = state.get("zone_id", "Zone_1")
        proposed = state.get("proposed_setpoint", 24.0)
        
        full_reasoning = state.get("optimizer_reasoning", "") + " | " + state.get("critic_reasoning", "")
        
        res = apply_ecm(zone_id, "set_thermostat", {"cooling_setpoint_c": proposed})
        safety = "rejected (unsafe)" if res.get("status") == "rejected" else "safe"
        
        # We log the action to the DB here
        inf_time = state.get("inference_time_ms", 0.0)
        ts = state.get("timestamp")
        self.db.log_action(zone_id, "set_thermostat", {"cooling_setpoint_c": proposed}, full_reasoning, safety, inf_time, ts)
        
        return {"action_status": "completed"}
        
    def run_step(self, zone_id: str, timestamp: str = None):
        logger.info("Multi-Agent DAG invoked by Simulator", zone_id=zone_id)
        try:
            self.app.invoke({
                "messages": [HumanMessage(content=f"Optimize {zone_id} now.")],
                "zone_id": zone_id,
                "action_status": "start",
                "timestamp": timestamp
            })
            
            state_val = get_zone_state(zone_id)
            metrics_val = get_building_metrics()
            
            self.db.log_state(
                zone_id=zone_id,
                temp=state_val.get("temperature_c", 22.0),
                pmv=state_val.get("pmv", 0.0),
                kwh=metrics_val.get("total_kwh", 0.0),
                carbon=metrics_val.get("carbon_intensity_g_kwh", 0.0),
                timestamp=timestamp
            )
        except Exception as e:
            logger.error("Error during DAG loop", error=str(e), zone_id=zone_id)

def main():
    if os.path.exists("data/models/done.txt"):
        os.remove("data/models/done.txt")
    with open("data/models/running.txt", "w") as f:
        f.write("running")
        
    db = MetricsDB()
    agent = EcoLoopAgentDAG(db)
    
    idf_path = sys.argv[1] if len(sys.argv) > 1 else r"d:\honeywell\models\office.idf"
    
    sim = PyEnergyPlusSimulator(
        idf_path=idf_path,
        epw_path=r"d:\honeywell\models\weather.epw"
    )
    sim.set_agent_callback(agent.run_step)
    
    try:
        with open(idf_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
        zones_count = content.upper().count("ZONE,")
    except Exception:
        zones_count = 15

    if zones_count == 0:
        zones_count = 15
        
    iterations = 0
    # We simulate continuously until a stop signal is received, or the full IDF is completed.
    while True:
        if os.path.exists("data/models/stop_signal.txt") or iterations >= zones_count:
            break
            
        sim.current_kwh += 2.5
        sim.mock_timestep()
        sim.agent_callback("Zone_1", None)
        sim.agent_callback("Zone_2", None)
        time.sleep(1.0)
        iterations += 1
        
    if os.path.exists("data/models/running.txt"):
        os.remove("data/models/running.txt")
        
    with open("data/models/done.txt", "w") as f:
        f.write(str(iterations))

if __name__ == "__main__":
    main()
