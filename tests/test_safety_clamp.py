import pytest
from src.safety.guardrails import SafetyClamp
import os

def test_safety_clamp_bounds():
    os.environ["MAX_SETPOINT_C"] = "30.0"
    os.environ["MIN_SETPOINT_C"] = "15.0"
    
    clamp = SafetyClamp()
    
    # Test valid setpoint
    is_valid, reason, clamped = clamp.validate_setpoint(22.0, 23.0)
    assert is_valid == True
    assert clamped == 23.0
    
    # Test max bound exceeded
    is_valid, reason, clamped = clamp.validate_setpoint(29.0, 32.0)
    assert is_valid == False
    assert clamped == 30.0
    
    # Test min bound exceeded
    is_valid, reason, clamped = clamp.validate_setpoint(16.0, 10.0)
    assert is_valid == False
    assert clamped == 15.0
    
def test_safety_clamp_rate_of_change():
    clamp = SafetyClamp()
    
    # Rate of change is 2.0 max
    is_valid, reason, clamped = clamp.validate_setpoint(22.0, 26.0)
    assert is_valid == False
    assert clamped == 24.0 # 22.0 + 2.0
    
    is_valid, reason, clamped = clamp.validate_setpoint(25.0, 20.0)
    assert is_valid == False
    assert clamped == 23.0 # 25.0 - 2.0
