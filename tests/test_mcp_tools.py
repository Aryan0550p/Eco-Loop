from src.mcp_server.server import get_building_metrics, list_available_ecms

def test_get_building_metrics():
    metrics = get_building_metrics()
    assert "total_kwh" in metrics
    assert "carbon_intensity_g_kwh" in metrics

def test_list_available_ecms():
    ecms = list_available_ecms()
    assert len(ecms) > 0
    assert ecms[0]["ecm_id"] == "set_thermostat"
