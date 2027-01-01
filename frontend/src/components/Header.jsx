import React from 'react';
import { Activity, Shield, Wifi, WifiOff, Disc } from 'lucide-react';

export default function Header({
  backendConnected,
  isCapturing,
  isRecordingPcap,
  currentInterface,
  currentFilter,
  onOpenPcapModal
}) {
  return (
    <header className="bg-slate-900/80 backdrop-blur border-b border-slate-800 px-6 py-4 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Title & System Info */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-cyan-400 shadow-lg shadow-cyan-500/10">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                TCPDUMP NETWORK MONITOR
              </h1>
              <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-cyan-950 border border-cyan-800/60 text-cyan-300">
                v1.0 (WinDump + Npcap)
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Real-time Windows Packet Analysis Engine &bull; Safe BPF Execution &bull; 127.0.0.1
            </p>
          </div>
        </div>

        {/* Status Indicators & PCAP Manager Link */}
        <div className="flex flex-wrap items-center gap-3">
          {/* PCAP Recording indicator */}
          {isRecordingPcap && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold animate-pulse">
              <Disc className="w-3.5 h-3.5 animate-spin" />
              <span>RECORDING PCAP</span>
            </div>
          )}

          {/* Capture Status Indicator */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${
            isCapturing
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isCapturing ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
            <span>{isCapturing ? `CAPTURING (IF #${currentInterface})` : 'STOPPED'}</span>
            {isCapturing && currentFilter && (
              <span className="font-mono text-[10px] bg-slate-900/60 px-1.5 py-0.5 rounded text-emerald-300 border border-emerald-500/20">
                {currentFilter}
              </span>
            )}
          </div>

          {/* Backend Connection */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${
            backendConnected
              ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            {backendConnected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-cyan-400" />
                <span>Backend Connected</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span>Connecting...</span>
              </>
            )}
          </div>

          {/* Saved Captures Button */}
          <button
            onClick={onOpenPcapModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-medium transition"
          >
            <Activity className="w-3.5 h-3.5 text-indigo-400" />
            <span>Saved Captures</span>
          </button>
        </div>
      </div>
    </header>
  );
}
