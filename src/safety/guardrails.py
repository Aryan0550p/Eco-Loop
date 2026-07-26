from typing import Dict, Any, Tuple
import os
import structlog

logger = structlog.get_logger()

class SafetyClamp:
    def __init__(self):
        # Strict hackathon bounds
        self.max_setpoint = 26.0
        self.min_setpoint = 20.0
        self.max_rate_of_change = 10.0  # max degrees C change per timestep

    def validate_action(self, ecm_id: str, current_state: Dict[str, Any], params: Dict[str, Any]) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Validates an ECM action. Returns: (is_valid, reason, params).
        If rejected, it does not clamp, it rejects the action entirely for the agent to retry.
        """
        if ecm_id == "set_thermostat":
            proposed_setpoint = params.get("cooling_setpoint_c")
            current_temp = current_state.get("temperature_c", 22.0)
            
            if proposed_setpoint is None:
                return False, "Missing cooling_setpoint_c parameter", params
                
            # Check absolute bounds
            if proposed_setpoint > self.max_setpoint:
                reason = f"Action rejected: setpoint {proposed_setpoint}°C exceeds maximum safe bound of {self.max_setpoint}°C (PMV violation risk)."
                logger.warning(reason)
                return False, reason, params
                
            if proposed_setpoint < self.min_setpoint:
                reason = f"Action rejected: setpoint {proposed_setpoint}°C is below minimum safe bound of {self.min_setpoint}°C (PMV violation risk)."
                logger.warning(reason)
                return False, reason, params
                
            # Check rate of change
            if abs(proposed_setpoint - current_temp) > self.max_rate_of_change:
                reason = f"Action rejected: delta from current temp ({current_temp}°C) to {proposed_setpoint}°C exceeds max rate of change ({self.max_rate_of_change}°C/step)."
                logger.warning(reason)
                return False, reason, params
            
            return True, "Valid action", params
            
        return True, "Action requires no validation", params
