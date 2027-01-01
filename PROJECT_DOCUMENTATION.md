# TCPDump Network Monitor Dashboard
## Comprehensive Technical Documentation, Architecture Specification & Presentation Guide

---

## 1. Executive Summary & Purpose

The **TCPDump Network Monitor Dashboard** is an educational, production-ready network packet analysis system built specifically for Windows 10/11 environments.

In Linux environments, network engineers and cybersecurity professionals rely on `tcpdump` and `libpcap` for low-level packet capture, packet filtering via Berkeley Packet Filter (BPF) syntax, and offline PCAP analysis. On Windows, packet sniffing traditionally required either full GUI applications like Wireshark or legacy WinPcap command-line tools.

This project delivers a **real-time, full-stack packet monitoring dashboard** that bridges the native Windows packet-capture layer with a modern web dashboard. Rather than relying on static mockups or fake telemetry, this system captures actual live network packets crossing the machine's Network Interface Cards (NICs), parses packet headers in real time, streams them to the browser via WebSockets, and enables simultaneous binary PCAP capture and download.

---

## 2. Technology Stack ("What We Used")

| Layer | Component | Version | Role / Purpose |
| :--- | :--- | :--- | :--- |
| **OS & Kernel Driver** | **Windows 10 / 11** | Modern Build | Host operating system. |
| | **Npcap** | 1.89 | Modern Windows packet-capture kernel driver (successor to discontinued WinPcap). Provides kernel-level packet injection, promiscuous mode, and loopback capture. |
| **Capture Binary** | **WinDump (x64 Npcap Edition)** | 0.3 | 64-bit native Windows port of `tcpdump`. Interacts directly with Npcap's `wpcap.dll` and `Packet.dll` to capture, filter, and stream packets. |
| **Backend Runtime** | **Python** | 3.14.6 | Execution environment for the backend service. |
| **Backend Web Framework** | **FastAPI** | 0.141.1 | High-performance asynchronous web framework providing REST endpoints and WebSocket servers. |
| | **Uvicorn** | 0.53.0 | ASGI web server for hosting the FastAPI application on `127.0.0.1:8000`. |
| | **WebSockets** | 17.1 | Bi-directional streaming protocol used to push parsed packets to the frontend with sub-millisecond latency. |
| | **Pydantic** | 2.13.5 | Request validation and schema definition. |
| **Frontend Framework** | **React** | 19.2.8 | Declarative UI framework for rendering dynamic dashboards. |
| **Build Tooling** | **Vite** | 8.3.0 | Modern frontend build tool and dev server with instant HMR and optimized production bundling. |
| **Styling** | **Tailwind CSS** | 4.x | Utility-first CSS engine for dark-themed, responsive dashboard styling. |
| **Data Visualization** | **Recharts** | 3.10.1 | Composable charting library based on React and SVG (AreaChart, PieChart). |
| **Iconography** | **Lucide React** | 1.47.0 | Clean SVG icon set for network status, protocols, and control triggers. |
| **Automation** | **PowerShell & Batch** | Windows Native | One-click launcher scripts (`run_dashboard.bat`, `run_dashboard.ps1`). |

---

## 3. System Architecture ("What is the Architecture")

The system operates across a 4-tier pipeline:

```
[ Physical Network / Wi-Fi Adapter ]
                 │
                 ▼
     [ Npcap Kernel Driver ] (Windows NDIS 6 Filter Driver)
                 │
                 ▼
       [ WinDump Subprocess ] (c:\tcpdumb-dashboard\tools\windump.exe)
                 │
      ┌──────────┴──────────┐
      │ (stdout line stream)│ (binary packet stream)
      ▼                     ▼
[ FastAPI Backend ]     [ captures/*.pcap ]
  ├── Packet Parser         │ (One-click Export)
  ├── Rate Monitor          │
  └── WebSocket Server ◄────┘
            │
            ▼ (JSON WebSocket Stream /ws/live)
    [ React Dashboard ]
      ├── KPI Metric Cards
      ├── Real-Time Traffic Velocity AreaChart
      ├── Protocol Distribution Donut
      ├── Live Packet Table (Search, Filter, Auto-scroll)
      └── Deep Packet Inspector Modal
```

### 3.1 Data Flow Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Lecturer
    participant UI as React Dashboard
    participant API as FastAPI Backend
    participant CM as CaptureManager
    participant WD as WinDump.exe
    participant Npcap as Npcap Driver / NIC

    User->>UI: Selects Wi-Fi Interface & Filter (e.g. 'icmp')
    User->>UI: Clicks "START CAPTURE"
    UI->>API: POST /api/capture/start {interface_id: 5, filter: "icmp"}
    API->>CM: start_capture(5, "icmp")
    CM->>WD: Spawns subprocess: windump.exe -i 5 -n -l -tttt icmp
    WD->>Npcap: Binds to \Device\NPF_{GUID} with BPF filter
    Npcap-->>WD: Network packets matching BPF filter
    WD-->>CM: Raw line flushed via stdout (-l flag)
    CM->>CM: PacketParser decodes L3/L4/L7 headers & flags
    CM->>API: Broadcasts packet JSON + updated stats
    API-->>UI: WebSocket Frame (/ws/live)
    UI-->>UI: Appends row, updates KPI counters & real-time chart
    User->>UI: Clicks packet row
    UI-->>User: Displays Deep Packet Inspector Modal with raw & decoded info
```

---

## 4. Detailed Component Breakdown ("How We Used It")

### 4.1 Tools Layer: WinDump Execution & Flags
Located in `tools/windump.exe`.

- **Command Flags Used**:
  - `-D`: Enumerate all available network devices with their internal NPF paths and friendly descriptions.
  - `-i <index>`: Select the target network interface (e.g., Interface 5 for Wi-Fi).
  - `-n`: Do **not** convert host addresses or port numbers to names (disables slow reverse DNS lookups, ensuring real-time packet processing).
  - `-l`: **Line-buffered** output. Forces stdout to flush each packet line immediately instead of buffering in blocks. This is critical for real-time WebSocket streaming.
  - `-tttt`: Prints an absolute, high-precision timestamp (`YYYY-MM-DD HH:MM:SS.fraction`) on each dump line.
  - `<bpf_expression>`: Appends optional Berkeley Packet Filter expressions (e.g. `icmp`, `tcp`, `port 53`, `host 8.8.8.8 and udp`).
  - `-w <path>`: Writes raw packet bytes directly to a `.pcap` binary file without formatting as text.
  - `-r <path>`: Reads packets back from a saved `.pcap` capture file for offline verification.

### 4.2 Backend Layer (`backend/`)

#### 1. `packet_parser.py` (Header & Protocol Parsing Engine)
- **Line Sanitization**: Filters out WinDump metadata lines such as `listening on \Device\...`, `packets captured`, and `packets dropped`.
- **Timestamp Extraction**: Regex isolates the millisecond-precision timestamp and generates both a human-readable short time (`HH:MM:SS.mmm`) and an ISO string.
- **Layer 2 (ARP)**: Matches `who-has <target> tell <sender>` and `reply <target> is-at <mac>`.
- **Layer 3 (IPv4 & IPv6)**:
  - Detects `IP` or `IP6` prefix.
  - Correctly handles IPv6 colon delimiters while isolating transport-layer ports (e.g., `2001:4860:...:400::.443`).
- **Layer 4 (Transport Layer)**:
  - **TCP**: Identifies sequence ranges, acknowledgment numbers, window size, and decodes TCP flags:
    - `[S]` $\rightarrow$ `SYN` (Connection Request)
    - `[S.]` $\rightarrow$ `SYN/ACK` (Handshake Response)
    - `[.]` $\rightarrow$ `ACK` (Acknowledgment)
    - `[P.]` $\rightarrow$ `PSH/ACK` (Push Data)
    - `[F.]` $\rightarrow$ `FIN/ACK` (Connection Teardown)
    - `[R]` $\rightarrow$ `RST` (Connection Reset)
  - **UDP**: Identifies datagrams and port associations.
  - **ICMP / ICMPv6**: Identifies `Echo Request` (ping probe), `Echo Reply` (ping response), and control queries.
- **Layer 7 (Application Port Heuristics)**:
  - `Port 53 / 5353`: Classified as **DNS / mDNS**; query names and record types extracted.
  - `Port 443 / 8443`: Classified as **HTTPS / TLS**.
  - `Port 80 / 8080`: Classified as **HTTP**.

#### 2. `capture_manager.py` (Subprocess Lifecycle & Aggregations)
- **Safe Subprocess Spawning**: Invokes WinDump via `asyncio.create_subprocess_exec` using tokenized arguments with `shell=False`.
- **BPF Sanitization**: Validates custom filter expressions against an allowlist of alphanumeric characters and standard BPF operators (`()!&|=><:.-/`), eliminating command injection vectors.
- **Asynchronous Line Reader**: Continuously reads `stdout.readline()` asynchronously, parses the line, and distributes it to subscriber queues.
- **Sliding-Window Rate Calculations**: A background loop executes every 1.0 second, calculating `packets_per_second` (pps) and `bytes_per_second` (bps), storing a 60-second rolling history for charts.
- **Ring Buffer**: Retains the most recent 2,000 packets in an in-memory `collections.deque` so new browser tabs or reconnecting clients receive instant packet history.
- **Dual PCAP Management**: Manages simultaneous background recording to timestamped files in `captures/` without interfering with live streaming.

#### 3. `main.py` (FastAPI Application Server)
- **REST Endpoints**:
  - `GET /api/interfaces`: Returns enumerated network devices.
  - `GET /api/capture/status`: Returns active capture state, BPF filter, and metric totals.
  - `POST /api/capture/start`: Spawns capture subprocess with specified interface and filter.
  - `POST /api/capture/stop`: Gracefully terminates capture subprocess.
  - `POST /api/pcap/start`: Initiates raw `.pcap` recording.
  - `POST /api/pcap/stop`: Finalizes `.pcap` recording, returns file size and path.
  - `GET /api/pcap/list`: Returns list of all captured `.pcap` files on disk.
  - `GET /api/pcap/download/{filename}`: Downloads the selected `.pcap` file.
- **WebSocket Endpoint (`/ws/live`)**:
  - Pushes an `init` frame containing recent packet history upon connection.
  - Streams real-time `packet` objects and `metrics_tick` frames.
- **Unified Hosting**:
  - Detects and serves the compiled React frontend from `frontend/dist` directly, enabling single-port deployment on `http://127.0.0.1:8000`.

### 4.3 Frontend Layer (`frontend/`)

#### 1. Real-Time Telemetry & Charts (`TrafficChart.jsx`)
- **AreaChart (Recharts)**: Renders a smooth cyan gradient area chart showing packet velocity (`Packets/s`) over a scrolling 60-second time window.
- **Donut Chart (Recharts)**: Visualizes live protocol market share (TCP vs UDP vs ICMP vs DNS vs HTTPS vs Other).
- **Top Talkers Breakdown**: Displays Top 5 Source and Destination IPs with dynamic percentage width bars.

#### 2. Live Packet Stream Table (`PacketTable.jsx`)
- Displays packet ID, timestamp, protocol badge, source IP:port, destination IP:port, payload length, and info flags.
- **Instant Search**: Client-side filtering by IP address, port, protocol, or info text.
- **Protocol Filter Pills**: Quick toggle to isolate TCP, UDP, ICMP, DNS, or HTTPS.
- **Auto-scroll Control**: Locks view to latest incoming packets or pauses auto-scroll when inspecting earlier packets.

#### 3. Deep Packet Inspector (`PacketDetailModal.jsx`)
- Clicking any packet row opens an inspection modal showing:
  - Formatted Layer 3 / Layer 4 addressing with arrow visualizer.
  - Extracted TCP flags or ICMP message types.
  - The exact raw WinDump text line with a single-click "Copy" button.
  - **Educational Concept Explanation**: Provides contextual networking analysis explaining what the packet represents (e.g. TCP 3-way handshake, DNS domain lookup, ICMP reachability check).

#### 4. PCAP Export Manager (`PcapManagerModal.jsx`)
- Displays all saved captures in `captures/`.
- Shows creation timestamp and formatted file size (KB/MB).
- Direct browser download link for each `.pcap` file.

---

## 5. Engineering Challenges & Solutions

### 5.1 The WinDump / Npcap Compatibility Issue (`0xC0000139`)
- **Problem**: When running the original legacy WinDump 3.9.5 binary on modern Windows with Npcap, it crashed immediately with exit code `-1073741511` (`0xC0000139: STATUS_ENTRYPOINT_NOT_FOUND`).
- **Root Cause**: WinDump 3.9.5 was compiled in 2006 against old WinPcap 3.x/4.x libraries. It required obsolete Unix-compatibility functions: `getservent`, `endservent`, and `wsockinit`. Modern Npcap (v1.89) deprecated and removed these functions from `wpcap.dll`.
- **Solution**: We deployed the official **64-bit Npcap WinDump binary** (built by Npcap author Yang Luo). This binary links natively against Npcap 64-bit drivers without legacy WinPcap dependencies and runs natively on Windows 10/11.

### 5.2 WinDump Line Buffering
- **Problem**: WinDump buffering output in standard C runtime buffers (4KB blocks), delaying packets from arriving at the frontend in real time.
- **Solution**: Enforced the `-l` (line-buffered) flag on the WinDump command line, ensuring each packet line is flushed to the OS pipe immediately upon arrival.

### 5.3 IPv6 Colon Ambiguity in Text Parsing
- **Problem**: In IPv6, colons are used inside the IP address (e.g., `2001:4860:...::`), while WinDump also uses colons to separate destination addresses from packet details (e.g., `IP6 <src> > <dst>: <flags>`). A standard regex split on `:` breaks IPv6 addresses.
- **Solution**: Formulated a greedy non-whitespace pattern `r"^([^\s>]+)\s*>\s*(\S+):\s*(.*)$"`, ensuring the full IPv6 address and port are preserved before splitting off the trailing packet info.

### 5.4 Injection Prevention & Security
- **Problem**: Allowing users to pass arbitrary BPF filter expressions can introduce command injection risks if executed via a shell.
- **Solution**: Executed WinDump directly with `shell=False`, passed arguments as an immutable list of tokens, sanitized filter inputs against an allowlist of valid BPF characters, and bound the web server strictly to loopback (`127.0.0.1`).

---

## 6. Seminar Demonstration & Lab Experiments

### Experiment 1: ICMP Echo Reachability (Ping)
- **Filter**: `icmp`
- **Trigger**: Run `ping google.com` in PowerShell.
- **Observation**:
  - Paired packets observed: `Echo Request` from local IP $\rightarrow$ Google IP, and `Echo Reply` from Google IP $\rightarrow$ local IP.
  - The ICMP KPI counter increments by 4.
  - Demonstrates: Layer 3 Internet Control Message Protocol mechanics.

### Experiment 2: DNS Resolution (UDP Port 53)
- **Filter**: `port 53`
- **Trigger**: Run `nslookup google.com` in PowerShell.
- **Observation**:
  - UDP datagrams sent to local DNS resolver/gateway on port 53 with `A? google.com.` query string, followed by DNS response containing resolved IPv4/IPv6 addresses.
  - Demonstrates: Layer 4 UDP transport and Layer 7 domain resolution.

### Experiment 3: HTTPS Traffic & Encrypted Payloads (TCP Port 443)
- **Filter**: `port 443`
- **Trigger**: Navigate to `https://google.com` in a browser.
- **Observation**:
  - High-velocity TCP traffic with `SYN`, `ACK`, and `PSH` flags visible.
  - **Viva Discussion Point**: WinDump captures metadata (IP addresses, port numbers, packet lengths, TCP sequence numbers), but the actual application payload is encrypted via TLS/HTTPS, proving packet sniffers cannot read passwords or encrypted message contents without decryption keys.

### Experiment 4: Binary PCAP Recording & Offline Analysis
- **Trigger**: Click `Record PCAP`, generate network activity, click `Stop PCAP Rec`.
- **Observation**:
  - Saved binary file generated in `c:\tcpdumb-dashboard\captures\capture_YYYY-MM-DD_HHMMSS.pcap`.
  - Downloaded via web browser.
  - Read back using WinDump CLI:
    ```powershell
    cd C:\tcpdumb-dashboard\tools
    .\windump.exe -r ..\captures\<file>.pcap -n
    ```
  - Proves: Compliance with industry-standard `libpcap` format compatible with Wireshark, Snort, and Zeek.

---

## 7. Viva / Seminar Defense Q&A Cheatsheet

**Q1: What is Npcap and how does it differ from WinPcap?**
> *Answer:* WinPcap was the original Windows packet capture driver, but it was abandoned in 2013 and is incompatible with modern Windows kernel security features (such as driver signing and Windows Filtering Platform). Npcap was developed by the Nmap Project as its modern successor, featuring NDIS 6 support, loopback packet capture, and Windows 10/11 compatibility.

**Q2: What is BPF (Berkeley Packet Filter)?**
> *Answer:* BPF is an in-kernel bytecode filter engine that allows user-space applications to specify which packets to capture. By evaluating the filter inside the kernel driver before copying packet data to user space, BPF dramatically reduces CPU overhead and avoids unnecessary memory copying.

**Q3: Can our dashboard read encrypted HTTPS passwords or WhatsApp messages?**
> *Answer:* No. WinDump captures network packets at Layers 2, 3, and 4 (Ethernet, IP, and TCP/UDP). Because HTTPS uses TLS encryption at the presentation/application layer, packet contents are cryptographically scrambled. Our dashboard observes the metadata (who talked to whom, when, and how much data was sent), but cannot read plaintext application payloads.

**Q4: Why did we use WebSockets instead of HTTP polling?**
> *Answer:* Network packets can arrive in bursts of hundreds or thousands of packets per second. HTTP polling introduces latency, unnecessary request header overhead, and connection setup teardown costs. WebSockets maintain a persistent, low-overhead bi-directional TCP connection that allows the backend to push packets to the browser with millisecond latency.

**Q5: Why is `shell=False` important when invoking WinDump?**
> *Answer:* If `shell=True` were used, input strings passed from the web interface would be evaluated by the Windows command processor (`cmd.exe` or PowerShell), making the system vulnerable to command injection (e.g. chaining `& calc.exe`). Using `shell=False` passes arguments as direct array elements to the OS process loader, neutralizing shell injection attacks.
