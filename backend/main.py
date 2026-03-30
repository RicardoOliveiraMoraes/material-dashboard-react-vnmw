"""
Video Transcription & SaaS Onboarding Analysis Agent
FastAPI backend for processing large video files (500MB–1GB)
"""

import os
import uuid
import asyncio
import logging
import aiofiles
from pathlib import Path
from contextlib import asynccontextmanager
from dotenv import load_dotenv

from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

load_dotenv()

from models.schemas import JobStatus, JobStatusResponse, JobResult
from services.video_processor import extract_audio, get_video_duration, split_audio
from services.transcription import transcribe_audio_chunks
from services.analysis import analyze_onboarding_session

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)

# ─── Configuration ────────────────────────────────────────────────────────────

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "1024"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv", ".m4v"}

# ─── In-memory job store ────────────────────────────────────────────────────────
# In production, replace with Redis or a database

jobs: dict[str, dict] = {}


# ─── Lifespan ─────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    logger.info(f"Upload directory ready: {UPLOAD_DIR.resolve()}")
    yield
    logger.info("Shutting down")


# ─── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Video Transcription & Onboarding Analysis Agent",
    description="Recebe vídeos de sessões de onboarding SaaS, transcreve em português e analisa com base em melhores práticas.",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Helpers ──────────────────────────────────────────────────────────────────

def get_job(job_id: str) -> dict:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' não encontrado.")
    return job


async def update_job(job_id: str, **kwargs):
    if job_id in jobs:
        jobs[job_id].update(kwargs)


async def cleanup_job_files(job_id: str):
    """Remove temporary files after processing."""
    job = jobs.get(job_id)
    if not job:
        return

    for key in ("video_path", "audio_path"):
        path = job.get(key)
        if path and Path(path).exists():
            try:
                Path(path).unlink()
            except OSError:
                pass

    # Clean up audio chunks
    chunk_dir = UPLOAD_DIR / job_id
    if chunk_dir.exists():
        for f in chunk_dir.glob("*_chunk_*.mp3"):
            try:
                f.unlink()
            except OSError:
                pass
        try:
            chunk_dir.rmdir()
        except OSError:
            pass


# ─── Background Processing Pipeline ──────────────────────────────────────────

async def process_video(job_id: str, video_path: str):
    """
    Full processing pipeline:
    1. Get video duration
    2. Extract audio (ffmpeg)
    3. Split audio into chunks if needed
    4. Transcribe each chunk (OpenAI Whisper)
    5. Analyze transcript (Claude)
    """
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    async def update_progress(progress: int, message: str):
        await update_job(job_id, progress=progress, message=message)
        logger.info(f"[{job_id}] {progress}% - {message}")

    try:
        # ── Step 1: Get duration ─────────────────────────────────────────────
        await update_job(
            job_id,
            status=JobStatus.extracting_audio,
            progress=5,
            message="Analisando arquivo de vídeo..."
        )

        duration = await get_video_duration(video_path)
        await update_job(job_id, duration_seconds=duration)
        logger.info(f"[{job_id}] Video duration: {duration:.1f}s")

        # ── Step 2: Extract audio ────────────────────────────────────────────
        await update_progress(10, "Extraindo áudio do vídeo...")

        audio_path = await extract_audio(video_path, str(job_dir))
        await update_job(job_id, audio_path=audio_path)

        await update_progress(20, "Áudio extraído. Preparando para transcrição...")

        # ── Step 3: Split audio into chunks ──────────────────────────────────
        chunks = await split_audio(audio_path, str(job_dir))
        logger.info(f"[{job_id}] Audio split into {len(chunks)} chunk(s)")

        # ── Step 4: Transcribe ───────────────────────────────────────────────
        await update_job(
            job_id,
            status=JobStatus.transcribing,
            progress=20,
            message=f"Iniciando transcrição ({len(chunks)} parte(s))..."
        )

        transcript, chunks_data = await transcribe_audio_chunks(
            chunks,
            progress_callback=update_progress
        )

        await update_job(
            job_id,
            transcript=transcript,
            transcript_chunks=[c.model_dump() for c in chunks_data],
            progress=70,
            message="Transcrição concluída. Iniciando análise de onboarding..."
        )

        # ── Step 5: Analyze ──────────────────────────────────────────────────
        await update_job(
            job_id,
            status=JobStatus.analyzing,
            progress=70,
            message="Analisando sessão com IA..."
        )

        analysis = await analyze_onboarding_session(
            transcript,
            progress_callback=update_progress
        )

        # ── Done ─────────────────────────────────────────────────────────────
        await update_job(
            job_id,
            status=JobStatus.completed,
            progress=100,
            message="Processamento concluído!",
            analysis=analysis.model_dump()
        )

        logger.info(f"[{job_id}] Processing complete. Score: {analysis.overall_score}/100")

    except Exception as e:
        logger.exception(f"[{job_id}] Processing failed: {e}")
        await update_job(
            job_id,
            status=JobStatus.failed,
            progress=0,
            message="Falha no processamento.",
            error=str(e)
        )
    finally:
        await cleanup_job_files(job_id)


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "video-transcription-agent"}


@app.post("/upload", response_model=JobStatusResponse, status_code=202)
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """
    Upload a video file for transcription and onboarding analysis.

    Accepts video files up to 1GB. Processing is asynchronous — use the
    returned job_id to poll /status/{job_id} and retrieve results at /result/{job_id}.
    """
    # Validate file extension
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato não suportado: '{suffix}'. Use: {', '.join(sorted(ALLOWED_VIDEO_EXTENSIONS))}"
        )

    job_id = str(uuid.uuid4())
    video_filename = f"{job_id}{suffix}"
    video_path = str(UPLOAD_DIR / video_filename)

    # Stream file to disk to support large files without loading into memory
    logger.info(f"[{job_id}] Receiving upload: {file.filename}")
    total_bytes = 0
    max_bytes = MAX_FILE_SIZE_MB * 1024 * 1024

    async with aiofiles.open(video_path, "wb") as out:
        while True:
            chunk = await file.read(1024 * 1024)  # 1MB chunks
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > max_bytes:
                await out.close()
                Path(video_path).unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"Arquivo muito grande. Limite: {MAX_FILE_SIZE_MB}MB."
                )
            await out.write(chunk)

    size_mb = total_bytes / (1024 * 1024)
    logger.info(f"[{job_id}] Upload complete: {size_mb:.1f}MB saved to {video_path}")

    # Initialize job record
    jobs[job_id] = {
        "job_id": job_id,
        "status": JobStatus.pending,
        "progress": 0,
        "message": "Upload recebido. Iniciando processamento...",
        "video_path": video_path,
        "audio_path": None,
        "duration_seconds": None,
        "transcript": None,
        "transcript_chunks": None,
        "analysis": None,
        "error": None,
        "original_filename": file.filename,
        "size_mb": round(size_mb, 2)
    }

    # Queue background processing
    background_tasks.add_task(process_video, job_id, video_path)

    return JobStatusResponse(
        job_id=job_id,
        status=JobStatus.pending,
        progress=0,
        message="Upload recebido. Processamento iniciado."
    )


@app.get("/status/{job_id}", response_model=JobStatusResponse)
async def get_job_status(job_id: str):
    """Poll the processing status of a job."""
    job = get_job(job_id)
    return JobStatusResponse(
        job_id=job_id,
        status=job["status"],
        progress=job["progress"],
        message=job["message"],
        error=job.get("error")
    )


@app.get("/result/{job_id}", response_model=JobResult)
async def get_job_result(job_id: str):
    """Retrieve the full result of a completed job."""
    job = get_job(job_id)

    if job["status"] not in (JobStatus.completed, JobStatus.failed):
        raise HTTPException(
            status_code=202,
            detail=f"Job ainda em processamento. Status: {job['status']} ({job['progress']}%)"
        )

    from models.schemas import TranscriptionChunk, OnboardingAnalysis

    transcript_chunks = None
    if job.get("transcript_chunks"):
        transcript_chunks = [TranscriptionChunk(**c) for c in job["transcript_chunks"]]

    analysis = None
    if job.get("analysis"):
        analysis = OnboardingAnalysis(**job["analysis"])

    return JobResult(
        job_id=job_id,
        status=job["status"],
        transcript=job.get("transcript"),
        transcript_chunks=transcript_chunks,
        analysis=analysis,
        duration_seconds=job.get("duration_seconds"),
        error=job.get("error")
    )


@app.get("/jobs", response_model=list[JobStatusResponse])
async def list_jobs():
    """List all jobs and their statuses."""
    return [
        JobStatusResponse(
            job_id=j["job_id"],
            status=j["status"],
            progress=j["progress"],
            message=j["message"],
            error=j.get("error")
        )
        for j in jobs.values()
    ]
