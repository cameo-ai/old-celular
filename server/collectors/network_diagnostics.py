"""Read-only link diagnostics. No privileged probes or changes to network settings."""
from __future__ import annotations

import ipaddress
import os
import re
import socket
import struct
import subprocess
import threading
import time
from collections import deque

import psutil

_PUBLIC = '1.1.1.1'
_PERIOD = 60.0
_MAX_AGE = 155.0
_LOCK = threading.Lock()
_LAST_PROBE = 0.0
_RUNNING = False
_PROBE_KEY: tuple[str, str] | None = None
_CHECKS: dict[str, dict] = {}
_LINK_WINDOW: deque[tuple[float, tuple[int, int, int, int]]] = deque(maxlen=35)
_LINK_NAME = ''
_FIELDS = ('errin', 'errout', 'dropin', 'dropout')
_COUNT = re.compile(r'(\d+)\s+packets? transmitted,\s*(\d+)\s+(?:packets?\s+)?received')
_RTT = re.compile(r'=\s*[\d.]+/([\d.]+)/[\d.]+(?:/([\d.]+))?\s*ms')


def default_route(preferred: str | None = None) -> tuple[str, str]:
    """Read the kernel IPv4 routes without invoking netlink in the service."""
    found: list[tuple[int, str, str]] = []
    try:
        with open('/proc/net/route', encoding='ascii') as file:
            for line in file:
                f = line.split()
                try:
                    if len(f) < 8 or f[1] != '00000000' or f[7] != '00000000' or not int(f[3], 16) & 1:
                        continue
                    addr = socket.inet_ntoa(struct.pack('<I', int(f[2], 16)))
                    name = f[0]
                    if re.fullmatch(r'[A-Za-z0-9_.:@-]{1,32}', name) and name not in ('.', '..'):
                        found.append((int(f[6]), name, '' if addr == '0.0.0.0' else addr))
                except (ValueError, OverflowError, struct.error):
                    continue
    except (OSError, UnicodeError):
        return ('', '')
    if not found:
        return ('', '')
    matches = [x for x in found if x[1] == preferred] if preferred else []
    _, name, gateway = min(matches or found)
    return (name, gateway)


def _parse_probe(stdout: str) -> dict:
    packets, timing = _COUNT.search(stdout), _RTT.search(stdout)
    if not packets:
        return {'state': 'unavailable', 'reason': 'no_statistics'}
    sent, received = map(int, packets.groups())
    if sent < 1 or not 0 <= received <= sent:
        return {'state': 'unavailable', 'reason': 'no_statistics'}
    avg, variation = (None, None)
    if timing and received:
        try:
            avg = float(timing[1])
            variation = float(timing[2]) if timing[2] and received >= 2 else None
        except ValueError:
            avg, variation = None, None
    return {
        'state': 'response' if received else 'no_reply',
        'sent': sent, 'received': received,
        'loss_pct': round((sent-received)*100/sent, 1),
        'latency_ms': avg, 'variation_ms': variation,
    }


def _probe(target: str) -> dict:
    if not target:
        return {'state': 'no_target'}
    ipaddress.IPv4Address(target)
    try:
        process = subprocess.run(
            ['ping', '-n', '-c', '3', '-W', '1', '-w', '5', target],
            capture_output=True, text=True, errors='replace',
            timeout=6, check=False, env={**os.environ, 'LC_ALL':'C'},
        )
        if process.returncode in (0, 1):
            return _parse_probe(process.stdout)
        err = process.stderr.lower()
        reason = 'permission' if 'permission' in err or 'operation not permitted' in err else 'probe_failed'
    except FileNotFoundError:
        reason = 'no_ping'
    except subprocess.TimeoutExpired:
        reason = 'timeout'
    except OSError:
        reason = 'probe_failed'
    return {'state': 'unavailable', 'reason': reason}


def _run(key: tuple[str, str]) -> None:
    global _CHECKS, _RUNNING
    result: dict[str, dict] = {}
    try:
        result = {'gateway': _probe(key[1]), 'internet': _probe(_PUBLIC)}
        for item in result.values():
            item['at'] = int(time.time())
    except (ValueError, OSError):
        result = {}
    finally:
        with _LOCK:
            if _PROBE_KEY == key:
                _CHECKS = result
            _RUNNING = False


def _link_delta(name: str, now: float) -> dict:
    global _LINK_NAME
    if name != _LINK_NAME:
        _LINK_NAME = name
        _LINK_WINDOW.clear()
    if not name:
        return {}
    try:
        c = psutil.net_io_counters(pernic=True, nowrap=False).get(name)
        values = tuple(getattr(c, field) for field in _FIELDS)
        if any(type(v) is not int or v < 0 for v in values):
            raise ValueError('invalid counters')
    except (OSError, AttributeError, ValueError, TypeError):
        _LINK_WINDOW.clear()
        return {}
    if _LINK_WINDOW and (
        now - _LINK_WINDOW[-1][0] > 75 or any(v < old for v, old in zip(values,_LINK_WINDOW[-1][1]))
    ):
        _LINK_WINDOW.clear()
    if not _LINK_WINDOW or now-_LINK_WINDOW[-1][0] >= 2:
        _LINK_WINDOW.append((now,values))
    while len(_LINK_WINDOW) > 1 and now-_LINK_WINDOW[0][0] > 60:
        _LINK_WINDOW.popleft()
    if len(_LINK_WINDOW) < 2:
        return {}
    first, latest = _LINK_WINDOW[0], _LINK_WINDOW[-1]
    if latest[0]-first[0] < 2:
        return {}
    return {
        'seconds': round(latest[0]-first[0]),
        **{k: v-p for k, v, p in zip(_FIELDS,latest[1],first[1])},
    }


def read(network: dict) -> dict:
    global _PROBE_KEY, _LAST_PROBE, _RUNNING, _CHECKS
    iface, gateway = default_route(network.get('primary'))
    key = (iface, gateway)
    now = time.monotonic()
    with _LOCK:
        if _PROBE_KEY != key:
            _PROBE_KEY, _LAST_PROBE, _CHECKS = key, 0.0, {}
        if not _RUNNING and (not _LAST_PROBE or now-_LAST_PROBE >= _PERIOD):
            _RUNNING, _LAST_PROBE = True, now
            try:
                threading.Thread(target=_run, args=(key,), daemon=True).start()
            except RuntimeError:
                _RUNNING = False
        checks = _CHECKS if _LAST_PROBE and now-_LAST_PROBE <= _MAX_AGE else {}
        return {
            'interface': iface or None,
            'gateway': {'target': gateway or None, **checks.get('gateway', {'state': 'pending' if gateway else 'no_target'})},
            'internet': {'target': _PUBLIC, **checks.get('internet', {'state': 'pending'})},
            'link': _link_delta(iface, now),
        }


def attach(data: dict) -> dict:
    network = data.get('network')
    if not isinstance(network, dict):
        return data
    diag = read(network)
    network['diagnostics'] = diag
    check = diag['internet']
    if check.get('state') in ('response', 'no_reply') and network.get('loss') is None:
        network['loss'] = check.get('loss_pct')
        network['latency'] = check.get('latency_ms')
    return data
