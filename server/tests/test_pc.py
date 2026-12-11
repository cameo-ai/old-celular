import hashlib
import hmac
import json
from pathlib import Path
import re
import tempfile
import time

from fastapi.testclient import TestClient
from api import pc
from main import app


def main():
    key = b"a" * 64
    with tempfile.TemporaryDirectory() as d:
        pc.KEY_FILE = Path(d) / "key"
        pc.KEY_FILE.write_bytes(key + b"\n")
        good = {"Authorization":"Bearer test-panel-token"}
        windows = {"version":1,"cpu_pct":18,"gpu_pct":24,"gpu_name":"GeForce RTX 5060","ram_used_gib":12.4,"ram_total_gib":32,"disk_pct":62,"drive":"C:","gpu_c":54,"disk_health":"healthy"}
        with TestClient(app,client=("127.0.0.1",41000)) as c:
            def send(data,ts=None,key_override=key):
                stamp=str(int(time.time()) if ts is None else ts)
                raw=data if isinstance(data,bytes) else json.dumps(data).encode()
                mac=hmac.new(key_override,stamp.encode()+b"\n"+raw,hashlib.sha256).hexdigest()
                return c.post("/api/pc/telemetry",content=raw,headers={"X-SmartPanel-Time":stamp,"X-SmartPanel-Signature":mac})
            assert c.get("/api/pc").status_code==401
            assert c.get("/api/pc",headers=good).json()["data"]["state"]=="waiting"
            assert send(windows,key_override=b"test-panel-token").status_code==401
            assert send(windows,ts=int(time.time())-120).status_code==401
            assert send(b"x"*4097).status_code==413
            assert send({**windows,"cpu_pct":101}).status_code==422
            assert send({**windows,"cpu_pct":True}).status_code==422
            assert send({**windows,"shell":"fake field"}).status_code==422
            assert send({"version":1}).status_code==422
            stamp=int(time.time())
            assert send(windows,stamp).status_code==202
            assert send(windows,stamp).status_code==409
            assert send(windows,stamp+1).status_code==429
            result=c.get("/api/pc",headers=good)
            assert result.headers["cache-control"]=="no-store"
            data=result.json()["data"]
            assert data["state"]=="live" and data["metrics"]["drive"]=="C:" and "cpu_c" not in data["metrics"]
            _ts,_stamp,_values=pc._last
            pc._last=(time.time()-76,_stamp,_values)
            assert c.get("/api/pc",headers=good).json()["data"]=={"state":"stale","metrics":{}}
            pc.KEY_FILE.unlink()
            assert send(windows).status_code==503
        with TestClient(app,client=("203.0.113.5",41000)) as c:
            assert c.get("/api/pc",headers=good).status_code==403
    print("PASS: waiting/live/stale, separate authentication, invalid payload, replay, rate limit and network guard")


if __name__ == "__main__":
    main()
