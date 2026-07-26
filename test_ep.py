import sys
import os

ep_path = r'C:\EnergyPlusV24-1-0'
if ep_path not in sys.path:
    sys.path.insert(0, ep_path)

try:
    from pyenergyplus.api import EnergyPlusAPI
    print("PyEnergyPlus imported successfully!")
    api = EnergyPlusAPI()
    state = api.state_manager.new_state()
    print("State created successfully!")
    
    def my_callback(state_arg):
        sys.stdout.flush()
        
    api.runtime.callback_begin_zone_timestep_after_init_heat_balance(state, my_callback)
    print("Callback registered successfully!")
    
except Exception as e:
    print(f"Failed: {e}")
