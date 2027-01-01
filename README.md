# 🛡️ TCPDump Network Monitor Dashboard (Windows Edition)

A full-stack, real-time packet-capture analysis dashboard running natively on Windows 10/11 using **Npcap**, **WinDump**, a **FastAPI** backend (WebSocket + REST), and a modern **React** frontend.

---

## 🏗️ Architecture

```
Windows 10/11
     │
     ▼
Npcap Kernel Driver (v1.89)
     │
     ▼
WinDump.exe (x64 Npcap Edition)
     │ (Streaming text lines & raw PCAP)
     ▼
FastAPI Python Backend (127.0.0.1:8000)
     ├── Packet Parser (L3/L4 protocol breakdown)
     ├── Aggregate Statistics & Rate Calculations
     └── WebSocket Broadcaster (/ws/live)
     │
     ▼
React Modern Dashboard (Vite + Tailwind + Recharts)
     ├── Live KPI Cards (Total, TCP, UDP, ICMP, Packets/s, Bandwidth)
     ├── Control Toolbar (Interface selector, BPF filter presets, Start/Stop)
     ├── Real-time Activity Timeline & Protocol Donut
     ├── Live Streaming Packet Table (Search, Filter, Auto-scroll)
     ├── Deep Packet Inspector Modal (Explanation for seminar questions)
     └── PCAP File Manager (Record, List & One-click Download)
```

---

## 🚀 How to Run the Dashboard

### Option A: One-Click Launcher (Recommended)
Double-click **`run_dashboard.bat`** (or right-click **`run_dashboard.ps1`** → *Run with PowerShell*).
This will automatically launch the server and open your browser to **`http://127.0.0.1:8000`**.

### Option B: Manual Terminal Execution
```powershell
# In PowerShell:
cd C:\tcpdumb-dashboard\backend
.\venv\Scripts\activate
python main.py
```
Open your browser at **`http://127.0.0.1:8000`**.

---

## 🧪 Step-by-Step Seminar Demonstration & Experiments

Use these steps during your live presentation or assignment demonstration:

### 1. Show Network Interface Detection
- Open the dashboard at `http://127.0.0.1:8000`.
- Point out the **Interface** dropdown showing all 9 interfaces detected via WinDump (Interface 5 is your active Wi-Fi adapter).
- **Screenshot 1**: *Dashboard with detected network adapters.*

### 2. Live Capture & General Traffic
- Select Interface **#5** (Wi-Fi) and click **`START CAPTURE`**.
- Notice the status badge switches to `● CAPTURING (IF #5)`.
- Open a web browser and browse any webpage.
- Watch packets stream into the live table and the **Real-Time Traffic Velocity** chart rise.
- **Screenshot 2**: *Live packet stream and traffic velocity chart.*

### 3. Experiment 1: ICMP Ping Echo Demonstration
- In the dashboard, click the **`ICMP`** filter button (or type `icmp` in the BPF filter box).
- Click **`START CAPTURE`**.
- Open a PowerShell prompt and execute:
  ```powershell
  ping google.com
  ```
- **Observation**:
  - The dashboard captures exact pairs:
    - `Echo Request`: `192.168.x.x -> Google IP`
    - `Echo Reply`: `Google IP -> 192.168.x.x`
  - The **ICMP counter** increases by 4.
  - Click on any ICMP packet in the table to open the **Inspector Modal** explaining the request/reply mechanism.
- **Screenshot 3**: *ICMP echo request and reply packets captured.*

### 4. Experiment 2: DNS Query & Resolution (Port 53)
- Click the **`DNS (53)`** filter preset button (BPF: `port 53`).
- In PowerShell, run:
  ```powershell
  nslookup google.com
  ```
- **Observation**:
  - Captured UDP queries to your local router / DNS resolver asking for `google.com` (A / AAAA records) and returning IP responses.
- **Screenshot 4**: *DNS resolution traffic on port 53.*

### 5. Experiment 3: HTTPS Traffic & Encryption Seminar Discussion
- Click the **`HTTPS (443)`** filter button.
- Visit `https://google.com` in your browser.
- **Key Seminar Point**:
  > *"WinDump and Npcap capture Layer 3 and Layer 4 headers (IP addresses, ports, TCP flags, packet lengths, and sequence numbers), but the Layer 7 Application Data payload remains fully end-to-end encrypted by TLS."*
- **Screenshot 5**: *HTTPS packet inspection.*

### 6. Experiment 4: Record and Export PCAP File
- Click **`Record PCAP`**.
- Generate some traffic (e.g. `ping 8.8.8.8`).
- Click **`Stop PCAP Rec`**.
- The **Saved PCAP Captures** modal automatically opens showing the recorded `.pcap` file with timestamp and size.
- Click **`Download`** to save the `.pcap` file locally.
- In PowerShell, demonstrate reading the PCAP file directly:
  ```powershell
  cd C:\tcpdumb-dashboard\tools
  .\windump.exe -r ..\captures\<your_file>.pcap -n
  ```
- **Screenshot 6**: *Saved PCAP export and download modal.*

---

## 🔒 Security & Architecture Design Notes

1. **Controlled Argument Construction**:
   - The backend avoids `shell=True` with user inputs.
   - BPF filter strings are sanitized against invalid characters before passing as argument tokens to `subprocess.Popen`.
2. **Localhost Binding**:
   - The server binds exclusively to `127.0.0.1:8000` to prevent unauthorized network access.
3. **Ring Buffer & Performance**:
   - Recent packets are stored in an in-memory `deque(maxlen=2000)` to ensure high-rate captures do not leak memory.
