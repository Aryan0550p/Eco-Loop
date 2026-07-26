import React, { useState, useEffect, useCallback } from 'react';
import ReactFlow, { 
  Background, 
  Controls, 
  MiniMap, 
  useNodesState, 
  useEdgesState,
  MarkerType,
  Handle,
  Position
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Cpu, Activity, Zap, CheckCircle2 } from 'lucide-react';
import '../index.css';

// --- Custom Nodes ---

const glassNodeStyle = {
  background: 'rgba(15, 23, 42, 0.7)',
  backdropFilter: 'blur(10px)',
  border: '1px solid var(--glass-border)',
  borderRadius: '12px',
  padding: '1rem',
  minWidth: '220px',
  textAlign: 'center',
  color: 'var(--text-primary)',
  boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
};

const ObserveNode = ({ data }) => (
  <div style={{ ...glassNodeStyle, border: data.active ? '2px solid var(--accent-blue)' : '1px solid var(--glass-border)', boxShadow: data.active ? '0 0 15px rgba(56, 189, 248, 0.4)' : glassNodeStyle.boxShadow }}>
    <Handle type="source" position={Position.Bottom} style={{ background: '#555' }} />
    <Activity size={24} color={data.active ? 'var(--accent-blue)' : 'var(--text-secondary)'} style={{ marginBottom: '0.5rem' }} />
    <h3 style={{ fontSize: '1.1rem', margin: '0' }}>Observe (Entry)</h3>
    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '0' }}>Fetch Simulation State</p>
  </div>
);

const ReasonNode = ({ data }) => (
  <div style={{ ...glassNodeStyle, border: data.active ? '2px solid var(--accent-purple)' : '1px solid var(--glass-border)', boxShadow: data.active ? '0 0 15px rgba(168, 85, 247, 0.4)' : glassNodeStyle.boxShadow }}>
    <Handle type="target" position={Position.Top} style={{ background: '#555' }} />
    <Handle type="source" position={Position.Bottom} id="bottom" style={{ background: '#555' }} />
    <Handle type="source" position={Position.Right} id="right" style={{ background: '#555' }} />
    <Cpu size={24} color={data.active ? 'var(--accent-purple)' : 'var(--text-secondary)'} style={{ marginBottom: '0.5rem' }} />
    <h3 style={{ fontSize: '1.1rem', margin: '0' }}>Agent (Reasoner)</h3>
    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '0' }}>Analyze trade-offs</p>
  </div>
);

const ActionNode = ({ data }) => (
  <div style={{ ...glassNodeStyle, border: data.active ? '2px solid var(--accent-green)' : '1px solid var(--glass-border)', boxShadow: data.active ? '0 0 15px rgba(16, 185, 129, 0.4)' : glassNodeStyle.boxShadow }}>
    <Handle type="target" position={Position.Top} style={{ background: '#555' }} />
    <Handle type="source" position={Position.Left} style={{ background: '#555' }} />
    <Zap size={24} color={data.active ? 'var(--accent-green)' : 'var(--text-secondary)'} style={{ marginBottom: '0.5rem' }} />
    <h3 style={{ fontSize: '1.1rem', margin: '0' }}>Action</h3>
    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '0' }}>Validate & Apply ECM</p>
  </div>
);

const EndNode = ({ data }) => (
  <div style={{ ...glassNodeStyle, minWidth: '150px', border: data.active ? '2px solid #9ca3af' : '1px solid var(--glass-border)', boxShadow: data.active ? '0 0 15px rgba(156, 163, 175, 0.4)' : glassNodeStyle.boxShadow }}>
    <Handle type="target" position={Position.Left} style={{ background: '#555' }} />
    <CheckCircle2 size={24} color={data.active ? '#9ca3af' : 'var(--text-secondary)'} style={{ marginBottom: '0.5rem' }} />
    <h3 style={{ fontSize: '1.1rem', margin: '0' }}>END</h3>
    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '0' }}>Optimal state</p>
  </div>
);

const nodeTypes = {
  observe: ObserveNode,
  reason: ReasonNode,
  action: ActionNode,
  end: EndNode
};

// --- Initial Data ---

const initialNodes = [
  { id: '1', type: 'observe', position: { x: 250, y: 50 }, data: { active: false } },
  { id: '2', type: 'reason', position: { x: 250, y: 200 }, data: { active: false } },
  { id: '3', type: 'action', position: { x: 250, y: 380 }, data: { active: false } },
  { id: '4', type: 'end', position: { x: 550, y: 200 }, data: { active: false } },
];

const edgeLabelStyle = { fill: 'var(--text-primary)', fontSize: 12, fontWeight: 500 };
const edgeLabelBgStyle = { fill: 'rgba(15, 23, 42, 0.9)', stroke: 'var(--glass-border)', strokeWidth: 1 };

const initialEdges = [
  { 
    id: 'e1-2', source: '1', target: '2', 
    animated: true, 
    markerEnd: { type: MarkerType.ArrowClosed, color: '#9ca3af' },
    style: { stroke: '#9ca3af', strokeWidth: 2 }
  },
  { 
    id: 'e2-3', source: '2', target: '3', sourceHandle: 'bottom',
    label: 'action required',
    labelStyle: edgeLabelStyle,
    labelBgStyle: edgeLabelBgStyle,
    labelBgPadding: [8, 4],
    labelBgBorderRadius: 4,
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--accent-blue)' },
    style: { stroke: 'var(--accent-blue)', strokeWidth: 2 }
  },
  { 
    id: 'e2-4', source: '2', target: '4', sourceHandle: 'right',
    label: 'end (no action)',
    labelStyle: edgeLabelStyle,
    labelBgStyle: edgeLabelBgStyle,
    labelBgPadding: [8, 4],
    labelBgBorderRadius: 4,
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed, color: '#9ca3af' },
    style: { stroke: '#9ca3af', strokeWidth: 2 }
  },
  { 
    id: 'e3-2', source: '3', target: '2', sourceHandle: 'left',
    type: 'smoothstep',
    label: 'loop',
    labelStyle: edgeLabelStyle,
    labelBgStyle: edgeLabelBgStyle,
    labelBgPadding: [8, 4],
    labelBgBorderRadius: 4,
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--accent-green)' },
    style: { stroke: 'var(--accent-green)', strokeWidth: 2 },
    // Route the edge back up to the left of the nodes
    sourcePosition: Position.Left,
    targetPosition: Position.Left,
  },
];

const Dag = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [activeIndex, setActiveIndex] = useState(0);

  // Micro-animation logic to cycle through the DAG dynamically
  useEffect(() => {
    const cycleNodes = [0, 1, 2]; // observe, reason, action
    
    const cycle = () => {
      setActiveIndex(prev => {
        const next = (prev + 1) % cycleNodes.length;
        
        // Update node active states
        setNodes(nds => nds.map((node, i) => ({
          ...node,
          data: { ...node.data, active: (i === next) }
        })));
        
        return next;
      });
    };

    const intervalId = setInterval(cycle, 1500); // Shift every 1.5s
    return () => clearInterval(intervalId);
  }, [setNodes]);

  return (
    <div style={{ padding: '2rem', height: 'calc(100vh - 4rem)', display: 'flex', flexDirection: 'column' }}>
      <h1 style={{ marginBottom: '1rem' }}>LangGraph State Machine (DAG)</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', maxWidth: '800px' }}>
        Interactive visualization of the underlying LangGraph architecture. The Eco-Loop agent runs as a continuous state machine, evaluating trade-offs between thermal comfort and energy usage, then calling MCP tools to apply actions.
      </p>

      <div style={{ flex: 1, border: '1px solid var(--glass-border)', borderRadius: '16px', overflow: 'hidden', background: '#020617' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          attributionPosition="bottom-right"
        >
          <Background color="#1e293b" gap={16} size={2} />
          <Controls style={{ background: 'rgba(15, 23, 42, 0.8)', fill: 'white', border: '1px solid var(--glass-border)' }} />
        </ReactFlow>
      </div>
    </div>
  );
};

export default Dag;
