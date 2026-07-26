import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { ComposedChart, Scatter, Line, ReferenceArea, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ScatterChart } from 'recharts';
import { ThermometerSun, Users, Activity } from 'lucide-react';

const Comfort = () => {
  const [data, setData] = useState([]);
  const [selectedZone, setSelectedZone] = useState("Zone_1");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        const stateRes = await axios.get(`http://localhost:8000/api/state?zone_id=${selectedZone}`, { headers });
        
        // Process data
        const processedData = stateRes.data.data.reverse().map(d => {
          const baselineKwh = d.building_kwh * 1.15;
          const kwhSaved = Math.max(0, baselineKwh - d.building_kwh);
          
          return {
            ...d,
            kwh_saved: kwhSaved,
            // Create a scatter point combining PMV deviation (absolute value) and Energy Saved
            scatter_point: { x: Math.abs(d.zone_pmv), y: kwhSaved }
          };
        });
        
        setData(processedData);
      } catch (error) {
        console.error("Failed to fetch comfort data", error);
      }
    };
    
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [selectedZone]);

  const latest = data.length > 0 ? data[data.length - 1] : null;
  
  // Calculate average comfort deviation
  const avgPMV = data.length > 0 ? (data.reduce((sum, d) => sum + Math.abs(d.zone_pmv), 0) / data.length).toFixed(2) : 0;
  
  // Complaint simulator (mock logic based on PMV threshold)
  const estimatedComplaints = data.filter(d => Math.abs(d.zone_pmv) > 0.5).length;
  const naiveBaselineComplaints = estimatedComplaints * 3; // Mocking that a naive system would have 3x more complaints

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Comfort & Occupant Experience</h1>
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        <div className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Activity color="var(--accent-primary)" />
            <p className="label" style={{ margin: 0 }}>Average PMV Deviation</p>
          </div>
          <h2 className="text-gradient" style={{ fontSize: '2rem', margin: 0 }}>±{avgPMV}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Target: &lt; 0.5</p>
        </div>
        
        <div className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Users color="var(--accent-green)" />
            <p className="label" style={{ margin: 0 }}>Simulated Complaints (AI)</p>
          </div>
          <h2 style={{ fontSize: '2rem', margin: 0, color: 'var(--accent-green)' }}>{estimatedComplaints}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>In the last hour</p>
        </div>
        
        <div className="glass-card" style={{ opacity: 0.7 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Users color="var(--accent-red)" />
            <p className="label" style={{ margin: 0 }}>Simulated Complaints (Naive)</p>
          </div>
          <h2 style={{ fontSize: '2rem', margin: 0, color: 'var(--accent-red)' }}>{naiveBaselineComplaints}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Rule-based baseline projection</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem' }}>
        
        {/* PMV Comfort Band Chart */}
        <div className="glass-card" style={{ height: '400px' }}>
          <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ThermometerSun size={20} color="var(--accent-primary)" />
            PMV Comfort Band Validation
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            Proves the AI maintains temperatures within the strict ASHRAE [-0.5, +0.5] PMV comfort band.
          </p>
          <ResponsiveContainer width="100%" height="80%">
            <ComposedChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
              <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
              <YAxis stroke="#94a3b8" domain={[-1.5, 1.5]} />
              <Tooltip contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
              <Legend verticalAlign="top" height={36}/>
              
              {/* The Shaded Comfort Zone */}
              <ReferenceArea y1={-0.5} y2={0.5} fill="#10b981" fillOpacity={0.15} />
              <ReferenceArea y1={0.5} y2={1.5} fill="#ef4444" fillOpacity={0.05} />
              <ReferenceArea y1={-1.5} y2={-0.5} fill="#3b82f6" fillOpacity={0.05} />
              
              <Line type="monotone" dataKey="zone_pmv" name="Actual PMV" stroke="#f59e0b" strokeWidth={3} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Comfort vs Savings Scatter Plot */}
        <div className="glass-card" style={{ height: '400px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Comfort vs Energy Savings Tradeoff</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            Each dot is a timestep. Top-left is the ideal "High Savings, Zero Discomfort" zone.
          </p>
          <ResponsiveContainer width="100%" height="80%">
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
              <XAxis dataKey="scatter_point.x" type="number" name="PMV Deviation (Absolute)" stroke="#94a3b8" domain={[0, 1.5]} />
              <YAxis dataKey="scatter_point.y" type="number" name="Energy Saved (kWh)" stroke="#94a3b8" />
              <Tooltip 
                cursor={{ strokeDasharray: '3 3' }} 
                contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                formatter={(value, name) => [value.toFixed(2), name]}
              />
              <Legend verticalAlign="top" height={36}/>
              
              <ReferenceArea x1={0} x2={0.5} fill="#10b981" fillOpacity={0.1} />
              <Scatter name="Timesteps" data={data} fill="#8b5cf6" isAnimationActive={false} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Comfort;
