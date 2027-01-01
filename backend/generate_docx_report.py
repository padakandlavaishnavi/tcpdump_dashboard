import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def create_report():
    doc = docx.Document()
    
    # Page Margins
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)

    # Styling Palette
    COLOR_PRIMARY = RGBColor(14, 116, 144)    # Cyan-700
    COLOR_SECONDARY = RGBColor(30, 41, 59)   # Slate-800
    COLOR_TEXT = RGBColor(51, 65, 85)        # Slate-700
    COLOR_MUTED = RGBColor(100, 116, 139)    # Slate-500

    # Normal Style configuration
    style_normal = doc.styles['Normal']
    style_normal.font.name = 'Calibri'
    style_normal.font.size = Pt(11)
    style_normal.font.color.rgb = COLOR_TEXT

    # ==========================================
    # Title & Header
    # ==========================================
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(10)
    p_title.paragraph_format.space_after = Pt(4)
    run_title = p_title.add_run("TCPDump Network Monitor Dashboard")
    run_title.font.name = 'Calibri'
    run_title.font.size = Pt(26)
    run_title.font.bold = True
    run_title.font.color.rgb = COLOR_PRIMARY

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(16)
    run_sub = p_sub.add_run("Real-Time Windows Packet Sniffing, BPF Filtering & Web Analytics\nArchitecture, Implementation & Experimental Lab Report")
    run_sub.font.size = Pt(13)
    run_sub.font.italic = True
    run_sub.font.color.rgb = COLOR_MUTED

    # Meta Table
    meta_table = doc.add_table(rows=4, cols=2)
    meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_table.autofit = False
    meta_data = [
        ("Host Platform", "Microsoft Windows 10/11 (x64)"),
        ("Packet Capture Layer", "Npcap 1.89 (NDIS 6 Driver) + WinDump 0.3 (x64)"),
        ("Backend Architecture", "Python 3.14 + FastAPI + WebSockets (127.0.0.1:8000)"),
        ("Frontend Architecture", "React 19 + Vite + Tailwind CSS v4 + Recharts")
    ]
    for idx, (label, val) in enumerate(meta_data):
        row = meta_table.rows[idx]
        row.cells[0].width = Inches(2.2)
        row.cells[1].width = Inches(4.3)
        
        c0 = row.cells[0].paragraphs[0].add_run(label)
        c0.font.bold = True
        c0.font.size = Pt(10)
        c0.font.color.rgb = COLOR_SECONDARY
        
        c1 = row.cells[1].paragraphs[0].add_run(val)
        c1.font.size = Pt(10)
        
        set_cell_background(row.cells[0], "F1F5F9")
        set_cell_background(row.cells[1], "F8FAFC")

    doc.add_paragraph().paragraph_format.space_after = Pt(14)

    # Helper function for headings
    def add_sec_heading(title):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(6)
        r = p.add_run(title)
        r.font.name = 'Calibri'
        r.font.size = Pt(16)
        r.font.bold = True
        r.font.color.rgb = COLOR_PRIMARY
        return p

    def add_sub_heading(title):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        r = p.add_run(title)
        r.font.name = 'Calibri'
        r.font.size = Pt(12.5)
        r.font.bold = True
        r.font.color.rgb = COLOR_SECONDARY
        return p

    # ==========================================
    # Section 1: Executive Summary
    # ==========================================
    add_sec_heading("1. Executive Summary & Purpose")
    doc.add_paragraph(
        "In enterprise networking, cybersecurity, and systems administration, real-time packet inspection is an essential technique for diagnosing latency bottlenecks, detecting malicious probes, and verifying protocol compliance. While Linux environments universally employ tcpdump and libpcap, Windows systems often present compatibility barriers when capturing raw link-layer frames."
    )
    doc.add_paragraph(
        "This project implements a complete, working TCPDump Network Monitor Dashboard on Windows. The system integrates low-level packet capture drivers (Npcap), a 64-bit command-line packet sniffing utility (WinDump), an asynchronous streaming backend (FastAPI + WebSockets), and a reactive web application (React + Recharts). Rather than presenting mocked telemetry, this system analyzes actual packets traversing physical network interfaces in real time, computes traffic velocity, decodes transport flags, and provides single-click PCAP exports."
    )

    # ==========================================
    # Section 2: Technology Stack
    # ==========================================
    add_sec_heading("2. Technology Stack & Component Selection")
    
    t_stack = doc.add_table(rows=7, cols=3)
    t_stack.alignment = WD_TABLE_ALIGNMENT.CENTER
    headers = ["Layer / Tool", "Technology & Version", "Functional Role in Project"]
    for i, h in enumerate(headers):
        cell = t_stack.rows[0].cells[i]
        r = cell.paragraphs[0].add_run(h)
        r.font.bold = True
        r.font.size = Pt(10)
        r.font.color.rgb = RGBColor(255, 255, 255)
        set_cell_background(cell, "0E7490")
    
    stack_data = [
        ("Capture Driver", "Npcap 1.89", "Windows NDIS 6 filter driver providing kernel packet capture, promiscuous mode, and loopback support."),
        ("Capture Binary", "WinDump 0.3 (x64)", "Native 64-bit Windows port of tcpdump. Interacts with Npcap DLLs to compile BPF filters and stream packet metadata."),
        ("Backend Runtime", "Python 3.14.6", "Asynchronous runtime executing packet parsing, aggregation loops, and subprocess supervision."),
        ("Web Framework", "FastAPI + Uvicorn", "High-throughput asynchronous web framework serving REST management endpoints and WebSocket streams on 127.0.0.1:8000."),
        ("Streaming Protocol", "WebSockets 17.1", "Low-latency bi-directional socket protocol pushing packet records to browser clients without polling overhead."),
        ("Frontend Dashboard", "React 19 + Tailwind v4 + Recharts", "Dynamic user interface rendering live KPI cards, traffic velocity AreaCharts, protocol Donut distributions, and packet tables.")
    ]
    for row_idx, data in enumerate(stack_data, start=1):
        row = t_stack.rows[row_idx]
        for col_idx, text in enumerate(data):
            cell = row.cells[col_idx]
            r = cell.paragraphs[0].add_run(text)
            r.font.size = Pt(9.5)
            if col_idx == 0:
                r.font.bold = True
            set_cell_background(cell, "F8FAFC" if row_idx % 2 == 1 else "FFFFFF")

    # ==========================================
    # Section 3: Architecture
    # ==========================================
    add_sec_heading("3. System Architecture & Data Flow")
    doc.add_paragraph(
        "The project follows a 4-tier decoupled pipeline ensuring minimal latency between physical packet arrival and browser visualization:"
    )
    doc.add_paragraph(
        "1. Network Interface & Npcap Kernel Driver: When a frame arrives at the physical Wi-Fi or Ethernet adapter, the Npcap NDIS filter driver intercepts it. If promiscuous mode is enabled, it captures all frames on the network segment."
    )
    doc.add_paragraph(
        "2. WinDump Capture Subprocess: Spawned by the backend with safe tokenized parameters. WinDump passes the Berkeley Packet Filter (BPF) into Npcap, which filters packets in-kernel. WinDump outputs matched packet headers over standard output with line-buffering (-l)."
    )
    doc.add_paragraph(
        "3. FastAPI Backend & Packet Engine: The CaptureManager reads standard output asynchronously. The PacketParser decomposes each line into structured JSON (timestamp, addresses, ports, protocol, TCP flags, length, and summary). A sliding rate monitor computes packets/sec and bytes/sec."
    )
    doc.add_paragraph(
        "4. React 19 Frontend: Connects via WebSocket (/ws/live). Incoming frames update the real-time velocity AreaChart, protocol distribution Donut chart, KPI cards, and populate the searchable packet table."
    )

    # ==========================================
    # Section 4: Implementation Details
    # ==========================================
    add_sec_heading("4. Key Implementation Details & Mechanisms")
    
    add_sub_heading("4.1 WinDump Parameterization")
    doc.add_paragraph(
        "WinDump is launched with precise operational flags: "
        "-i <id> selects the adapter; "
        "-n suppresses reverse DNS to eliminate blocking resolution stalls; "
        "-l forces line-buffering so each packet is piped immediately; "
        "-tttt prints high-precision timestamps (YYYY-MM-DD HH:MM:SS.fraction)."
    )

    add_sub_heading("4.2 Packet Parser (L2 - L7 Heuristics)")
    doc.add_paragraph(
        "The PacketParser class handles diverse packet structures: "
        "Layer 2 ARP (who-has / is-at); "
        "Layer 3 IPv4 and IPv6 (supporting complex colons in IPv6 addresses without truncating destination ports); "
        "Layer 4 TCP (decoding SYN, ACK, PSH, FIN, RST flags), UDP, and ICMP (Echo Request and Reply); "
        "Layer 7 port heuristics for DNS (port 53), HTTPS (port 443), and HTTP (port 80)."
    )

    add_sub_heading("4.3 Injection Prevention & Security")
    doc.add_paragraph(
        "Security is maintained by strictly avoiding shell=True. Commands are executed as direct token lists via asyncio.create_subprocess_exec. Custom BPF filters are sanitized against an allowlist of valid characters. The web service binds exclusively to loopback (127.0.0.1:8000)."
    )

    # ==========================================
    # Section 5: Engineering Challenges Solved
    # ==========================================
    add_sec_heading("5. Engineering Challenges & Solutions")
    doc.add_paragraph(
        "1. The 0xC0000139 Entry Point Error: Legacy WinDump 3.9.5 failed under modern Windows with Npcap because obsolete BSD socket functions (getservent, wsockinit) were removed from Npcap's wpcap.dll. We diagnosed the loader failure and deployed the official 64-bit Npcap WinDump binary (WinDump 0.3 by Yang Luo), which links cleanly and natively."
    )
    doc.add_paragraph(
        "2. Output Buffering Delays: Standard C runtime block-buffering would delay packet delivery until 4KB of data accumulated. Adding the -l flag forced instant line-by-line streaming."
    )
    doc.add_paragraph(
        "3. Nested Parentheses in Device Names: Windows network adapters often have nested parentheses (e.g. 'WAN Miniport (Network Monitor)'). A naive regex split truncated the device names. We implemented outer-delimiter parsing to accurately preserve full adapter descriptions."
    )

    # ==========================================
    # Section 6: Experimental Lab Demonstrations
    # ==========================================
    add_sec_heading("6. Experimental Lab Demonstrations & Verification")
    
    doc.add_paragraph(
        "Four reproducible experiments demonstrate the complete functional capabilities of the system:"
    )
    doc.add_paragraph(
        "Experiment 1 (ICMP Reachability): With the filter set to 'icmp', running 'ping google.com' produces paired Echo Request (192.168.x.x -> Google IP) and Echo Reply (Google IP -> 192.168.x.x) packets, incrementing the ICMP counter."
    )
    doc.add_paragraph(
        "Experiment 2 (DNS Resolution): With filter 'port 53', running 'nslookup google.com' captures UDP datagrams querying domain names and receiving DNS answer records."
    )
    doc.add_paragraph(
        "Experiment 3 (HTTPS Traffic Analysis): Filtering on 'port 443' while browsing https://google.com captures high-velocity TCP streams with SYN/ACK handshakes, demonstrating that metadata is visible while Layer 7 payloads remain TLS-encrypted."
    )
    doc.add_paragraph(
        "Experiment 4 (PCAP Capture & Verification): Clicking 'Record PCAP' records raw network frames to captures/*.pcap. The file can be downloaded from the UI and verified via 'windump.exe -r <file.pcap> -n'."
    )

    # ==========================================
    # Section 7: Viva Defense Cheatsheet
    # ==========================================
    add_sec_heading("7. Viva Defense & Seminar Q&A Cheatsheet")
    
    qas = [
        ("Q: What is Npcap and why is it required over WinPcap?",
         "A: WinPcap was discontinued in 2013 and is incompatible with modern Windows kernel security and NDIS 6. Npcap is the actively maintained successor created by the Nmap Project, offering kernel-level filtering, loopback capture, and Windows 10/11 certification."),
        ("Q: What is Berkeley Packet Filter (BPF)?",
         "A: BPF is an in-kernel bytecode architecture that evaluates filter rules inside the network driver before copying packets to user space, eliminating high CPU overhead and packet drops."),
        ("Q: Can our dashboard read encrypted HTTPS passwords?",
         "A: No. WinDump captures Layer 2, 3, and 4 headers (IP addresses, ports, TCP sequence numbers, payload lengths). Because HTTPS encrypts the application layer using TLS, payload contents remain cryptographically protected."),
        ("Q: Why use WebSockets instead of HTTP polling?",
         "A: High-rate network captures produce bursts of hundreds of packets per second. HTTP polling causes heavy header overhead and latency. WebSockets maintain a persistent TCP channel for sub-millisecond event streaming.")
    ]
    for q, a in qas:
        p_q = doc.add_paragraph()
        p_q.paragraph_format.space_before = Pt(6)
        p_q.paragraph_format.space_after = Pt(2)
        r_q = p_q.add_run(q)
        r_q.font.bold = True
        r_q.font.color.rgb = COLOR_SECONDARY
        
        p_a = doc.add_paragraph()
        p_a.paragraph_format.space_after = Pt(6)
        p_a.add_run(a)

    output_path = r"c:\tcpdumb-dashboard\PROJECT_REPORT.docx"
    doc.save(output_path)
    print(f"Successfully generated Word document: {output_path}")

if __name__ == "__main__":
    create_report()
