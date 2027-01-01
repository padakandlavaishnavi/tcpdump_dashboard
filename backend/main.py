import os
import asyncio
from contextlib import asynccontextmanager
from typing import Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from capture_manager import CaptureManager, CAPTURES_DIR

manager = CaptureManager()

@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # Shutdown hook
    await manager.stop_capture()

app = FastAPI(title="TCPDump Dashboard API", version="1.0.0", lifespan=lifespan)

# Allow local frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class StartCaptureRequest(BaseModel):
    interface_id: int
    filter: Optional[str] = ""

class StartPcapRequest(BaseModel):
    interface_id: Optional[int] = None
    filter: Optional[str] = ""

@app.get("/api/interfaces")
def get_interfaces():
    interfaces = manager.get_interfaces()
    return {"interfaces": interfaces}

@app.get("/api/capture/status")
def get_status():
    return {
        "is_capturing": manager.is_capturing,
        "is_recording_pcap": manager.is_recording_pcap,
        "current_interface": manager.current_interface,
        "current_filter": manager.current_filter,
        "stats": manager._get_current_summary(),
        "traffic_history": list(manager.traffic_history)
    }

@app.get("/api/capture/packets")
def get_packets(limit: int = 100):
    packets = list(manager.recent_packets)
    return {"packets": packets[-limit:]}

@app.post("/api/capture/start")
async def start_capture(req: StartCaptureRequest):
    result = await manager.start_capture(req.interface_id, req.filter or "")
    return result

@app.post("/api/capture/stop")
async def stop_capture():
    result = await manager.stop_capture()
    return result

@app.post("/api/pcap/start")
async def start_pcap(req: StartPcapRequest):
    result = await manager.start_pcap_recording(req.interface_id, req.filter or "")
    return result

@app.post("/api/pcap/stop")
async def stop_pcap():
    result = await manager.stop_pcap_recording()
    return result

@app.get("/api/pcap/list")
def list_pcaps():
    return {"files": manager.list_pcap_files()}

@app.get("/api/pcap/download/{filename}")
def download_pcap(filename: str):
    # Sanitize filename
    safe_name = os.path.basename(filename)
    filepath = os.path.join(CAPTURES_DIR, safe_name)
    if not os.path.exists(filepath) or not safe_name.endswith(".pcap"):
        raise HTTPException(status_code=404, detail="PCAP file not found")
    return FileResponse(
        filepath,
        media_type="application/vnd.tcpdump.pcap",
        filename=safe_name
    )

@app.websocket("/ws/live")
async def websocket_live_packets(websocket: WebSocket):
    await websocket.accept()
    queue = manager.add_subscriber()
    
    # Send initial state
    try:
        initial_payload = {
            "type": "init",
            "recent_packets": list(manager.recent_packets)[-100:],
            "stats": manager._get_current_summary(),
            "traffic_history": list(manager.traffic_history)
        }
        await websocket.send_json(initial_payload)
        
        while True:
            # Wait for next event or client message
            try:
                # Use wait_for so we can detect disconnects periodically
                msg = await asyncio.wait_for(queue.get(), timeout=1.0)
                await websocket.send_json(msg)
            except asyncio.TimeoutError:
                # Keep-alive check
                pass
    except WebSocketDisconnect:
        pass
    except Exception as e:
        print("WebSocket client exception:", e)
    finally:
        manager.remove_subscriber(queue)

from fastapi.staticfiles import StaticFiles

FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.exists(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
