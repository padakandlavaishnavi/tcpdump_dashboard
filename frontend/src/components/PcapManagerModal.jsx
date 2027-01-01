import React, { useState, useEffect } from 'react';
import { X, Download, HardDrive, RefreshCw, FileText, CheckCircle2 } from 'lucide-react';

export default function PcapManagerModal({ onClose }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/pcap/list');
      const data = await res.json();
      setFiles(data.files || []);
    } catch (err) {
      console.error('Error fetching PCAP files:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const formatSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-indigo-400" />
            <h3 className="text-sm font-bold text-white">Saved PCAP Captures</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchFiles}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Refresh list"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3">
          <p className="text-xs text-slate-400">
            Raw packet capture files saved directly to disk (<code className="font-mono text-cyan-300">c:\tcpdumb-dashboard\captures</code>). These files can be opened in Wireshark or re-analyzed via <code className="font-mono text-cyan-300">windump.exe -r &lt;file&gt;</code>.
          </p>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading captures...</div>
          ) : files.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 italic bg-slate-950/40 rounded-xl border border-slate-800">
              No .pcap files saved yet. Click "Record PCAP" on the dashboard to record a live capture session.
            </div>
          ) : (
            <div className="space-y-2">
              {files.map((f) => (
                <div
                  key={f.filename}
                  className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3 hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-medium text-slate-200 truncate">
                        {f.filename}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2">
                        <span>{formatSize(f.size_bytes)}</span>
                        <span>&bull;</span>
                        <span>{new Date(f.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={`/api/pcap/download/${encodeURIComponent(f.filename)}`}
                    download={f.filename}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-sm transition cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950/60 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
