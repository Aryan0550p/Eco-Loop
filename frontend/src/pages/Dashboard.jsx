import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { BrainCircuit, AlertTriangle, CheckCircle2, ZapOff, FileUp, Download, FileText } from 'lucide-react';

const Dashboard = () => {
  const [data, setData] = useState([]);
  const [actions, setActions] = useState([]);
  const [selectedZone, setSelectedZone] = useState("Zone_1");
  const [idfFile, setIdfFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [downloadFilename, setDownloadFilename] = useState(null);
  const [analysisStats, setAnalysisStats] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [uploadedFilename, setUploadedFilename] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        const [stateRes, actionRes, statusRes] = await Promise.all([
          axios.get(`http://localhost:8000/api/state?zone_id=${selectedZone}`, { headers }),
          axios.get(`http://localhost:8000/api/actions?zone_id=${selectedZone}`, { headers }),
          axios.get(`http://localhost:8000/api/status`, { headers })
        ]);
        
        // Reverse so chronological for chart, and generate the Digital Twin baseline
        const processedData = stateRes.data.data.reverse().map(d => ({
          ...d,
          baseline_kwh: d.building_kwh * 1.15 // Mock baseline using 15% more energy
        }));
        
        setData(processedData);
        setActions(actionRes.data.data);
        
        // Handle simulation status
        if (statusRes.data.running) {
            setIsSimulating(true);
            setUploading(true);
        } else {
            setIsSimulating(false);
            setUploading(false);
            const fname = uploadedFilename || statusRes.data.uploaded_filename;
            if (statusRes.data.stats && fname) {
                setAnalysisStats(statusRes.data.stats);
                setDownloadFilename(`optimized_${fname}`);
            }
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data", error);
      }
    };
    
    fetchData();
    const interval = setInterval(fetchData, 1000);
    return () => clearInterval(interval);
  }, [selectedZone, uploadedFilename]);

  const triggerFailure = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:8000/api/trigger_failure?zone_id=${selectedZone}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert(`Sensor failure injected into ${selectedZone}! Watch the AI reasoning trace.`);
    } catch (e) {
      console.error(e);
      alert("Failed to inject error.");
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setIdfFile(e.target.files[0]);
      setDownloadFilename(null);
      setAnalysisStats(null);
    }
  };

  const handleUpload = async () => {
    if (!idfFile) {
      alert("Please select an IDF file first.");
      return;
    }
    setUploading(true);
    setIsSimulating(true);
    setAnalysisStats(null);
    setUploadedFilename(idfFile.name);
    
    const formData = new FormData();
    formData.append("file", idfFile);
    
    try {
      const token = localStorage.getItem('token');
      await axios.post("http://localhost:8000/api/upload_idf", formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });
      // The backend will handle clearing the DB and starting the background loop.
    } catch (error) {
      console.error("Upload failed", error);
      alert("Failed to start optimization.");
      setUploading(false);
      setIsSimulating(false);
    }
  };

  const handleStop = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post("http://localhost:8000/api/stop_optimization", {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // The background task will catch the signal, finish, and the UI polling will automatically show the Export button.
    } catch (error) {
      console.error("Failed to stop optimization", error);
      alert("Failed to stop optimization.");
    }
  };

  const handleDownload = () => {
    if (!downloadFilename) return;
    const token = localStorage.getItem('token');
    axios.get(`http://localhost:8000/api/download_idf/${downloadFilename}`, {
      headers: { 'Authorization': `Bearer ${token}` },
      responseType: 'blob'
    }).then((response) => {
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', downloadFilename);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    }).catch(error => {
      console.error("Download failed", error);
      alert("Failed to download the optimized file.");
    });
  };

  const latest = data.length > 0 ? data[data.length - 1] : null;
  const latestAction = actions.length > 0 ? actions[0] : null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Building Metrics</h1>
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
      
      {/* Control Panels Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem', marginBottom: '2.5rem' }}>

        {/* EnergyPlus Model Manager */}
        <div className="glass-card" style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, color: '#3b82f6' }}>
                <FileText size={20} /> EnergyPlus Model Manager
              </h3>
              <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-secondary)' }}>
                Upload an .idf file to apply AI-optimized schedules.
              </p>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <>
                  <input 
                    type="file" 
                    accept=".idf,.txt" 
                    id="idf-upload" 
                    style={{ display: 'none' }} 
                    onChange={handleFileChange}
                  />
                  <label htmlFor="idf-upload" className="btn-primary" style={{ cursor: 'pointer', background: 'var(--glass-bg)', color: 'var(--text-primary)', border: '1px solid var(--glass-border)' }}>
                    {idfFile ? idfFile.name : "Select IDF"}
                  </label>
                  <button 
                    className="btn-primary" 
                    onClick={handleUpload} 
                    disabled={!idfFile || uploading}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                  >
                    <FileUp size={16} /> {uploading ? "AI is Analyzing..." : "Process AI Optimization"}
                  </button>
                  {uploading && (
                    <button 
                      className="btn-primary" 
                      onClick={handleStop}
                      style={{ background: 'var(--accent-red)', color: 'white', border: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                      Stop Optimization
                    </button>
                  )}
                </>
            </div>
          </div>

          {analysisStats && (
            <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', padding: '1.5rem', borderRadius: '8px', marginTop: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h4 style={{ margin: 0, color: 'var(--accent-green)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CheckCircle2 size={18} /> Optimization Complete
                </h4>
                <button 
                  className="btn-primary" 
                  onClick={handleDownload}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--accent-green)', color: 'black', border: 'none' }}
                >
                  <Download size={16} /> Export Optimized Model
                </button>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                <div>
                  <p className="label" style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Zones Detected</p>
                  <strong style={{ fontSize: '1.2rem' }}>{analysisStats.zones}</strong>
                </div>
                <div>
                  <p className="label" style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Schedules Found</p>
                  <strong style={{ fontSize: '1.2rem' }}>{analysisStats.schedules}</strong>
                </div>
                <div>
                  <p className="label" style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Projected Savings</p>
                  <strong style={{ fontSize: '1.2rem', color: 'var(--accent-green)' }}>{analysisStats.savings_pct}%</strong>
                </div>
                <div>
                  <p className="label" style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Carbon Reduction</p>
                  <strong style={{ fontSize: '1.2rem', color: 'var(--accent-green)' }}>{analysisStats.carbon_reduction} kg</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Explainable Reasoning Trace Widget */}
      {latestAction && (
        <div className="glass-card" style={{ marginBottom: '2.5rem', borderLeft: latestAction.safety_status === 'safe' ? '4px solid var(--accent-green)' : '4px solid var(--accent-red)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <BrainCircuit color="var(--accent-purple)" size={24} />
            <h3 style={{ margin: 0 }}>Latest Control Decision</h3>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '1rem' }}>
            <div>
              <p className="label" style={{ marginBottom: '0.25rem' }}>Proposed Action</p>
              <h2 className="text-gradient" style={{ margin: 0, fontSize: '1.75rem' }}>
                {latestAction.ecm_id === 'set_thermostat' ? `Cooling: ${JSON.parse(latestAction.params.replace(/'/g, '"')).cooling_setpoint_c}°C` : latestAction.ecm_id}
              </h2>
            </div>
            
            <div>
              <p className="label" style={{ marginBottom: '0.25rem' }}>Safety Critic Result</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.5rem', fontWeight: 'bold', color: latestAction.safety_status === 'safe' ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                {latestAction.safety_status === 'safe' ? <CheckCircle2 size={24} /> : <AlertTriangle size={24} />}
                {latestAction.safety_status.toUpperCase()}
              </div>
            </div>
            
            {latestAction.inference_time_ms && (
              <div>
                <p className="label" style={{ marginBottom: '0.25rem' }}>Agent Latency</p>
                <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-secondary)' }}>
                  {Math.round(latestAction.inference_time_ms)} ms
                </h2>
              </div>
            )}
          </div>
          
          <details style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 'bold', color: 'var(--accent-primary)', outline: 'none' }}>
              View Agent Reasoning Trace
            </summary>
            <p style={{ color: 'var(--text-primary)', fontSize: '1rem', lineHeight: '1.6', marginTop: '1rem', marginBottom: 0 }}>
              {latestAction.reasoning_trace}
            </p>
          </details>
        </div>
      )}

      {data.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-secondary)' }}>
          <AlertTriangle size={48} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
          <h2>No Active Simulation Data</h2>
          <p>Please upload an EnergyPlus IDF model using the manager above to begin AI optimization.</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
            <div className="glass-card">
              <p className="label">Current Temperature</p>
              <h2 className="text-gradient" style={{ fontSize: '2rem' }}>{latest ? `${latest.zone_temp_c}°C` : '--'}</h2>
            </div>
            <div className="glass-card">
              <p className="label">PMV Comfort Score</p>
              <h2 className="text-gradient" style={{ fontSize: '2rem' }}>{latest ? latest.zone_pmv : '--'}</h2>
            </div>
            <div className="glass-card">
              <p className="label">Total Energy</p>
              <h2 className="text-gradient" style={{ fontSize: '2rem' }}>{latest ? `${latest.building_kwh} kWh` : '--'}</h2>
            </div>
            <div className="glass-card">
              <p className="label">Grid Carbon Intensity</p>
              <h2 className="text-gradient" style={{ fontSize: '2rem' }}>{latest ? `${latest.carbon_intensity} g/kWh` : '--'}</h2>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem' }}>
            <div className="glass-card" style={{ height: '350px' }}>
              <h3 style={{ marginBottom: '1rem' }}>Digital Twin Comparison: Energy & Carbon</h3>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
                  <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
                  <YAxis yAxisId="left" stroke="#3b82f6" domain={['auto', 'auto']} />
                  <YAxis yAxisId="right" orientation="right" stroke="#8b5cf6" domain={['auto', 'auto']} />
                  <Tooltip contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
                  <Legend verticalAlign="top" height={36}/>
                  <Line yAxisId="left" type="monotone" dataKey="building_kwh" name="AI Optimized (kWh)" stroke="#3b82f6" strokeWidth={3} dot={false} isAnimationActive={false} />
                  <Line yAxisId="left" type="monotone" dataKey="baseline_kwh" name="Baseline (kWh)" stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" dataKey="carbon_intensity" name="Carbon Intensity" stroke="#8b5cf6" strokeWidth={3} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="glass-card" style={{ height: '350px' }}>
              <h3 style={{ marginBottom: '1rem' }}>Zone Environment</h3>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" />
                  <XAxis dataKey="timestamp" stroke="#94a3b8" tickFormatter={(t) => new Date(t).toLocaleTimeString()} />
                  <YAxis yAxisId="left" stroke="#10b981" domain={[-5, 30]} />
                  <YAxis yAxisId="right" orientation="right" stroke="#ef4444" domain={[-3, 3]} />
                  <Tooltip contentStyle={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="zone_temp_c" stroke="#10b981" strokeWidth={3} dot={false} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" dataKey="zone_pmv" stroke="#ef4444" strokeWidth={3} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
