import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  ExternalLink,
  Filter,
  GitBranch,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { NetworkEdgeData, NetworkNodeData } from '../types';

interface NetworkExplorerPageProps {
  initialAccountId?: string | null;
  onInspectAccount: (accountId: string) => void;
}

const AccountNode: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as unknown as NetworkNodeData;
  const riskColor =
    d.risk_score >= 60 ? '#ef4444' : d.risk_score >= 30 ? '#f59e0b' : '#10b981';

  return (
    <div
      className={`px-3 py-2 rounded-xl bg-[#0b1224]/95 border-2 transition-all shadow-lg min-w-[140px] ${
        selected ? 'ring-2 ring-cyan-400 scale-105' : ''
      } ${d.is_root ? 'shadow-cyan-500/25' : ''}`}
      style={{ borderColor: riskColor }}
    >
      <Handle type="target" position={Position.Left} className="!bg-cyan-400 !w-2 !h-2" />
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded text-white"
          style={{ backgroundColor: d.bank_color }}
        >
          {d.bank_id}
        </span>
        <span
          className="text-[10px] font-mono font-bold"
          style={{ color: riskColor }}
        >
          {d.risk_score.toFixed(0)}
        </span>
      </div>
      <div className="text-xs font-mono font-semibold text-white mt-1 truncate">
        {d.id}
      </div>
      <div className="text-[10px] text-slate-400 truncate">{d.holder_name}</div>
      {d.is_root && (
        <div className="text-[9px] uppercase tracking-wider text-cyan-400 font-semibold mt-0.5">
          Root Target
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-violet-400 !w-2 !h-2" />
    </div>
  );
};

const nodeTypes = { accountNode: AccountNode };

function layoutNodes(rawNodes: NetworkNodeData[]): Node[] {
  // Concentric / hop-based radial layout around root node
  const byHop: Record<number, NetworkNodeData[]> = {};
  rawNodes.forEach((n) => {
    const h = n.hop ?? 0;
    if (!byHop[h]) byHop[h] = [];
    byHop[h].push(n);
  });

  const laidOut: Node[] = [];
  const centerX = 480;
  const centerY = 300;

  Object.entries(byHop).forEach(([hopStr, list]) => {
    const hop = Number(hopStr);
    if (hop === 0) {
      list.forEach((n) => {
        laidOut.push({
          id: n.id,
          type: 'accountNode',
          position: { x: centerX, y: centerY },
          data: n as any,
        });
      });
    } else {
      const radius = hop * 270;
      list.forEach((n, idx) => {
        const angle = (2 * Math.PI * idx) / Math.max(1, list.length) - Math.PI / 2;
        laidOut.push({
          id: n.id,
          type: 'accountNode',
          position: {
            x: centerX + radius * Math.cos(angle),
            y: centerY + radius * Math.sin(angle),
          },
          data: n as any,
        });
      });
    }
  });

  return laidOut;
}

export const NetworkExplorerPage: React.FC<NetworkExplorerPageProps> = ({
  initialAccountId,
  onInspectAccount,
}) => {
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [searchInput, setSearchInput] = useState(initialAccountId || '');
  const [rootAccount, setRootAccount] = useState(initialAccountId || '');
  const [hops, setHops] = useState<2 | 3 | 4>(2);
  const [bankFilter, setBankFilter] = useState('ALL');
  const [hoursFilter, setHoursFilter] = useState(336);
  const [graphData, setGraphData] = useState<any>(null);
  const [selectedNode, setSelectedNode] = useState<NetworkNodeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    api.getNetworkScenarios().then((res) => {
      setScenarios(res.scenarios || []);
      if (!initialAccountId && res.scenarios?.length > 0) {
        const firstSeed = res.scenarios[0].seed_account;
        setRootAccount(firstSeed);
        setSearchInput(firstSeed);
      }
    });
  }, []);

  useEffect(() => {
    if (initialAccountId) {
      setRootAccount(initialAccountId);
      setSearchInput(initialAccountId);
    }
  }, [initialAccountId]);

  const loadNetwork = useCallback(async () => {
    if (!rootAccount) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getNetwork(rootAccount, hops, bankFilter, hoursFilter);
      setGraphData(res);
      const rfNodes = layoutNodes(res.nodes || []);
      setNodes(rfNodes);
      const rootObj = (res.nodes || []).find((n: NetworkNodeData) => n.is_root) || null;
      setSelectedNode(rootObj);
    } catch (err: any) {
      setError(err.message || 'Failed to load network graph');
    } finally {
      setLoading(false);
    }
  }, [rootAccount, hops, bankFilter, hoursFilter]);

  useEffect(() => {
    loadNetwork();
  }, [loadNetwork]);

  // Build React Flow edges, highlighting incoming/outgoing of selectedNode
  useEffect(() => {
    if (!graphData?.edges) return;
    const selId = selectedNode?.id;
    const rfEdges: Edge[] = (graphData.edges as NetworkEdgeData[]).map((e) => {
      const touchesSelected = selId ? e.source === selId || e.target === selId : true;
      const isIncoming = selId && e.target === selId;
      const isOutgoing = selId && e.source === selId;

      let stroke = e.is_suspicious ? '#ef4444' : '#334155';
      if (isIncoming) stroke = '#22d3ee';
      if (isOutgoing) stroke = e.is_suspicious ? '#ef4444' : '#a78bfa';

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        animated: e.is_suspicious || Boolean(selId && touchesSelected),
        label: `₹${Number(e.amount_inr).toLocaleString('en-IN')} (${e.latest_timestamp.slice(11, 16)})`,
        labelStyle: {
          fill: touchesSelected ? '#e2e8f0' : '#475569',
          fontSize: 10,
          fontFamily: 'monospace',
        },
        labelBgStyle: {
          fill: '#070b18',
          fillOpacity: 0.85,
        },
        style: {
          stroke,
          strokeWidth: e.is_suspicious ? 2.5 : touchesSelected ? 2 : 1,
          opacity: touchesSelected ? 1 : 0.25,
          strokeDasharray: e.is_suspicious ? '5 3' : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
        },
      };
    });
    setEdges(rfEdges);
  }, [graphData, selectedNode]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setRootAccount(searchInput.trim().toUpperCase());
    }
  };

  const connectedSuspicious = useMemo(() => {
    if (!graphData?.nodes) return [];
    return (graphData.nodes as NetworkNodeData[]).filter((n) => n.risk_score >= 60);
  }, [graphData]);

  return (
    <div className="space-y-4">
      {/* Top Controls & Predefined Scenarios */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-cyan-400" />
              Interactive Network Explorer
            </h1>
            <p className="text-xs text-slate-400">
              Multi-hop cross-bank transaction graph • Drag nodes, zoom, pan, or click any node to inspect
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Account ID (e.g. ANB-10042)"
                className="bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-500 w-52"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
            >
              Trace
            </button>

            {/* Hop Selector */}
            <div className="flex items-center bg-slate-900 rounded-xl border border-slate-800 p-0.5">
              {([2, 3, 4] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHops(h)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all ${
                    hops === h
                      ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {h}-Hop
                </button>
              ))}
            </div>

            <select
              value={bankFilter}
              onChange={(e) => setBankFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="ALL">All Banks</option>
              <option value="ANB">ANB</option>
              <option value="VTB">VTB</option>
              <option value="HMB">HMB</option>
              <option value="CFB">CFB</option>
              <option value="SCB">SCB</option>
            </select>

            <select
              value={hoursFilter}
              onChange={(e) => setHoursFilter(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value={24}>Last 24h</option>
              <option value={72}>Last 3 Days</option>
              <option value={168}>Last 7 Days</option>
              <option value={336}>Last 14 Days</option>
            </select>
          </form>
        </div>

        {/* 7 Predefined Fraud Scenarios */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
          <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Scenarios:
          </span>
          {scenarios.map((sc) => (
            <button
              key={sc.pattern}
              onClick={() => {
                setRootAccount(sc.seed_account);
                setSearchInput(sc.seed_account);
              }}
              title={sc.description}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                rootAccount === sc.seed_account
                  ? 'bg-violet-500/20 border-violet-500/50 text-violet-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Main Graph + Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Canvas */}
        <div className="lg:col-span-8 glass-card overflow-hidden relative h-[560px]">
          {loading && (
            <div className="absolute inset-0 z-20 bg-[#050814]/60 backdrop-blur-sm flex items-center justify-center text-xs font-mono text-cyan-400">
              Computing {hops}-hop subgraph...
            </div>
          )}
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => setSelectedNode(node.data as unknown as NetworkNodeData)}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.2}
            maxZoom={2.5}
          >
            <Background color="#1e293b" gap={20} />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const d = n.data as unknown as NetworkNodeData;
                return d?.risk_score >= 60 ? '#ef4444' : d?.risk_score >= 30 ? '#f59e0b' : '#10b981';
              }}
            />
          </ReactFlow>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 z-10 bg-[#070b18]/90 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> High/Critical</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Medium</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Low</span>
            <span className="text-slate-500">|</span>
            <span className="text-cyan-400">Cyan Edge: Incoming</span>
            <span className="text-red-400">Dashed Red: Suspicious Path</span>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <div className="lg:col-span-4 space-y-4">
          {/* Selected Node Inspector */}
          <div className="glass-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Account Inspector</h3>
              {selectedNode && (
                <button
                  onClick={() => onInspectAccount(selectedNode.id)}
                  className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
                >
                  Full Investigation <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            {selectedNode ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-white text-sm">{selectedNode.id}</div>
                    <div className="text-slate-400">{selectedNode.holder_name}</div>
                    <div className="text-[11px] text-slate-500">{selectedNode.bank_name}</div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-xl font-mono font-bold ${
                        selectedNode.risk_score >= 60
                          ? 'text-red-400'
                          : selectedNode.risk_score >= 30
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {selectedNode.risk_score.toFixed(1)}
                    </div>
                    <div className="text-[10px] text-slate-400">{selectedNode.risk_level}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Total Incoming</div>
                    <div className="font-mono font-semibold text-emerald-400">
                      ₹{Number(selectedNode.total_incoming).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Total Outgoing</div>
                    <div className="font-mono font-semibold text-violet-400">
                      ₹{Number(selectedNode.total_outgoing).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {selectedNode.risk_reasons?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-300">Explainable Signals:</div>
                    {selectedNode.risk_reasons.map((r, i) => (
                      <div
                        key={i}
                        className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-[11px] text-red-200 flex items-start gap-1.5"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => {
                    setRootAccount(selectedNode.id);
                    setSearchInput(selectedNode.id);
                  }}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300"
                >
                  Re-center Graph on {selectedNode.id}
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-4">Click a node in the graph to inspect.</div>
            )}
          </div>

          {/* Network Explanation & Suspicious Paths */}
          <div className="glass-card p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Why This Network Is Flagged</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {graphData?.explanation || 'Select a scenario or account to analyze network topology.'}
            </p>

            {graphData?.suspicious_paths?.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                <div className="text-[11px] font-semibold text-red-400">Suspicious Transfer Paths:</div>
                {graphData.suspicious_paths.map((p: string, idx: number) => (
                  <div
                    key={idx}
                    className="text-[11px] font-mono bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300"
                  >
                    {p}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-slate-800">
              <div className="text-[11px] text-slate-400 mb-1.5">
                Connected Suspicious Accounts ({connectedSuspicious.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {connectedSuspicious.slice(0, 10).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNode(n)}
                    className="px-2 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-[10px] font-mono text-red-300 hover:bg-red-500/25"
                  >
                    {n.id} ({n.risk_score.toFixed(0)})
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
