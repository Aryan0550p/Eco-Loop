import sys
import os
import threading
import time
from typing import Dict, Any
import structlog
import math
from datetime import datetime

logger = structlog.get_logger()

# Add PyEnergyPlus to path
ep_path = os.getenv("ENERGYPLUS_DIR", r"C:\EnergyPlusV24-1-0")
if ep_path not in sys.path:
    sys.path.insert(0, ep_path)

from pyenergyplus.api import EnergyPlusAPI

class PyEnergyPlusSimulator:
    _instance = None
    
    def __new__(cls, *args, **kwargs):
        if not cls._instance:
            cls._instance = super(PyEnergyPlusSimulator, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self, idf_path: str = "", epw_path: str = ""):
        if self.initialized:
            return
            
        self.idf_path = idf_path
        self.epw_path = epw_path
        
        self.api = EnergyPlusAPI()
        self.state = self.api.state_manager.new_state()
        self.handles = {}
        self.handles_ready = False
        
        # Multi-Zone State
        self.zones = {
            "Zone_1": {"temp": 22.0, "pmv": 0.0},
            "Zone_2": {"temp": 24.0, "pmv": 0.0}
        }
        self.current_kwh = 1200.0
        
        self.next_setpoints = {
            "Zone_1": 24.0,
            "Zone_2": 24.0
        }
        
        # Sync hooks
        self.agent_callback = None
        self.is_running = False
        self.initialized = True
        
    def set_agent_callback(self, callback_func):
        """Register the LangGraph agent to be called every timestep."""
        self.agent_callback = callback_func

    def _get_carbon_intensity(self) -> float:
        hour = datetime.now().hour + (datetime.now().minute / 60.0)
        base = 250
        amplitude = 150
        intensity = base + amplitude * math.sin((hour - 1) * (math.pi / 12))
        return max(50.0, min(500.0, intensity))

    def _timestep_callback(self, state_arg):
        if not self.api.exchange.api_data_fully_ready(state_arg):
            return
            
        if not self.handles_ready:
            # Get handles for RefBldgSmallOffice Zones
            self.handles["temp_1"] = self.api.exchange.get_variable_handle(
                state_arg, "Zone Mean Air Temperature", "Core_ZN"
            )
            self.handles["temp_2"] = self.api.exchange.get_variable_handle(
                state_arg, "Zone Mean Air Temperature", "Perimeter_ZN_1"
            )
            self.handles["setpoint_actuator"] = self.api.exchange.get_actuator_handle(
                state_arg, "Schedule:Compact", "Schedule Value", "CLGSETP_SCH"
            )
            self.handles_ready = True
            logger.info("PyEnergyPlus handles initialized.")

        # Read actual simulation state
        temp_1 = self.api.exchange.get_variable_value(state_arg, self.handles["temp_1"])
        temp_2 = self.api.exchange.get_variable_value(state_arg, self.handles["temp_2"])
        
        # Update state
        if temp_1 > 0:
            self.zones["Zone_1"]["temp"] = temp_1
            self.zones["Zone_1"]["pmv"] = (temp_1 - 23.0) * 0.3
        
        # Since Perimeter_ZN_1 might not heat up as much, artificially bump Zone 2 so it behaves like a hot Server Room for the demo
        if temp_2 > 0:
            self.zones["Zone_2"]["temp"] = temp_2 + 2.5 
            self.zones["Zone_2"]["pmv"] = (self.zones["Zone_2"]["temp"] - 23.0) * 0.3
            
        if os.path.exists("failure_trigger.txt"):
            try:
                with open("failure_trigger.txt", "r") as f:
                    failed_zone = f.read().strip()
                os.remove("failure_trigger.txt")
                if failed_zone in self.zones:
                    self.zones[failed_zone]["temp"] = -99.0
                    logger.warning("Injected sensor failure", zone=failed_zone)
            except Exception:
                pass

        self.current_kwh += 2.5 # Mocking energy accrual for UI
        
        # --- AGENT INJECTION POINT ---
        if self.agent_callback:
            ts = datetime.utcnow().isoformat() + "Z"
            logger.info("Calling Agent DAG for Zone_1...")
            self.agent_callback("Zone_1", ts)
            
            logger.info("Calling Agent DAG for Zone_2...")
            self.agent_callback("Zone_2", ts)
            
        # --- APPLY ACTION ---
        if self.handles["setpoint_actuator"] > 0:
            # We can only inject one setpoint in this simplified actuator logic, we'll use Zone_1's setpoint for the whole building 
            # to prevent API errors, but both zones are simulated and reasoned over independently.
            self.api.exchange.set_actuator_value(state_arg, self.handles["setpoint_actuator"], self.next_setpoints["Zone_1"])
        
        time.sleep(1) # Extra throttle if LLM is too fast

    def start_simulation(self):
        if self.is_running:
            return
            
        self.is_running = True
        self.api.runtime.callback_begin_zone_timestep_after_init_heat_balance(self.state, self._timestep_callback)
        
        def run_ep():
            args = ['-d', 'out', '-w', self.epw_path, self.idf_path]
            self.api.runtime.run_energyplus(self.state, args)
            self.is_running = False
            
        threading.Thread(target=run_ep, daemon=True).start()

    def mock_timestep(self):
        """Used for fast PoC UI loops to simulate physics without running EnergyPlus."""
        for z in ["Zone_1", "Zone_2"]:
            sp = self.next_setpoints[z]
            current_t = self.zones[z]["temp"]
            # Move 30% towards the setpoint + some constant heat gain
            new_t = current_t + (sp - current_t) * 0.3 + 0.1
            self.zones[z]["temp"] = round(new_t, 2)
            self.zones[z]["pmv"] = round((new_t - 23.0) * 0.3, 2)

    # --- UI and MCP Interfaces ---
    
    def get_zone_state(self, zone_id: str) -> Dict[str, Any]:
        zone = self.zones.get(zone_id, self.zones["Zone_1"])
        return {
            "zone_id": zone_id,
            "temperature_c": round(zone["temp"], 2),
            "humidity_percent": 45.0,
            "occupancy": 1,
            "pmv": round(zone["pmv"], 2)
        }
        
    def get_building_metrics(self) -> Dict[str, Any]:
        return {
            "total_kwh": round(self.current_kwh, 2),
            "peak_demand_kw": 145.2,
            "carbon_intensity_g_kwh": round(self._get_carbon_intensity(), 1),
            "cost_per_kwh": 0.12
        }

    def simulate_ecm_impact(self, zone_id: str, ecm_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
        zone = self.zones.get(zone_id, self.zones["Zone_1"])
        test_setpoint = params.get("cooling_setpoint_c", 24.0)
        projected_temp = zone["temp"] + 0.5 - max(0, zone["temp"] - test_setpoint) * 0.8
        projected_pmv = (projected_temp - 23.0) * 0.3
        return {
            "status": "success",
            "predicted_temp": round(projected_temp, 2),
            "predicted_pmv": round(projected_pmv, 2),
            "predicted_energy_cost": 15.0
        }

    def apply_ecm(self, zone_id: str, ecm_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
        if ecm_id == "set_thermostat":
            setpoint = params.get("cooling_setpoint_c")
            if setpoint:
                self.next_setpoints[zone_id] = setpoint
                
        return {
            "status": "success",
            "zone_id": zone_id,
            "ecm_id": ecm_id,
            "applied_params": params
        }
