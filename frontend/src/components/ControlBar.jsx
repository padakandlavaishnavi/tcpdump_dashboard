import React, { useState } from 'react';
import { Play, Square, Trash2, Filter, Disc, Download, Network, Check } from 'lucide-react';

export default function ControlBar({
  interfaces,
  selectedInterface,
  onSelectInterface,
  currentFilter,
  onChangeFilter,
  isCapturing,
  isRecordingPcap,
  onStartCapture,
  onStopCapture,
  onClearPackets,
  onStartPcap,
  onStopPcap,
  onOpenPcapModal
}) {
  const [customFilterInput, setCustomFilterInput] = useState(currentFilter || '');

  const presets = [
    { label: 'All', value: '' },
    { label: 'TCP', value: 'tcp' },
    { label: 'UDP', value: 'udp' },
    { label: 'ICMP', value: 'icmp' },
    { label: 'DNS (53)', value: 'port 53' },
    { label: 'HTTPS (443)', value: 'port 443' },
    { label: 'HTTP (80)', value: 'port 80' },
  ];

  const handleApplyCustomFilter = (e) => {
    e.preventDefault();
    onChangeFilter(customFilterInput.trim());
  };

  const handleSelectPreset = (val) => {
    setCustomFilterInput(val);
    onChangeFilter(val);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-md space-y-4">
      {/* Top Row: Interface Picker & Capture Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Network Interface Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0">
            <Network className="w-4 h-4 text-cyan-400" />
            <span>Interface:</span>
          </div>
          <div className="relative flex-1">
            <select
              value={selectedInterface || ''}
              onChange={(e) => onSelectInterface(Number(e.target.value))}
              disabled={isCapturing}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {interfaces.length === 0 ? (
                <option value="">Scanning network adapters...</option>
              ) : (
                interfaces.map((iface) => (
                  <option key={iface.id} value={iface.id}>
                    #{iface.id} - {iface.name} {iface.recommended ? ' ★ [ACTIVE/RECOMMENDED]' : ''}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {!isCapturing ? (
            <button
              onClick={onStartCapture}
              disabled={!selectedInterface}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-emerald-900/30 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>START CAPTURE</span>
            </button>
          ) : (
            <button
              onClick={onStopCapture}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-rose-900/30 transition cursor-pointer animate-pulse"
            >
              <Square className="w-4 h-4 fill-white" />
              <span>STOP CAPTURE</span>
            </button>
          )}

          {/* PCAP Record / Stop Record */}
          {!isRecordingPcap ? (
            <button
              onClick={onStartPcap}
              disabled={!selectedInterface}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-amber-950/60 border border-amber-500/40 text-amber-300 hover:text-amber-200 font-medium text-xs transition cursor-pointer"
              title="Record raw packets to a .pcap file in captures/"
            >
              <Disc className="w-3.5 h-3.5 text-amber-400" />
              <span>Record PCAP</span>
            </button>
          ) : (
            <button
              onClick={onStopPcap}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-md shadow-amber-900/30 transition cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              <span>Stop PCAP Rec</span>
            </button>
          )}

          {/* Clear Packets Button */}
          <button
            onClick={onClearPackets}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white font-medium text-xs transition cursor-pointer"
            title="Clear live packet table and reset counters"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: BPF Filter Presets & Custom Filter Input */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
        {/* Preset filter tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400 flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3 text-cyan-400" /> Filter:
          </span>
          {presets.map((preset) => {
            const isActive = currentFilter === preset.value;
            return (
              <button
                key={preset.label}
                onClick={() => handleSelectPreset(preset.value)}
                disabled={isCapturing}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-cyan-500/20 border border-cyan-500 text-cyan-300 font-bold'
                    : 'bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Custom BPF Input Form */}
        <form onSubmit={handleApplyCustomFilter} className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Custom BPF (e.g. host 8.8.8.8 and udp)"
              value={customFilterInput}
              onChange={(e) => setCustomFilterInput(e.target.value)}
              disabled={isCapturing}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>
          <button
            type="submit"
            disabled={isCapturing || customFilterInput === currentFilter}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-medium text-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            Apply
          </button>
        </form>
      </div>
    </div>
  );
}
