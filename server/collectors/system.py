"""Colector de la Orange Pi (o cualquier Linux) con psutil.

Solo lectura: no ejecuta nada que modifique el sistema. El estado de servicios se
consulta con `systemctl is-active`, que no requiere privilegios.
"""
from __future__ import annotations

import platform
import shutil
import socket
import subprocess
import time
from typing import Any

import psutil

_last_net: tuple[float, int, int] | None = None


def _net_rate() -> dict[str, float | None]:
    global _last_net
    io = psutil.net_io_counters()
    now = time.monotonic()
    rate = {"rx_mbps": None, "tx_mbps": None}
    if _last_net:
        dt = now - _last_net[0]
        if dt > 0:
            rate["rx_mbps"] = round((io.bytes_recv - _last_net[1]) * 8 / dt / 1e6, 2)
            rate["tx_mbps"] = round((io.bytes_sent - _last_net[2]) * 8 / dt / 1e6, 2)
    _last_net = (now, io.bytes_recv, io.bytes_sent)
    rate["rx_total_gb"] = round(io.bytes_recv / 1e9, 2)
    rate["tx_total_gb"] = round(io.bytes_sent / 1e9, 2)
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
