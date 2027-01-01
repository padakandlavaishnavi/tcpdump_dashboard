import re
from typing import Optional, Dict, Any

class PacketParser:
    def __init__(self):
        self._packet_counter = 0

    def reset_counter(self):
        self._packet_counter = 0

    def parse_line(self, line: str) -> Optional[Dict[str, Any]]:
        line = line.strip()
        if not line:
            return None
        
        # Skip banners / summary lines from WinDump
        if "listening on" in line or "packets captured" in line or "packets received" in line or "packets dropped" in line:
            return None
        if "reading from file" in line:
            return None

        self._packet_counter += 1
        
        # Default packet structure
        packet: Dict[str, Any] = {
            "id": self._packet_counter,
            "timestamp": "",
            "time_short": "",
            "src_ip": "-",
            "src_port": "-",
            "dst_ip": "-",
            "dst_port": "-",
            "protocol": "OTHER",
            "length": 0,
            "flags": "",
            "info": line,
            "raw": line
        }

        # Timestamp extract (e.g. "2026-09-23 21:17:14.438815" or "21:17:14.438815")
        ts_match = re.match(r"^(\d{4}-\d{2}-\d{2}\s+)?(\d{2}:\d{2}:\d{2}(?:\.\d+)?)", line)
        remainder = line
        if ts_match:
            date_prefix = ts_match.group(1) or ""
            time_part = ts_match.group(2)
            packet["timestamp"] = (date_prefix + time_part).strip()
            packet["time_short"] = time_part.split(".")[0] + "." + (time_part.split(".")[1][:3] if "." in time_part else "000")
            remainder = line[ts_match.end():].strip()

        # Check for ARP
        if remainder.startswith("ARP") or "who-has" in remainder or "is-at" in remainder:
            packet["protocol"] = "ARP"
            len_m = re.search(r"length\s+(\d+)", remainder)
            if len_m:
                packet["length"] = int(len_m.group(1))
            packet["info"] = remainder
            # Parse who-has / is-at
            who_m = re.search(r"who-has\s+([^\s]+)\s+tell\s+([^\s,]+)", remainder)
            if who_m:
                packet["dst_ip"] = who_m.group(1)
                packet["src_ip"] = who_m.group(2)
            else:
                is_at_m = re.search(r"([^\s]+)\s+is-at\s+([^\s,]+)", remainder)
                if is_at_m:
                    packet["src_ip"] = is_at_m.group(1)
                    packet["info"] = f"Reply {is_at_m.group(1)} is-at {is_at_m.group(2)}"
            return packet

        # Check IP / IP6 prefix
        ip_version = "IPv4"
        if remainder.startswith("IP6"):
            ip_version = "IPv6"
            remainder = remainder[3:].strip()
        elif remainder.startswith("IP"):
            ip_version = "IPv4"
            remainder = remainder[2:].strip()

        # Parse "src > dst:"
        # Example: 192.168.1.5.52341 > 142.250.x.x.443: ...
        # Or: 2409:4091:801b:a410:edc7:b7d6:b8db:2a1f.57956 > 2001:4860:4844:400::.443: ...
        # Or ICMP: 192.168.1.5 > 8.8.8.8: ICMP echo request...
        flow_match = re.match(r"^([^\s>]+)\s*>\s*(\S+):\s*(.*)$", remainder)
        if flow_match:
            src_str = flow_match.group(1).strip()
            dst_str = flow_match.group(2).strip()
            details = flow_match.group(3).strip()

            src_ip, src_port = self._split_ip_port(src_str, ip_version)
            dst_ip, dst_port = self._split_ip_port(dst_str, ip_version)
            packet["src_ip"] = src_ip
            packet["src_port"] = src_port
            packet["dst_ip"] = dst_ip
            packet["dst_port"] = dst_port

            # Check ICMP / ICMP6
            if "ICMP" in details or "ICMP6" in details or "echo request" in details or "echo reply" in details:
                packet["protocol"] = "ICMP"
                packet["info"] = details
                if "echo request" in details:
                    packet["flags"] = "Echo Request"
                elif "echo reply" in details:
                    packet["flags"] = "Echo Reply"
                else:
                    packet["flags"] = "Control"
                len_m = re.search(r"length\s+(\d+)", details)
                if len_m:
                    packet["length"] = int(len_m.group(1))
                return packet

            # Check IGMP
            if "igmp" in details.lower():
                packet["protocol"] = "IGMP"
                packet["info"] = details
                return packet

            # Port-based protocol deduction (DNS, HTTP, HTTPS)
            ports = {str(src_port), str(dst_port)}
            if "53" in ports or "5353" in ports:
                packet["protocol"] = "DNS"
            elif "443" in ports or "8443" in ports:
                packet["protocol"] = "HTTPS"
            elif "80" in ports or "8080" in ports:
                packet["protocol"] = "HTTP"

            # Check TCP flags or characteristics
            # WinDump output for TCP:
            # Flags [P.], seq ..., ack ..., win ..., length ...
            # Or simplified: "Flags [S], seq 1234, win 65535, options [...], length 0"
            # Or ". ack 1 win 1045"
            # Or "P 1453556089:1453556223(134) ack 1175138440 win 1893"
            flags_m = re.search(r"Flags\s*\[([^\]]+)\]", details)
            if flags_m:
                raw_flags = flags_m.group(1)
                packet["flags"] = self._format_tcp_flags(raw_flags)
                if packet["protocol"] == "OTHER":
                    packet["protocol"] = "TCP"
            elif re.search(r"\b(ack\s+\d+|seq\s+\d+|win\s+\d+)\b", details):
                if packet["protocol"] == "OTHER":
                    packet["protocol"] = "TCP"
                # Check for single char flags like "P " or ". " or "S "
                flag_char_m = re.match(r"^([FSRPAU.]+)\s+", details)
                if flag_char_m:
                    packet["flags"] = self._format_tcp_flags(flag_char_m.group(1))
                else:
                    packet["flags"] = "ACK"

            # Check for UDP
            if "UDP" in details or ("UDP," in line) or (packet["protocol"] == "DNS" and packet["protocol"] != "TCP"):
                if packet["protocol"] == "OTHER":
                    packet["protocol"] = "UDP"

            # Extract length if present
            len_m = re.search(r"length\s+(\d+)", details)
            if len_m:
                packet["length"] = int(len_m.group(1))
            else:
                # Check for "(134)" payload length in seq/ack
                len_paren_m = re.search(r"\(\s*(\d+)\s*\)", details)
                if len_paren_m:
                    packet["length"] = int(len_paren_m.group(1))

            # Formulate readable info
            if packet["protocol"] == "DNS":
                dns_query = re.search(r"([A-Z0-9]+\?\s+[^\s]+)", details)
                if dns_query:
                    packet["info"] = f"DNS Query: {dns_query.group(1)}"
                else:
                    packet["info"] = details[:120]
            elif packet["protocol"] in ("TCP", "HTTPS", "HTTP"):
                packet["info"] = f"{packet['flags']} {details[:100]}"
            else:
                packet["info"] = details[:120]

            return packet

        # Fallback for unexpected formats
        return packet

    def _split_ip_port(self, host_port: str, ip_version: str):
        # In WinDump output:
        # IPv4: 192.168.1.5.443 -> IP: 192.168.1.5, Port: 443
        # IPv6: 2001:db8::1.443 -> IP: 2001:db8::1, Port: 443
        # Host without port: 192.168.1.1 -> IP: 192.168.1.1, Port: "-"
        host_port = host_port.strip()
        if ip_version == "IPv4":
            parts = host_port.split(".")
            if len(parts) == 5:
                # 4 octets + port
                return ".".join(parts[:4]), parts[4]
            return host_port, "-"
        else: # IPv6
            # In WinDump IPv6, last dot often separates port: "2409:4091:...b:2a1f.57956"
            if "." in host_port and ":" in host_port:
                last_dot = host_port.rfind(".")
                possible_port = host_port[last_dot+1:]
                if possible_port.isdigit():
                    return host_port[:last_dot], possible_port
            return host_port, "-"

    def _format_tcp_flags(self, raw_flags: str) -> str:
        flags = []
        if "S" in raw_flags:
            flags.append("SYN")
        if "F" in raw_flags:
            flags.append("FIN")
        if "R" in raw_flags:
            flags.append("RST")
        if "P" in raw_flags:
            flags.append("PSH")
        if "." in raw_flags or "A" in raw_flags:
            flags.append("ACK")
        if "U" in raw_flags:
            flags.append("URG")
        return "/".join(flags) if flags else raw_flags
