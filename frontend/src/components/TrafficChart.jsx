import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { Activity, PieChart as PieIcon, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

const PROTO_COLORS = {
  TCP: '#3b82f6',     // Blue
  UDP: '#f59e0b',     // Amber
  ICMP: '#10b981',    // Emerald
  DNS: '#8b5cf6',     // Purple
  HTTPS: '#ec4899',   // Pink
  HTTP: '#06b6d4',    // Cyan
  OTHER: '#64748b',   // Slate
};

export default function TrafficChart({ trafficHistory, stats }) {
  // Calculate protocol breakdown
  const pieData = [
    { name: 'TCP', value: (stats.tcp || 0) },
    { name: 'UDP', value: (stats.udp || 0) },
    { name: 'ICMP', value: (stats.icmp || 0) },
    { name: 'DNS', value: (stats.dns || 0) },
    { name: 'HTTPS', value: (stats.https || 0) },
    { name: 'HTTP', value: (stats.http || 0) },
    { name: 'Other', value: (stats.other || 0) + (stats.arp || 0) }
  ].filter(item => item.value > 0);

  // If no traffic yet, display a placeholder
  const displayPieData = pieData.length > 0 ? pieData : [{ name: 'No Traffic', value: 1 }];

  // Top sources & destinations
  const topSources = stats.top_sources || [];
  const topDestinations = stats.top_destinations || [];
  const maxSrcCount = topSources.length > 0 ? Math.max(...topSources.map(s => s.count)) : 1;
  const maxDstCount = topDestinations.length > 0 ? Math.max(...topDestinations.map(d => d.count)) : 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Real-time Traffic Timeline Chart (7 cols) */}
      <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-200">Real-Time Traffic Velocity</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
            Packets / Sec (60s window)
          </span>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trafficHistory} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="packetGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <XAxis
                dataKey="time"
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#64748b' }}
                interval="preserveStartEnd"
              />
              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#64748b' }}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#e2e8f0'
                }}
                labelStyle={{ color: '#94a3b8' }}
              />
              <Area
                type="monotone"
                dataKey="packets"
                name="Packets/s"
                stroke="#06b6d4"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#packetGradient)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Protocol Distribution Donut (5 cols) */}
      <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-semibold text-slate-200">Protocol Breakdown</h3>
          </div>
          <span className="text-[11px] text-slate-500">Live share</span>
        </div>

        <div className="h-48 w-full flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={displayPieData}
                innerRadius={45}
                outerRadius={70}
                paddingAngle={3}
                dataKey="value"
              >
                {displayPieData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={PROTO_COLORS[entry.name.toUpperCase()] || '#64748b'}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px'
                }}
              />
              <Legend
                verticalAlign="middle"
                align="right"
                layout="vertical"
                iconType="circle"
                wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Talkers (Sources & Destinations) */}
      <div className="lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Sources */}
        <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2.5">
            <ArrowUpRight className="w-4 h-4 text-blue-400" />
            <span>Top Source Talkers (IPs)</span>
          </div>
          {topSources.length === 0 ? (
            <div className="text-xs text-slate-500 italic py-2">No packet source data yet</div>
          ) : (
            <div className="space-y-1.5">
              {topSources.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300 truncate max-w-[220px]">{item.ip}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-500 h-1.5 rounded-full"
                        style={{ width: `${(item.count / maxSrcCount) * 100}%` }}
                      />
                    </div>
                    <span className="text-slate-400 w-10 text-right">{item.count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Destinations */}
        <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2.5">
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
            <span>Top Destination Talkers (IPs)</span>
          </div>
          {topDestinations.length === 0 ? (
            <div className="text-xs text-slate-500 italic py-2">No packet destination data yet</div>
          ) : (
            <div className="space-y-1.5">
              {topDestinations.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300 truncate max-w-[220px]">{item.ip}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-1.5 rounded-full"
                        style={{ width: `${(item.count / maxDstCount) * 100}%` }}
                      />
                    </div>
                    <span className="text-slate-400 w-10 text-right">{item.count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
