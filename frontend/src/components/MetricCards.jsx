import React from 'react';
import { Layers, ArrowDownUp, Zap, Radio, Globe, Terminal } from 'lucide-react';

export default function MetricCards({ stats }) {
  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatBps = (bytesPerSec) => {
    if (!bytesPerSec || bytesPerSec === 0) return '0 B/s';
    const k = 1024;
    const sizes = ['B/s', 'KB/s', 'MB/s'];
    const i = Math.floor(Math.log(bytesPerSec) / Math.log(k));
    return parseFloat((bytesPerSec / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const total = stats.total_packets || 0;
  const tcp = (stats.tcp || 0) + (stats.https || 0) + (stats.http || 0);
  const udp = (stats.udp || 0) + (stats.dns || 0);
  const icmp = stats.icmp || 0;
  const pps = stats.packets_per_second || 0;
  const totalBytes = stats.total_bytes || 0;
  const bps = stats.bytes_per_second || 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {/* Total Packets */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-slate-700 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Total Packets</span>
          <Layers className="w-4 h-4 text-cyan-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-white">
          {total.toLocaleString()}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
          <Terminal className="w-3 h-3 text-cyan-400" />
          <span>All captured</span>
        </div>
      </div>

      {/* TCP Packets */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-blue-900/40 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">TCP</span>
          <div className="w-2 h-2 rounded-full bg-blue-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-blue-400">
          {tcp.toLocaleString()}
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          {total > 0 ? ((tcp / total) * 100).toFixed(1) : 0}% of traffic
        </div>
      </div>

      {/* UDP Packets */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-amber-900/40 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">UDP</span>
          <div className="w-2 h-2 rounded-full bg-amber-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-amber-400">
          {udp.toLocaleString()}
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          {total > 0 ? ((udp / total) * 100).toFixed(1) : 0}% of traffic
        </div>
      </div>

      {/* ICMP Packets */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-emerald-900/40 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">ICMP (Ping)</span>
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-emerald-400">
          {icmp.toLocaleString()}
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          {total > 0 ? ((icmp / total) * 100).toFixed(1) : 0}% of traffic
        </div>
      </div>

      {/* Velocity / Rate */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-purple-900/40 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Rate</span>
          <Zap className="w-4 h-4 text-purple-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-purple-300">
          {pps} <span className="text-xs font-sans text-slate-400 font-normal">pkt/s</span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          Current velocity
        </div>
      </div>

      {/* Bandwidth / Volume */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm hover:border-indigo-900/40 transition">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Bandwidth</span>
          <Radio className="w-4 h-4 text-indigo-400" />
        </div>
        <div className="text-2xl font-bold font-mono text-indigo-300 truncate">
          {formatBps(bps)}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 truncate">
          Total: {formatBytes(totalBytes)}
        </div>
      </div>
    </div>
  );
}
