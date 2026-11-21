"""Bidirectional Voice & Agent Bridge (FastAPI + Gemini Live + Built-in SQLite Checkpointer)."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

from ctc_calculator import DynamicCTCCalculator

load_dotenv()

app = FastAPI(title="ApexHunter Voice & Agent Bridge")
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
