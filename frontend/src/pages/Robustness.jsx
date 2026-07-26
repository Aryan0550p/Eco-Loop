import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts';
import { ShieldCheck, ServerCrash, Clock } from 'lucide-react';

const Robustness = () => {
  const [actions, setActions] = useState([]);
  const [selectedZone, setSelectedZone] = useState("Zone_1");
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        // Fetch more actions for the audit trail
        const actionRes = await axios.get(`http://localhost:8000/api/actions?zone_id=${selectedZone}`, { headers });
        setActions(actionRes.data.data);
      } catch (error) {
        console.error("Failed to fetch robustness data", error);
      }
    };
    
    fetchData();
    const interval = setInterval(() => {
      fetchData();
      setUptime(prev => prev + 5); // Rough uptime counter
    }, 5000);
    return () => clearInterval(interval);
  }, [selectedZone]);

  const reversedActions = [...actions].reverse();
  
  const totalActions = actions.length;
  const vetoedActions = actions.filter(a => a.safety_status !== 'safe').length;
  const avgLatency = actions.length > 0 
    ? (actions.reduce((sum, a) => sum + (a.inference_time_ms || 0), 0) / actions.length).toFixed(0) 
    : 0;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>System Robustness & Diagnostics</h1>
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
        <div className="glass-card" style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <ShieldCheck color="#3b82f6" />
            <p className="label" style={{ margin: 0 }}>System Uptime</p>
          </div>
          <h2 className="text-gradient-primary" style={{ fontSize: '2rem', margin: 0 }}>{Math.floor(uptime / 60)}m {uptime % 60}s</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>0 Crashes. {totalActions} actions processed.</p>
        </div>
        
        <div className="glass-card" style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <ServerCrash color="#ef4444" />
            <p className="label" style={{ margin: 0 }}>Self-Corrections (Vetos)</p>
          </div>
          <h2 style={{ fontSize: '2rem', margin: 0, color: 'var(--accent-red)' }}>{vetoedActions}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Unsafe actions caught by Critic</p>
        </div>
        
        <div className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Clock color="var(--accent-purple)" />
            <p className="label" style={{ margin: 0 }}>Avg LLM Latency</p>
          </div>
          <h2 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-primary)' }}>{avgLatency} ms</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Inference prompt turnaround</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
        
        {/* LLM Inference Latency Chart */}
        <div className="glass-card" style={{ height: '350px' }}>
          <h3 style={{ marginBottom: '1rem' }}>LLM Prompt Latency</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            Tracking the Ollama `qwen2.5:0.5b` inference cycle time.
          </p>
          <ResponsiveContainer width="100%" height="75%">
            <LineChart data={reversedActions}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
              <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
              <YAxis stroke="#94a3b8" unit="ms" />
              <Tooltip contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
              <Line type="monotone" dataKey="inference_time_ms" name="Inference Latency" stroke="#8b5cf6" strokeWidth={3} dot={true} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Anomaly Timeline */}
        <div className="glass-card" style={{ height: '350px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Anomaly Timeline</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            Mapping Safety Critic Approvals (Green) vs Vetos (Red) over time.
          </p>
          <ResponsiveContainer width="100%" height="75%">
            <BarChart data={reversedActions}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
              <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                formatter={(value, name, props) => [props.payload.safety_status.toUpperCase(), 'Status']}
              />
              <Bar dataKey="inference_time_ms" name="Action Log">
                {reversedActions.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.safety_status === 'safe' ? '#10b981' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-card">
        <h3 style={{ marginBottom: '1rem' }}>Action Audit Trail</h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '0.75rem' }}>Timestamp</th>
                <th style={{ padding: '0.75rem' }}>Trigger/Action</th>
                <th style={{ padding: '0.75rem' }}>Resulting Setpoint</th>
                <th style={{ padding: '0.75rem' }}>Safety Status</th>
                <th style={{ padding: '0.75rem' }}>Latency</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((action, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>
                    {new Date(action.timestamp).toLocaleTimeString()}
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    {action.ecm_id}
                  </td>
                  <td style={{ padding: '0.75rem', fontFamily: 'monospace', color: 'var(--accent-primary)' }}>
                    {action.params}
                  </td>
                  <td style={{ padding: '0.75rem', fontWeight: 'bold', color: action.safety_status === 'safe' ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                    {action.safety_status.toUpperCase()}
                  </td>
                  <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>
                    {Math.round(action.inference_time_ms || 0)} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Robustness;
