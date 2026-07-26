from mcp.server.fastmcp import FastMCP
from typing import Dict, Any, List
import structlog
from src.energyplus_wrapper.simulator import PyEnergyPlusSimulator
from src.safety.guardrails import SafetyClamp
import os
from dotenv import load_dotenv

load_dotenv()

# Global simulator instance
SIMULATOR = PyEnergyPlusSimulator(
    idf_path=r"d:\honeywell\models\office.idf",
    epw_path=r"d:\honeywell\models\weather.epw"
)
logger = structlog.get_logger()

# Initialize FastMCP Server
mcp = FastMCP("EcoLoop Building Agent")

# Initialize shared resources
SIMULATOR: PyEnergyPlusSimulator = None
SAFETY_CLAMP: SafetyClamp = None

def _ensure_init():
    global SIMULATOR, SAFETY_CLAMP
    if not SIMULATOR:
        SIMULATOR = PyEnergyPlusSimulator("", "")
        SAFETY_CLAMP = SafetyClamp()

def init_resources(idf_path: str, epw_path: str, energyplus_dir: str):
    global SIMULATOR, SAFETY_CLAMP
    SIMULATOR = PyEnergyPlusSimulator(idf_path, epw_path)
    SAFETY_CLAMP = SafetyClamp()
    logger.info("MCP server resources initialized")

@mcp.tool()
def get_zone_state(zone_id: str) -> Dict[str, Any]:
    """
    Get the current environmental state of a specific building zone.
    Returns temperature, humidity, occupancy, and Predicted Mean Vote (PMV) comfort score.
    """
    _ensure_init()
    if not SIMULATOR:
        return {"error": "Simulator not initialized"}
    return SIMULATOR.get_zone_state(zone_id)

@mcp.tool()
def get_building_metrics() -> Dict[str, Any]:
    """
    Get overall building metrics including total energy consumption (kWh) and carbon intensity.
    """
    _ensure_init()
    if not SIMULATOR:
        return {"error": "Simulator not initialized"}
    return SIMULATOR.get_building_metrics()

@mcp.tool()
def list_available_ecms() -> List[Dict[str, Any]]:
    """
    List the Energy Conservation Measures (ECMs) available for the agent to apply.
    """
    return [
        {
            "ecm_id": "set_thermostat",
            "description": "Adjust the cooling setpoint of a zone thermostat.",
            "params_schema": {
                "cooling_setpoint_c": "float (e.g. 24.5)"
            }
        }
    ]

@mcp.tool()
def simulate_ecm_impact(zone_id: str, ecm_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """
    Simulate the future impact of an ECM without actually applying it (What-If branching).
    Returns predicted temperature, PMV, and energy cost for the next 2 hours.
    """
    _ensure_init()
    if not SIMULATOR:
        return {"error": "Simulator not initialized"}
    return SIMULATOR.simulate_ecm_impact(zone_id, ecm_id, params)

@mcp.tool()
def apply_ecm(zone_id: str, ecm_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """
    Apply an Energy Conservation Measure. The action is validated against safety guardrails before execution.
    """
    _ensure_init()
    if not SIMULATOR or not SAFETY_CLAMP:
        return {"error": "Resources not initialized"}
        
    logger.info("Received ECM request from agent", zone_id=zone_id, ecm_id=ecm_id, params=params)
    
    # 1. Fetch current state context for validation
    current_state = SIMULATOR.get_zone_state(zone_id) 
    
    # 2. Run through safety clamp
    is_valid, reason, validated_params = SAFETY_CLAMP.validate_action(ecm_id, current_state, params)
    
    if not is_valid:
        logger.warning("Agent action rejected by safety clamp", reason=reason)
        return {
            "status": "rejected",
            "reason": reason,
            "original_params": params
        }
        
    # 3. Apply to simulator
    result = SIMULATOR.apply_ecm(zone_id, ecm_id, validated_params)
    
    # Add reasoning trace hook here later
    result["safety_note"] = reason
    return result

def run_server():
    # Load configuration
    idf = os.getenv("IDF_PATH", "models/baseline.idf")
    epw = os.getenv("EPW_PATH", os.getenv("ENERGYPLUS_WEATHER", ""))
    ep_dir = os.getenv("ENERGYPLUS_DIR", "")
    
    if epw and ep_dir:
        # Avoid crashing if files aren't physically present yet
        try:
            init_resources(idf, epw, ep_dir)
        except Exception as e:
            logger.warning("Failed to initialize resources, continuing for now.", error=str(e))
            
    logger.info("Starting MCP Server...")
    mcp.run()

if __name__ == "__main__":
    run_server()
