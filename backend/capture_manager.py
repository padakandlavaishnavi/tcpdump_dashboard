import asyncio
import os
import re
import shlex
import time
from collections import deque, Counter
from datetime import datetime
from typing import Dict, List, Optional, Any
from packet_parser import PacketParser

TOOLS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "tools"))
CAPTURES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "captures"))
WINDUMP_PATH = os.path.join(TOOLS_DIR, "windump.exe")

class CaptureManager:
    def __init__(self):
        self.parser = PacketParser()
        self.capture_proc: Optional[asyncio.subprocess.Process] = None
        self.pcap_proc: Optional[asyncio.subprocess.Process] = None
        self.current_pcap_file: Optional[str] = None
        self.current_interface: Optional[int] = None
        self.current_filter: str = ""
        self.is_capturing: bool = False
        self.is_recording_pcap: bool = False
        
        # Buffer for recent packets (max 2000)
        self.recent_packets: deque = deque(maxlen=2000)
        
        # Aggregate statistics
        self.stats = {
            "total_packets": 0,
            "tcp": 0,
            "udp": 0,
            "icmp": 0,
            "arp": 0,
            "dns": 0,
            "https": 0,
            "http": 0,
            "other": 0,
            "total_bytes": 0,
            "packets_per_second": 0,
            "bytes_per_second": 0,
            "start_time": None
        }
        self.top_sources: Counter = Counter()
        self.top_destinations: Counter = Counter()
        
        # Rate tracking
        self._last_second = int(time.time())
        self._packets_in_current_second = 0
        self._bytes_in_current_second = 0
        self.traffic_history: deque = deque(maxlen=60) # last 60 seconds
        
        # WebSocket subscriber queues
        self.subscribers: List[asyncio.Queue] = []
        self._read_task: Optional[asyncio.Task] = None
        self._rate_monitor_task: Optional[asyncio.Task] = None

    def get_interfaces(self) -> List[Dict[str, Any]]:
        if not os.path.exists(WINDUMP_PATH):
            return []
        
        import subprocess
        try:
            res = subprocess.run([WINDUMP_PATH, "-D"], capture_output=True, text=True, timeout=10)
            output = res.stdout
        except Exception as e:
            print("Error running windump -D:", e)
            return []

        interfaces = []
        for raw_line in output.strip().splitlines():
            raw_line = raw_line.strip()
            if not raw_line:
                continue
            dot_idx = raw_line.find(".")
            if dot_idx == -1:
                continue
            id_str = raw_line[:dot_idx]
            if not id_str.isdigit():
                continue
            if_id = int(id_str)
            rest = raw_line[dot_idx+1:].strip()
            
            first_paren = rest.find("(")
            last_paren = rest.rfind(")")
            if first_paren != -1 and last_paren != -1 and last_paren > first_paren:
                device = rest[:first_paren].strip()
                friendly = rest[first_paren+1:last_paren].strip()
            else:
                device = rest
                friendly = rest

            # Suggest active interface
            is_recommended = False
            lower_name = friendly.lower()
            if "wi-fi" in lower_name or "wifi" in lower_name or "wireless" in lower_name or "ethernet" in lower_name:
                if "virtual" not in lower_name and "miniport" not in lower_name:
                    is_recommended = True

            interfaces.append({
                "id": if_id,
                "device": device,
                "name": friendly,
                "recommended": is_recommended
            })
        return interfaces

    async def start_capture(self, interface_id: int, bpf_filter: str = ""):
        if self.is_capturing:
            await self.stop_capture()

        self.current_interface = interface_id
        self.current_filter = bpf_filter.strip()
        self.parser.reset_counter()
        self.recent_packets.clear()
        self.top_sources.clear()
        self.top_destinations.clear()
        self.traffic_history.clear()
        
        self.stats = {
            "total_packets": 0,
            "tcp": 0,
            "udp": 0,
            "icmp": 0,
            "arp": 0,
            "dns": 0,
            "https": 0,
            "http": 0,
            "other": 0,
            "total_bytes": 0,
            "packets_per_second": 0,
            "bytes_per_second": 0,
            "start_time": datetime.now().isoformat()
        }
        self._last_second = int(time.time())
        self._packets_in_current_second = 0
        self._bytes_in_current_second = 0

        # Construct argument list safely (shell=False)
        # -i <interface_id> -n (no DNS resolution) -l (line-buffered) -tttt (detailed timestamp)
        cmd = [WINDUMP_PATH, "-i", str(interface_id), "-n", "-l", "-tttt"]
        
        if self.current_filter:
            # Validate BPF filter to prevent malformed or invalid characters
            clean_filter = self._sanitize_bpf_filter(self.current_filter)
            if clean_filter:
                filter_tokens = shlex.split(clean_filter)
                cmd.extend(filter_tokens)

        print("Starting capture command:", cmd)
        self.capture_proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT
        )
        self.is_capturing = True

        self._read_task = asyncio.create_task(self._read_stream())
        if not self._rate_monitor_task or self._rate_monitor_task.done():
            self._rate_monitor_task = asyncio.create_task(self._rate_monitor_loop())

        return {"status": "started", "interface": interface_id, "filter": self.current_filter}

    async def stop_capture(self):
        self.is_capturing = False
        if self.capture_proc:
            try:
                self.capture_proc.terminate()
                await asyncio.wait_for(self.capture_proc.wait(), timeout=2.0)
            except Exception:
                try:
                    self.capture_proc.kill()
                except Exception:
                    pass
            self.capture_proc = None

        if self._read_task and not self._read_task.done():
            self._read_task.cancel()
            self._read_task = None

        if self.is_recording_pcap:
            await self.stop_pcap_recording()

        return {"status": "stopped"}

    async def start_pcap_recording(self, interface_id: Optional[int] = None, bpf_filter: str = ""):
        if self.is_recording_pcap:
            return {"status": "already_recording", "filename": self.current_pcap_file}

        os.makedirs(CAPTURES_DIR, exist_ok=True)
        if interface_id is None:
            interface_id = self.current_interface or 1
        
        timestamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
        filename = f"capture_{timestamp}.pcap"
        filepath = os.path.join(CAPTURES_DIR, filename)

        cmd = [WINDUMP_PATH, "-i", str(interface_id), "-w", filepath]
        clean_filter = self._sanitize_bpf_filter(bpf_filter or self.current_filter)
        if clean_filter:
            cmd.extend(shlex.split(clean_filter))

        print("Starting PCAP recording:", cmd)
        self.pcap_proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL
        )
        self.is_recording_pcap = True
        self.current_pcap_file = filename
        return {"status": "recording", "filename": filename, "path": filepath}

    async def stop_pcap_recording(self):
        if not self.is_recording_pcap:
            return {"status": "not_recording"}

        if self.pcap_proc:
            try:
                self.pcap_proc.terminate()
                await asyncio.wait_for(self.pcap_proc.wait(), timeout=2.0)
            except Exception:
                try:
                    self.pcap_proc.kill()
                except Exception:
                    pass
            self.pcap_proc = None

        filename = self.current_pcap_file
        self.is_recording_pcap = False
        self.current_pcap_file = None

        filepath = os.path.join(CAPTURES_DIR, filename) if filename else ""
        size = os.path.getsize(filepath) if filepath and os.path.exists(filepath) else 0

        return {"status": "saved", "filename": filename, "size_bytes": size}

    def list_pcap_files(self) -> List[Dict[str, Any]]:
        if not os.path.exists(CAPTURES_DIR):
            return []
        files = []
        for f in os.listdir(CAPTURES_DIR):
            if f.endswith(".pcap"):
                p = os.path.join(CAPTURES_DIR, f)
                stat = os.stat(p)
                files.append({
                    "filename": f,
                    "size_bytes": stat.st_size,
                    "created_at": datetime.fromtimestamp(stat.st_mtime).isoformat()
                })
        files.sort(key=lambda x: x["created_at"], reverse=True)
        return files

    async def _read_stream(self):
        if not self.capture_proc or not self.capture_proc.stdout:
            return

        while self.is_capturing:
            try:
                line_bytes = await self.capture_proc.stdout.readline()
                if not line_bytes:
                    break
                line = line_bytes.decode("latin1", errors="replace")
                packet = self.parser.parse_line(line)
                if not packet:
                    continue

                # Update stats
                self.stats["total_packets"] += 1
                pkt_len = packet["length"] or 64
                self.stats["total_bytes"] += pkt_len

                proto = packet["protocol"].lower()
                if proto in self.stats:
                    self.stats[proto] += 1
                elif proto == "igmp":
                    self.stats["other"] += 1
                else:
                    self.stats["other"] += 1

                # Top IP counters
                if packet["src_ip"] and packet["src_ip"] != "-":
                    self.top_sources[packet["src_ip"]] += 1
                if packet["dst_ip"] and packet["dst_ip"] != "-":
                    self.top_destinations[packet["dst_ip"]] += 1

                self._packets_in_current_second += 1
                self._bytes_in_current_second += pkt_len

                self.recent_packets.append(packet)

                # Broadcast to connected WebSockets
                message = {
                    "type": "packet",
                    "packet": packet,
                    "stats": self._get_current_summary()
                }
                await self._broadcast(message)

            except asyncio.CancelledError:
                break
            except Exception as e:
                print("Error reading packet stream:", e)
                await asyncio.sleep(0.1)

    async def _rate_monitor_loop(self):
        while True:
            await asyncio.sleep(1.0)
            now_sec = int(time.time())
            time_label = datetime.fromtimestamp(now_sec).strftime("%H:%M:%S")

            pps = self._packets_in_current_second
            bps = self._bytes_in_current_second
            self.stats["packets_per_second"] = pps
            self.stats["bytes_per_second"] = bps

            self._packets_in_current_second = 0
            self._bytes_in_current_second = 0

            point = {
                "time": time_label,
                "packets": pps,
                "bytes": bps
            }
            self.traffic_history.append(point)

            if self.is_capturing and self.subscribers:
                summary = {
                    "type": "metrics_tick",
                    "point": point,
                    "stats": self._get_current_summary()
                }
                await self._broadcast(summary)

    def _get_current_summary(self) -> Dict[str, Any]:
        return {
            "total_packets": self.stats["total_packets"],
            "tcp": self.stats["tcp"],
            "udp": self.stats["udp"],
            "icmp": self.stats["icmp"],
            "arp": self.stats["arp"],
            "dns": self.stats["dns"],
            "https": self.stats["https"],
            "http": self.stats["http"],
            "other": self.stats["other"],
            "total_bytes": self.stats["total_bytes"],
            "packets_per_second": self.stats["packets_per_second"],
            "bytes_per_second": self.stats["bytes_per_second"],
            "is_capturing": self.is_capturing,
            "is_recording_pcap": self.is_recording_pcap,
            "current_interface": self.current_interface,
            "current_filter": self.current_filter,
            "top_sources": [{"ip": ip, "count": count} for ip, count in self.top_sources.most_common(5)],
            "top_destinations": [{"ip": ip, "count": count} for ip, count in self.top_destinations.most_common(5)]
        }

    async def _broadcast(self, message: Dict[str, Any]):
        for q in list(self.subscribers):
            try:
                if q.qsize() < 100:
                    q.put_nowait(message)
            except Exception:
                pass

    def add_subscriber(self) -> asyncio.Queue:
        q = asyncio.Queue()
        self.subscribers.append(q)
        return q

    def remove_subscriber(self, q: asyncio.Queue):
        if q in self.subscribers:
            self.subscribers.remove(q)

    def _sanitize_bpf_filter(self, filter_str: str) -> str:
        # Allow standard BPF tokens and characters: letters, numbers, spaces, operators: (), !&|=><:.-/
        sanitized = re.sub(r"[^a-zA-Z0-9\s\(\)\!&\|\=\>\<:\.\-\/]", "", filter_str)
        return sanitized.strip()
