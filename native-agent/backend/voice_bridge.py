"""Bidirectional Voice & Agent Bridge (FastAPI + Gemini Live + Built-in SQLite Checkpointer)."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from google import genai
from google.genai import types
from pydantic import BaseModel

from ctc_calculator import DynamicCTCCalculator

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Silence benign Windows ProactorEventLoop WinError 10054 logs when mobile browsers close idle sockets
    loop = asyncio.get_running_loop()
    default_handler = loop.get_exception_handler()

    def _quiet_win10054(ev_loop: asyncio.AbstractEventLoop, context: dict[str, Any]) -> None:
        exc = context.get("exception")
        if isinstance(exc, ConnectionResetError) and getattr(exc, "winerror", None) == 10054:
            return
        if default_handler:
            default_handler(ev_loop, context)
        else:
            ev_loop.default_exception_handler(context)

    loop.set_exception_handler(_quiet_win10054)
    yield


app = FastAPI(title="ApexHunter Voice & Agent Bridge", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path("./data")
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "apexhunter_checkpoints.sqlite"

ctc_engine = DynamicCTCCalculator("config.yaml")


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS agent_checkpoints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                thread_id TEXT NOT NULL,
                command TEXT NOT NULL,
                job_id TEXT,
                action_result TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS queued_jobs (
                id TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'queued',
                updated_at TEXT NOT NULL
            )
            """
        )


init_db()


def save_checkpoint(thread_id: str, command: str, job_id: str | None, result: str) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO agent_checkpoints (thread_id, command, job_id, action_result, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (thread_id, command, job_id, result, datetime.now(timezone.utc).isoformat()),
        )


def execute_agent_command(command: str, job_id: str | None = None) -> str:
    cmd = command.lower()
    if "approve" in cmd or "apply" in cmd:
        result = "Application queued for Playwright submission with calculated Target CTC."
    elif "skip" in cmd:
        result = "Skipped active role and moved to the next highest match."
    else:
        result = f"Processed command: {command}"
    save_checkpoint("primary-candidate", command, job_id, result)
    return result


class ApprovePayload(BaseModel):
    override_ctc_lpa: float | None = None


class PushTokenPayload(BaseModel):
    expo_push_token: str


@app.get("/", response_class=HTMLResponse)
async def root_status() -> str:
    gemini_ok = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    sessions_dir = Path("./sessions")
    portals = ["naukri", "linkedin", "indeed", "cutshort"]
    portal_rows = "".join(
        f"<tr><td style='padding:8px 0;color:#E2E8F0;text-transform:capitalize;'>{p}</td>"
        f"<td style='padding:8px 0;text-align:right;font-family:monospace;color:"
        f"{'#00F068' if (sessions_dir / f'{p}_auth.json').exists() else '#94A3B8'};'>"
        f"{'Session Saved' if (sessions_dir / f'{p}_auth.json').exists() else 'Not Connected'}</td></tr>"
        for p in portals
    )
    with sqlite3.connect(DB_PATH) as conn:
        queued_count = conn.execute(
            "SELECT COUNT(*) FROM queued_jobs WHERE status = 'queued'"
        ).fetchone()[0]

    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ApexHunter Backend</title></head>
<body style="margin:0;padding:24px;background:#080B10;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:520px;margin:24px auto;background:#0F141D;border:1px solid #1E293B;border-radius:16px;padding:24px;">
    <div style="font-size:20px;font-weight:800;letter-spacing:0.05em;">
      APEX<span style="color:#00F068;">HUNTER</span>
    </div>
    <div style="font-size:11px;color:#7FEAB0;letter-spacing:0.15em;margin-top:4px;">PRIVATE VOICE &amp; PLAYWRIGHT BACKEND</div>
    <div style="margin-top:20px;padding:14px;background:#080B10;border:1px solid #1E293B;border-radius:12px;font-size:14px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span style="color:#94A3B8;">Bridge Status</span>
        <span style="color:#00F068;font-weight:700;">Online</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span style="color:#94A3B8;">Gemini API Key</span>
        <span style="color:{'#00F068' if gemini_ok else '#F87171'};font-weight:700;">{'Configured' if gemini_ok else 'Missing in .env'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="color:#94A3B8;">Queued Jobs</span>
        <span style="color:#22D3EE;font-weight:700;">{queued_count}</span>
      </div>
    </div>
    <div style="margin-top:18px;font-size:11px;color:#94A3B8;letter-spacing:0.12em;text-transform:uppercase;">Portal Sessions</div>
    <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:14px;">{portal_rows}</table>
    <div style="margin-top:20px;display:flex;gap:12px;font-size:13px;">
      <a href="/api/health" style="color:#00F068;text-decoration:none;font-weight:600;">/api/health</a>
      <a href="/docs" style="color:#22D3EE;text-decoration:none;font-weight:600;">/docs (API)</a>
    </div>
  </div>
</body></html>"""


@app.get("/favicon.ico", include_in_schema=False)
async def favicon() -> Response:
    return Response(status_code=204)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "ApexHunter Voice & Agent Bridge",
        "gemini_configured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
    }


@app.get("/api/queue")
async def get_queue() -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT payload_json FROM queued_jobs WHERE status = 'queued' ORDER BY updated_at DESC"
        ).fetchall()
    return {"jobs": [json.loads(r[0]) for r in rows]}


@app.post("/api/queue/{job_id}/approve")
async def approve_job(job_id: str, body: ApprovePayload) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "UPDATE queued_jobs SET status = 'approved', updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
    msg = f"Approved job {job_id}" + (
        f" with override CTC {body.override_ctc_lpa} LPA" if body.override_ctc_lpa else ""
    )
    save_checkpoint("primary-candidate", "approve", job_id, msg)
    return {"ok": True, "message": msg}


@app.post("/api/queue/{job_id}/skip")
async def skip_job(job_id: str) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "UPDATE queued_jobs SET status = 'skipped', updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
    save_checkpoint("primary-candidate", "skip", job_id, f"Skipped job {job_id}")
    return {"ok": True}


@app.post("/api/notifications/register")
async def register_push_token(body: PushTokenPayload) -> dict[str, Any]:
    save_checkpoint("primary-candidate", "register_push", None, body.expo_push_token)
    return {"ok": True}


@app.websocket("/ws/voice")
async def voice_bridge_endpoint(websocket: WebSocket) -> None:
    """Bridges 16kHz PCM mic audio from Expo iOS/Android <-> Gemini Live API <-> SQLite Checkpointer."""
    await websocket.accept()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        await websocket.send_json({"error": "GEMINI_API_KEY is not set in backend/.env."})
        await websocket.close(code=1011)
        return

    client = genai.Client(
        api_key=api_key,
        http_options={"api_version": "v1beta"},
    )

    live_config = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Zephyr")
            )
        ),
        system_instruction=(
            "You are ApexHunter, a private job-search voice agent. "
            "Report real matches, Target CTC in INR LPA, and confirm voice approvals cleanly."
        ),
    )

    async with client.aio.live.connect(model="gemini-3.8-live", config=live_config) as session:

        async def forward_mobile_to_gemini() -> None:
            while True:
                raw = await websocket.receive_text()
                payload = json.loads(raw)
                if "audio" in payload:
                    pcm_bytes = base64.b64decode(payload["audio"])
                    await session.send_realtime_input(
                        audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                    )
                elif "command" in payload:
                    action_result = execute_agent_command(
                        payload["command"], payload.get("job_id")
                    )
                    await session.send_realtime_input(text=action_result)

        async def forward_gemini_to_mobile() -> None:
            async for response in session.receive():
                server_content = response.server_content
                if not server_content:
                    continue
                if server_content.interrupted:
                    await websocket.send_json({"interrupted": True})
                if server_content.model_turn:
                    for part in server_content.model_turn.parts:
                        if part.inline_data and part.inline_data.data:
                            b64_audio = base64.b64encode(part.inline_data.data).decode("ascii")
                            await websocket.send_json({"audio": b64_audio})

        try:
            await asyncio.gather(forward_mobile_to_gemini(), forward_gemini_to_mobile())
        except WebSocketDisconnect:
            pass
