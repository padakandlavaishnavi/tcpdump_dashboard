import asyncio
import os
import subprocess
import time
from capture_manager import CaptureManager, WINDUMP_PATH, CAPTURES_DIR

async def run_automated_verification():
    print("========================================")
    print(" STEP 1: Verify WinDump and Interfaces")
    print("========================================")
    cm = CaptureManager()
    ifaces = cm.get_interfaces()
    print(f"Detected {len(ifaces)} interfaces.")
    wifi_iface = None
    for i in ifaces:
        print(f"  [{i['id']}] {i['name']} {'(RECOMMENDED)' if i['recommended'] else ''}")
        if i['recommended'] and wifi_iface is None:
            wifi_iface = i['id']
            
    if not wifi_iface:
        wifi_iface = 5 # default WiFi interface on this machine
    print(f"\nUsing Interface #{wifi_iface} for verification.")

    print("\n========================================")
    print(" STEP 2: Live ICMP Capture Test")
    print("========================================")
    queue = cm.add_subscriber()
    print("Starting capture with filter 'icmp'...")
    await cm.start_capture(wifi_iface, "icmp")
    
    # Generate ICMP traffic using ping in a separate thread
    def send_ping():
        time.sleep(1)
        print("Generating ICMP echo requests with ping 8.8.8.8...")
        subprocess.run(["ping", "-n", "2", "8.8.8.8"], capture_output=True)

    loop = asyncio.get_event_loop()
    loop.run_in_executor(None, send_ping)

    captured_icmp = []
    start_time = time.time()
    while time.time() - start_time < 6.0:
        try:
            msg = await asyncio.wait_for(queue.get(), timeout=2.0)
            if msg.get("type") == "packet":
                pkt = msg["packet"]
                print(f"  -> Captured #{pkt['id']}: {pkt['protocol']} {pkt['src_ip']} -> {pkt['dst_ip']} ({pkt['flags']})")
                captured_icmp.append(pkt)
                if len(captured_icmp) >= 2:
                    break
        except asyncio.TimeoutError:
            pass

    await cm.stop_capture()
    cm.remove_subscriber(queue)
    print(f"Live ICMP capture completed. Total ICMP packets captured: {len(captured_icmp)}")
    assert len(captured_icmp) > 0, "No ICMP packets captured!"

    print("\n========================================")
    print(" STEP 3: PCAP Recording & Readback Test")
    print("========================================")
    print("Starting PCAP recording...")
    start_res = await cm.start_pcap_recording(wifi_iface, "icmp")
    pcap_filename = start_res["filename"]
    print(f"Recording to: {pcap_filename}")

    # Send ping traffic
    time.sleep(1)
    subprocess.run(["ping", "-n", "2", "8.8.8.8"], capture_output=True)
    time.sleep(1)

    stop_res = await cm.stop_pcap_recording()
    print(f"PCAP recording stopped: {stop_res}")
    
    pcap_path = os.path.join(CAPTURES_DIR, pcap_filename)
    assert os.path.exists(pcap_path), "PCAP file was not created!"
    file_size = os.path.getsize(pcap_path)
    print(f"PCAP file verified on disk: {pcap_path} ({file_size} bytes)")
    assert file_size > 0, "PCAP file is empty!"

    # Read back with windump -r
    print("\nReading back saved PCAP with windump.exe -r:")
    read_res = subprocess.run([WINDUMP_PATH, "-r", pcap_path, "-n"], capture_output=True, text=True)
    print("WinDump Readback output:")
    for line in read_res.stdout.strip().splitlines()[:5]:
        print("  ", line)

    print("\n========================================")
    print(" ALL VERIFICATIONS PASSED SUCCESSFULLY!")
    print("========================================")

if __name__ == "__main__":
    asyncio.run(run_automated_verification())
