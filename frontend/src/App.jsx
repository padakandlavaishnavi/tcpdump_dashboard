import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header';
import MetricCards from './components/MetricCards';
import ControlBar from './components/ControlBar';
import TrafficChart from './components/TrafficChart';
import PacketTable from './components/PacketTable';
import PacketDetailModal from './components/PacketDetailModal';
import PcapManagerModal from './components/PcapManagerModal';
import { AlertCircle } from 'lucide-react';

export default function App() {
  const [interfaces, setInterfaces] = useState([]);
  const [selectedInterface, setSelectedInterface] = useState(null);
  const [currentFilter, setCurrentFilter] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecordingPcap, setIsRecordingPcap] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);

  const [packets, setPackets] = useState([]);
  const [stats, setStats] = useState({
    total_packets: 0,
    tcp: 0,
    udp: 0,
    icmp: 0,
    arp: 0,
    dns: 0,
    https: 0,
    http: 0,
    other: 0,
    total_bytes: 0,
    packets_per_second: 0,
    bytes_per_second: 0,
    top_sources: [],
    top_destinations: []
  });
  const [trafficHistory, setTrafficHistory] = useState([]);
  
  const [selectedPacket, setSelectedPacket] = useState(null);
  const [showPcapModal, setShowPcapModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  // Fetch initial interfaces
  const loadInterfaces = async () => {
    try {
      const res = await fetch('/api/interfaces');
      if (!res.ok) throw new Error('Failed to fetch interfaces');
      const data = await res.json();
      const ifaces = data.interfaces || [];
      setInterfaces(ifaces);

      if (ifaces.length > 0) {
        // Find recommended (e.g. WiFi / Ethernet)
        const rec = ifaces.find((i) => i.recommended) || ifaces[0];
        setSelectedInterface(rec.id);
      }
    } catch (err) {
      console.warn('Could not connect to backend interfaces API:', err);
    }
  };

  // Fetch initial capture status
  const loadStatus = async () => {
    try {
      const res = await fetch('/api/capture/status');
      if (res.ok) {
        const data = await res.json();
        setIsCapturing(data.is_capturing);
        setIsRecordingPcap(data.is_recording_pcap);
        if (data.current_interface) setSelectedInterface(data.current_interface);
        if (data.current_filter !== undefined) setCurrentFilter(data.current_filter);
        if (data.stats) setStats(data.stats);
        if (data.traffic_history) setTrafficHistory(data.traffic_history);
      }
    } catch (err) {
      // Backend might be offline momentarily
    }
  };

  // WebSocket Connection Loop
  useEffect(() => {
    loadInterfaces();
    loadStatus();

    const connectWs = () => {
      // Determine ws protocol and host
      const isHttps = window.location.protocol === 'https:';
      const wsProtocol = isHttps ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/ws/live`;

      console.log('Connecting WebSocket to:', wsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected to backend');
        setBackendConnected(true);
        setErrorMsg('');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'init') {
            if (msg.recent_packets) setPackets(msg.recent_packets);
            if (msg.stats) setStats(msg.stats);
            if (msg.traffic_history) setTrafficHistory(msg.traffic_history);
          } else if (msg.type === 'packet') {
            setPackets((prev) => {
              const updated = [...prev, msg.packet];
              return updated.length > 2000 ? updated.slice(-2000) : updated;
            });
            if (msg.stats) setStats(msg.stats);
          } else if (msg.type === 'metrics_tick') {
            if (msg.point) {
              setTrafficHistory((prev) => {
                const next = [...prev, msg.point];
                return next.length > 60 ? next.slice(-60) : next;
              });
            }
            if (msg.stats) setStats(msg.stats);
          }
        } catch (e) {
          console.error('Error parsing WS message:', e);
        }
      };

      ws.onclose = () => {
        console.log('WebSocket closed. Reconnecting in 2s...');
        setBackendConnected(false);
        reconnectTimeoutRef.current = setTimeout(connectWs, 2000);
      };

      ws.onerror = (e) => {
        console.warn('WebSocket error:', e);
        ws.close();
      };
    };

    connectWs();

    return () => {
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, []);

  const showError = (msg) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(''), 5000);
  };

  // Capture controls
  const handleStartCapture = async () => {
    if (!selectedInterface) return;
    try {
      const res = await fetch('/api/capture/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interface_id: selectedInterface,
          filter: currentFilter
        })
      });
      const data = await res.json();
      if (res.ok) {
        setIsCapturing(true);
        setPackets([]);
      } else {
        showError(data.detail || 'Failed to start capture');
      }
    } catch (err) {
      showError('Failed to contact backend API');
    }
  };

  const handleStopCapture = async () => {
    try {
      const res = await fetch('/api/capture/stop', { method: 'POST' });
      if (res.ok) {
        setIsCapturing(false);
        setIsRecordingPcap(false);
      }
    } catch (err) {
      showError('Failed to stop capture');
    }
  };

  const handleClearPackets = () => {
    setPackets([]);
    setStats((prev) => ({
      ...prev,
      total_packets: 0,
      tcp: 0,
      udp: 0,
      icmp: 0,
      arp: 0,
      dns: 0,
      https: 0,
      http: 0,
      other: 0,
      total_bytes: 0,
      packets_per_second: 0,
      bytes_per_second: 0,
      top_sources: [],
      top_destinations: []
    }));
    setTrafficHistory([]);
  };

  // PCAP Controls
  const handleStartPcap = async () => {
    try {
      const res = await fetch('/api/pcap/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interface_id: selectedInterface,
          filter: currentFilter
        })
      });
      if (res.ok) {
        setIsRecordingPcap(true);
      }
    } catch (err) {
      showError('Failed to start PCAP recording');
    }
  };

  const handleStopPcap = async () => {
    try {
      const res = await fetch('/api/pcap/stop', { method: 'POST' });
      if (res.ok) {
        setIsRecordingPcap(false);
        setShowPcapModal(true); // Open modal to show saved file
      }
    } catch (err) {
      showError('Failed to stop PCAP recording');
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30">
      {/* Header Bar */}
      <Header
        backendConnected={backendConnected}
        isCapturing={isCapturing}
        isRecordingPcap={isRecordingPcap}
        currentInterface={selectedInterface}
        currentFilter={currentFilter}
        onOpenPcapModal={() => setShowPcapModal(true)}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5 flex-1">
        {/* Error Notification Toast */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/40 text-rose-300 p-3 rounded-xl flex items-center justify-between text-xs animate-in slide-in-from-top-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => setErrorMsg('')}
              className="text-rose-400 hover:text-white"
            >
              &times;
            </button>
          </div>
        )}

        {/* Metric Cards KPI Row */}
        <MetricCards stats={stats} />

        {/* Capture Controls & Filter Toolbar */}
        <ControlBar
          interfaces={interfaces}
          selectedInterface={selectedInterface}
          onSelectInterface={setSelectedInterface}
          currentFilter={currentFilter}
          onChangeFilter={setCurrentFilter}
          isCapturing={isCapturing}
          isRecordingPcap={isRecordingPcap}
          onStartCapture={handleStartCapture}
          onStopCapture={handleStopCapture}
          onClearPackets={handleClearPackets}
          onStartPcap={handleStartPcap}
          onStopPcap={handleStopPcap}
          onOpenPcapModal={() => setShowPcapModal(true)}
        />

        {/* Live Traffic Velocity & Breakdown Charts */}
        <TrafficChart trafficHistory={trafficHistory} stats={stats} />

        {/* Live Packet Streaming Table */}
        <PacketTable
          packets={packets}
          onSelectPacket={setSelectedPacket}
          selectedPacket={selectedPacket}
        />
      </main>

      {/* Packet Inspection Modal */}
      {selectedPacket && (
        <PacketDetailModal
          packet={selectedPacket}
          onClose={() => setSelectedPacket(null)}
        />
      )}

      {/* PCAP Manager Modal */}
      {showPcapModal && (
        <PcapManagerModal onClose={() => setShowPcapModal(false)} />
      )}

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-4 px-6 text-center text-xs text-slate-500 bg-slate-950/40">
        TCPDump Network Monitor &bull; Windows 10/11 Npcap &bull; FastAPI Backend &bull; React Dashboard
      </footer>
    </div>
  );
}
