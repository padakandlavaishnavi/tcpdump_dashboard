import React, { useState, useEffect, useRef } from 'react';
import { Search, ArrowUpDown, Pause, Play, ChevronRight, Eye } from 'lucide-react';

const PROTO_BADGES = {
  TCP: 'bg-blue-950/80 text-blue-300 border-blue-800/60',
  UDP: 'bg-amber-950/80 text-amber-300 border-amber-800/60',
  ICMP: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60',
  DNS: 'bg-purple-950/80 text-purple-300 border-purple-800/60',
  HTTPS: 'bg-pink-950/80 text-pink-300 border-pink-800/60',
  HTTP: 'bg-cyan-950/80 text-cyan-300 border-cyan-800/60',
  ARP: 'bg-slate-800 text-slate-300 border-slate-700',
  OTHER: 'bg-slate-800 text-slate-400 border-slate-700',
};

export default function PacketTable({ packets, onSelectPacket, selectedPacket }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterProto, setFilterProto] = useState('ALL');
  const [autoScroll, setAutoScroll] = useState(true);
  const tableBottomRef = useRef(null);
  const containerRef = useRef(null);

  // Auto-scroll to bottom as new packets arrive if autoScroll is enabled
  useEffect(() => {
    if (autoScroll && tableBottomRef.current) {
      tableBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [packets, autoScroll]);

  const filteredPackets = packets.filter((pkt) => {
    if (filterProto !== 'ALL' && pkt.protocol.toUpperCase() !== filterProto) {
      return false;
    }
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      pkt.src_ip.toLowerCase().includes(term) ||
      pkt.dst_ip.toLowerCase().includes(term) ||
      String(pkt.src_port).includes(term) ||
      String(pkt.dst_port).includes(term) ||
      pkt.protocol.toLowerCase().includes(term) ||
      pkt.info.toLowerCase().includes(term)
    );
  });

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl shadow-md overflow-hidden flex flex-col h-[520px]">
      {/* Table Header Controls */}
      <div className="p-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
            <span>Live Packet Stream</span>
            <span className="text-xs font-mono font-normal px-2 py-0.5 rounded-full bg-slate-800 text-cyan-400 border border-slate-700">
              {filteredPackets.length} of {packets.length}
            </span>
          </h2>
        </div>

        {/* Filter & Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Table Protocol filter */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
            {['ALL', 'TCP', 'UDP', 'ICMP', 'DNS', 'HTTPS'].map((p) => (
              <button
                key={p}
                onClick={() => setFilterProto(p)}
                className={`px-2 py-1 rounded text-[11px] font-mono transition cursor-pointer ${
                  filterProto === p
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search IP, port, info..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-slate-950 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-44 md:w-56"
            />
          </div>

          {/* Auto-scroll toggle */}
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
              autoScroll
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
            title={autoScroll ? 'Auto-scroll is ON' : 'Auto-scroll is PAUSED'}
          >
            {autoScroll ? <Play className="w-3 h-3 fill-cyan-400" /> : <Pause className="w-3 h-3 text-slate-400" />}
            <span className="hidden sm:inline">{autoScroll ? 'Auto-scroll' : 'Paused'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Packet Table */}
      <div ref={containerRef} className="flex-1 overflow-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-950/80 sticky top-0 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider z-10 backdrop-blur">
            <tr>
              <th className="py-2.5 px-3 w-16">#</th>
              <th className="py-2.5 px-3 w-28">Time</th>
              <th className="py-2.5 px-3 w-20">Proto</th>
              <th className="py-2.5 px-3 w-48">Source</th>
              <th className="py-2.5 px-3 w-48">Destination</th>
              <th className="py-2.5 px-3 w-20">Length</th>
              <th className="py-2.5 px-3">Info / Flags</th>
              <th className="py-2.5 px-2 w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono text-[12px]">
            {filteredPackets.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500 italic">
                  {packets.length === 0
                    ? 'No packets captured yet. Select an interface and click "START CAPTURE" above.'
                    : 'No packets match your current search/filter.'}
                </td>
              </tr>
            ) : (
              filteredPackets.map((pkt) => {
                const isSelected = selectedPacket && selectedPacket.id === pkt.id;
                const protoBadge = PROTO_BADGES[pkt.protocol.toUpperCase()] || PROTO_BADGES.OTHER;

                return (
                  <tr
                    key={pkt.id}
                    onClick={() => onSelectPacket(pkt)}
                    className={`cursor-pointer transition-colors duration-150 group ${
                      isSelected
                        ? 'bg-cyan-950/40 text-cyan-200 border-l-2 border-cyan-400'
                        : 'hover:bg-slate-800/50 text-slate-300'
                    }`}
                  >
                    <td className="py-2 px-3 text-slate-500 font-mono">{pkt.id}</td>
                    <td className="py-2 px-3 text-slate-400 whitespace-nowrap">{pkt.time_short || pkt.timestamp}</td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${protoBadge}`}>
                        {pkt.protocol}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-200 truncate max-w-[180px]">
                      {pkt.src_ip}
                      {pkt.src_port && pkt.src_port !== '-' && (
                        <span className="text-cyan-400">:{pkt.src_port}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-200 truncate max-w-[180px]">
                      {pkt.dst_ip}
                      {pkt.dst_port && pkt.dst_port !== '-' && (
                        <span className="text-cyan-400">:{pkt.dst_port}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-400">{pkt.length} B</td>
                    <td className="py-2 px-3 text-slate-300 truncate max-w-[320px]" title={pkt.raw}>
                      {pkt.info}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-300 transition" />
                    </td>
                  </tr>
                );
              })
            )}
            <tr ref={tableBottomRef} />
          </tbody>
        </table>
      </div>
    </div>
  );
}
