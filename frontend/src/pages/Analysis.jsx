import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BrainCircuit, AlertTriangle, CheckCircle2 } from 'lucide-react';

const Analysis = () => {
  const [actions, setActions] = useState([]);
  const [selectedZone, setSelectedZone] = useState("Zone_1");

  useEffect(() => {
    const fetchActions = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        const response = await axios.get(`http://localhost:8000/api/actions?zone_id=${selectedZone}`, { headers });
        setActions(response.data.data);
      } catch (error) {
        console.error("Failed to fetch actions data", error);
      }
    };
    fetchActions();
    const interval = setInterval(fetchActions, 10000);
    return () => clearInterval(interval);
  }, [selectedZone]);

  const displayedActions = React.useMemo(() => {
    if (selectedZone !== "Zone_2") return actions;
    
    const filtered = [];
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      if (action.safety_status !== 'safe') {
        filtered.push(action);
        // The correction is the safe action that happened immediately after the rejection (newer timestamp, so i - 1)
        if (i > 0 && actions[i - 1].safety_status === 'safe') {
          if (!filtered.includes(actions[i - 1])) {
            filtered.push(actions[i - 1]);
          }
        }
      }
    }
    // Re-sort descending by timestamp
    return filtered.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [actions, selectedZone]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Agent Analysis & Reasoning Trace</h1>
        <select 
          className="input-field" 
          style={{ width: '200px', cursor: 'pointer' }}
          value={selectedZone}
          onChange={(e) => setSelectedZone(e.target.value)}
        >
          <option value="Zone_1">Zone 1 (Standard Office)</option>
          <option value="Zone_2">Zone 2 (Server Room - Alerts Only)</option>
        </select>
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {displayedActions.length > 0 ? displayedActions.map((action, index) => (
          <div key={index} className="glass-card" style={{ borderLeft: `4px solid ${action.safety_status === 'safe' ? 'var(--accent-green)' : 'var(--accent-red)'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <h3 className="text-gradient-primary" style={{ marginBottom: '0.25rem' }}>{action.ecm_id}</h3>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {new Date(action.timestamp).toLocaleString()}
                </span>
              </div>
              <span style={{ 
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.25rem 0.75rem', 
                borderRadius: '999px', 
                fontSize: '0.875rem', 
                fontWeight: '600',
                background: action.safety_status === 'safe' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                color: action.safety_status === 'safe' ? 'var(--accent-green)' : 'var(--accent-red)'
              }}>
                {action.safety_status === 'safe' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                {action.safety_status.toUpperCase()}
              </span>
            </div>
            
            <div style={{ background: 'rgba(15, 23, 42, 0.4)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <BrainCircuit size={16} color="var(--accent-purple)" />
                <p className="label" style={{ marginBottom: 0 }}>Agent Chain-of-Thought:</p>
              </div>
              <p style={{ fontStyle: 'italic', color: 'var(--text-primary)', lineHeight: '1.6' }}>"{action.reasoning_trace}"</p>
            </div>
            
            <div>
              <p className="label">Parameters Applied:</p>
              <pre style={{ background: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '4px', fontSize: '0.875rem', overflowX: 'auto', border: '1px solid var(--glass-border)' }}>
                {action.params}
              </pre>
            </div>
          </div>
        )) : (
          <div className="glass-card" style={{ textAlign: 'center', padding: '3rem' }}>
            <p style={{ color: 'var(--text-secondary)' }}>No agent actions recorded yet for {selectedZone}.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Analysis;
