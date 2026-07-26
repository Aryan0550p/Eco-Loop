import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { DollarSign, Leaf, Car, Trees } from 'lucide-react';

const Impact = () => {
  const [data, setData] = useState([]);
  const [selectedZone, setSelectedZone] = useState("Zone_1");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        const stateRes = await axios.get(`http://localhost:8000/api/state?zone_id=${selectedZone}`, { headers });
        
        // Process data for financial and carbon metrics
        const processedData = stateRes.data.data.reverse().map(d => {
          const baselineKwh = d.building_kwh * 1.15;
          const kwhSaved = Math.max(0, baselineKwh - d.building_kwh);
          
          // Mock Time-of-Use tariff: $0.15/kWh off-peak, $0.35/kWh peak (14:00 - 19:00)
          const hour = new Date(d.timestamp).getHours();
          const tariff = (hour >= 14 && hour < 19) ? 0.35 : 0.15;
          const costSaved = kwhSaved * tariff;
          
          // Carbon saved (kg CO2e) = kWh saved * (carbon intensity g/kWh) / 1000
          const carbonSaved = kwhSaved * (d.carbon_intensity / 1000);

          return {
            ...d,
            baseline_kwh: baselineKwh,
            kwh_saved: kwhSaved,
            tariff: tariff,
            cost_saved: costSaved,
            carbon_saved: carbonSaved
          };
        });
        
        setData(processedData);
      } catch (error) {
        console.error("Failed to fetch impact data", error);
      }
    };
    
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [selectedZone]);

  const totalCostSaved = data.reduce((sum, d) => sum + d.cost_saved, 0);
  const totalCarbonSaved = data.reduce((sum, d) => sum + d.carbon_saved, 0);
  const totalKwhSaved = data.reduce((sum, d) => sum + d.kwh_saved, 0);
  
  // Storytelling conversions
  const milesDrivenAvoided = (totalCarbonSaved / 0.400).toFixed(1); // Avg passenger car emits ~400g CO2 per mile
  const treesPlanted = (totalCarbonSaved / 21).toFixed(1); // Avg tree absorbs 21kg CO2 per year

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Financial & Carbon Impact</h1>
        <select 
          className="input-field" 
          style={{ width: '200px', cursor: 'pointer' }}
          value={selectedZone}
          onChange={(e) => setSelectedZone(e.target.value)}
        >
          <option value="Zone_1">Zone 1 (Standard Office)</option>
          <option value="Zone_2">Zone 2 (Server Room)</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        <div className="glass-card" style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <DollarSign color="#10b981" />
            <p className="label" style={{ margin: 0 }}>Total Cost Saved</p>
          </div>
          <h2 className="text-gradient" style={{ fontSize: '2.5rem', margin: 0 }}>${totalCostSaved.toFixed(2)}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Using Time-of-Use Tariff</p>
        </div>
        
        <div className="glass-card" style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Leaf color="#3b82f6" />
            <p className="label" style={{ margin: 0 }}>Carbon Avoided</p>
          </div>
          <h2 className="text-gradient-primary" style={{ fontSize: '2.5rem', margin: 0 }}>{totalCarbonSaved.toFixed(1)} <span style={{fontSize: '1.25rem'}}>kg CO₂e</span></h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Based on dynamic grid intensity</p>
        </div>
      </div>

      <div style={{ marginBottom: '2.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Storytelling Metrics</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <Car size={48} color="var(--accent-purple)" />
            <div>
              <h2 style={{ margin: 0 }}>{milesDrivenAvoided} miles</h2>
              <p className="label" style={{ margin: '0.25rem 0 0 0' }}>of driving avoided</p>
            </div>
          </div>
          <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <Trees size={48} color="var(--accent-green)" />
            <div>
              <h2 style={{ margin: 0 }}>{treesPlanted} trees</h2>
              <p className="label" style={{ margin: '0.25rem 0 0 0' }}>worth of CO₂ absorbed</p>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ height: '400px' }}>
        <h3 style={{ marginBottom: '1rem' }}>Cumulative Carbon & Financial Savings</h3>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
            <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
            <YAxis yAxisId="left" stroke="#10b981" />
            <YAxis yAxisId="right" orientation="right" stroke="#3b82f6" />
            <Tooltip contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
            <Legend verticalAlign="top" height={36}/>
            <Area yAxisId="left" type="monotone" dataKey="cost_saved" name="Cost Saved ($)" fill="#10b981" stroke="#10b981" fillOpacity={0.3} isAnimationActive={false} />
            <Area yAxisId="right" type="monotone" dataKey="carbon_saved" name="Carbon Avoided (kg CO₂)" fill="#3b82f6" stroke="#3b82f6" fillOpacity={0.3} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default Impact;
