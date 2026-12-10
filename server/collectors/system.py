"""Colector de la Orange Pi (o cualquier Linux) con psutil.

Solo lectura: no ejecuta nada que modifique el sistema. El estado de servicios se
consulta con `systemctl is-active`, que no requiere privilegios.
"""
from __future__ import annotations

import json
import platform
import re
import threading
import shutil
import socket
import subprocess
import time
from typing import Any

import psutil

_last_net = None
_net_lock = threading.Lock()
_probe = {}
_probe_at = 0.0
_probe_running = False

def _probe_internet():
    global _probe, _probe_at, _probe_running
    try:
        r = subprocess.run(["ping", "-n", "-c", "3", "-W", "2", "1.1.1.1"], capture_output=True, text=True, timeout=9)
        loss = re.search(r"([\d.]+)% packet loss", r.stdout)
        avg = re.search(r"= [\d.]+/([\d.]+)/", r.stdout)
        _probe = {"loss": float(loss.group(1)) if loss else None, "latency": float(avg.group(1)) if avg else None}
    except (OSError, subprocess.SubprocessError):
        _probe = {"loss": None, "latency": None}
    finally:
        _probe_at = time.monotonic()
        _probe_running = False

def _net_rate():
    global _last_net, _probe_running
    with _net_lock:
        now = time.monotonic()
        counters = psutil.net_io_counters(pernic=True)
        stats = psutil.net_if_stats()
        addresses = {}
        try:
            result = subprocess.run(["ip", "-j", "-4", "addr", "show"], capture_output=True, text=True, timeout=2, check=True)
            for entry in json.loads(result.stdout):
                addresses[entry["ifname"]] = next((a["local"] for a in entry.get("addr_info", []) if a.get("family") == "inet"), None)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            pass
        primary = None
        try:
            with open("/proc/net/route") as routes:
                for line in routes:
                    fields = line.split()
                    if len(fields)>3 and fields[1]=="00000000" and int(fields[3],16)&1:
                        primary=fields[0]
                        break
        except (OSError, ValueError):
            pass
        io = counters.get(primary)
        rate = {"rx_mbps": None, "tx_mbps": None, "primary": primary, "interfaces": []}
        if io:
            if _last_net and _last_net[0]==primary:
                dt=now-_last_net[1]
                if dt>=1:
                    rate["rx_mbps"]=round(max(0,io.bytes_recv-_last_net[2])*8/dt/1e6,3)
                    rate["tx_mbps"]=round(max(0,io.bytes_sent-_last_net[3])*8/dt/1e6,3)
                else:
                    rate.update(_last_net[4])
            if not _last_net or _last_net[0]!=primary or now-_last_net[1]>=1:
                _last_net=(primary,now,io.bytes_recv,io.bytes_sent,{"rx_mbps":rate["rx_mbps"],"tx_mbps":rate["tx_mbps"]})
            rate.update(rx_total_gb=round(io.bytes_recv/1e9,3),tx_total_gb=round(io.bytes_sent/1e9,3),speed=stats[primary].speed if primary in stats else None)
        for name, st in stats.items():
            if name=="lo" or name.startswith(("veth","br-")): continue
            rate["interfaces"].append({"name":name,"up":st.isup,"ip":addresses.get(name)})
        if not _probe_running and (not _probe_at or now-_probe_at>=30):
            _probe_running=True
            threading.Thread(target=_probe_internet,daemon=True).start()
        rate.update(_probe)
        return rate


def _temperatures() -> list[dict[str, Any]]:
    out = []
    try:
        temps = psutil.sensors_temperatures() or {}
    except (AttributeError, OSError):
        return out
    for chip, entries in temps.items():
        for e in entries:
            if e.current is None or e.current <= 0:
                continue
            out.append({"sensor": e.label or chip, "chip": chip, "celsius": round(e.current, 1)})
    return out


def _service_state(name: str) -> str:
    if not shutil.which("systemctl"):
        return "desconocido"
    try:
        r = subprocess.run(
            ["systemctl", "is-active", name], capture_output=True, text=True, timeout=3, check=False
        )
        return r.stdout.strip() or "desconocido"
    except (OSError, subprocess.SubprocessError):
        return "desconocido"


def collect(services: list[str]) -> dict[str, Any]:
    vm = psutil.virtual_memory()
    sw = psutil.swap_memory()
    disks = []
    seen = set()
    for p in psutil.disk_partitions(all=False):
        if p.device in seen or p.fstype in ("squashfs", "tmpfs", "overlay"):
            continue
        seen.add(p.device)
        try:
            u = psutil.disk_usage(p.mountpoint)
        except OSError:
            continue
        disks.append({
            "mount": p.mountpoint, "device": p.device, "fstype": p.fstype,
            "total_gb": round(u.total / 1e9, 1), "used_gb": round(u.used / 1e9, 1), "percent": u.percent,
        })

    try:
        load = [round(x, 2) for x in psutil.getloadavg()]
    except (AttributeError, OSError):
        load = None

    freq = None
    try:
        f = psutil.cpu_freq()
        freq = round(f.current) if f else None
    except (AttributeError, OSError, NotImplementedError):
        pass

    return {
        "hostname": socket.gethostname(),
        "os": f"{platform.system()} {platform.release()}",
        "arch": platform.machine(),
        "uptime_s": int(time.time() - psutil.boot_time()),
        "cpu": {
            "percent": psutil.cpu_percent(interval=0.3),
            "per_core": psutil.cpu_percent(interval=None, percpu=True),
            "cores": psutil.cpu_count(logical=True),
            "freq_mhz": freq,
            "load": load,
        },
        "memory": {
            "total_gb": round(vm.total / 1e9, 2), "used_gb": round((vm.total - vm.available) / 1e9, 2),
            "percent": vm.percent, "swap_percent": sw.percent,
        },
        "disks": disks,
        "temperatures": _temperatures(),
        "network": _net_rate(),
        "processes": len(psutil.pids()),
        "services": [{"name": s, "state": _service_state(s)} for s in services],
    }
