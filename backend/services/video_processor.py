"""
Handles video file processing: audio extraction using ffmpeg.
Requires ffmpeg to be installed on the system.
"""

import asyncio
import os
import logging
from pathlib import Path

logger = logging.getLogger(__name__)


async def extract_audio(video_path: str, output_dir: str) -> str:
    """
    Extract audio from a video file and convert to MP3 for efficient processing.

    Uses ffmpeg to extract audio at 64kbps mono, which is sufficient for
    speech recognition while keeping file sizes small (approx 0.48MB/min).

    Args:
        video_path: Path to input video file
        output_dir: Directory to save extracted audio

    Returns:
        Path to extracted audio file (MP3)
    """
    video_path = Path(video_path)
    audio_filename = video_path.stem + "_audio.mp3"
    audio_path = str(Path(output_dir) / audio_filename)

    cmd = [
        "ffmpeg",
        "-i", str(video_path),
        "-vn",                  # No video
        "-acodec", "libmp3lame",
        "-ac", "1",             # Mono channel
        "-ar", "16000",         # 16kHz sample rate (optimal for speech)
        "-ab", "64k",           # 64kbps bitrate (speech quality)
        "-y",                   # Overwrite output
        audio_path
    ]

    logger.info(f"Extracting audio from {video_path.name}")

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )

    stdout, stderr = await proc.communicate()

    if proc.returncode != 0:
        error_msg = stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffmpeg audio extraction failed: {error_msg}")

    logger.info(f"Audio extracted to {audio_path}")
    return audio_path


async def get_video_duration(video_path: str) -> float:
    """
    Get video duration in seconds using ffprobe.

    Args:
        video_path: Path to video file

    Returns:
        Duration in seconds
    """
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(video_path)
    ]

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )

    stdout, stderr = await proc.communicate()

    if proc.returncode != 0:
        logger.warning("Could not determine video duration")
        return 0.0

    try:
        return float(stdout.decode().strip())
    except (ValueError, AttributeError):
        return 0.0


async def split_audio(audio_path: str, output_dir: str, chunk_duration_seconds: int = 1200) -> list[dict]:
    """
    Split an audio file into chunks for Whisper API (max 25MB per request).
    At 64kbps mono, 20 minutes ≈ 9.6MB — safely under the 25MB limit.

    Args:
        audio_path: Path to audio file
        output_dir: Directory to save chunks
        chunk_duration_seconds: Duration of each chunk (default 20 minutes)

    Returns:
        List of dicts with 'path', 'start_time', 'end_time', 'index'
    """
    audio_path = Path(audio_path)
    chunks = []

    # Get total duration
    cmd_probe = [
        "ffprobe",
        "-v", "quiet",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(audio_path)
    ]

    proc = await asyncio.create_subprocess_exec(
        *cmd_probe,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )
    stdout, _ = await proc.communicate()

    try:
        total_duration = float(stdout.decode().strip())
    except (ValueError, AttributeError):
        total_duration = 0.0

    # If audio fits in one chunk, return it directly
    if total_duration <= chunk_duration_seconds:
        return [{
            "path": str(audio_path),
            "start_time": 0.0,
            "end_time": total_duration,
            "index": 0
        }]

    # Split into chunks
    start = 0
    index = 0

    while start < total_duration:
        end = min(start + chunk_duration_seconds, total_duration)
        chunk_filename = f"{audio_path.stem}_chunk_{index:03d}.mp3"
        chunk_path = str(Path(output_dir) / chunk_filename)

        cmd_split = [
            "ffmpeg",
            "-i", str(audio_path),
            "-ss", str(start),
            "-t", str(end - start),
            "-acodec", "copy",
            "-y",
            chunk_path
        ]

        proc = await asyncio.create_subprocess_exec(
            *cmd_split,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        _, stderr = await proc.communicate()

        if proc.returncode != 0:
            error_msg = stderr.decode("utf-8", errors="replace")
            raise RuntimeError(f"ffmpeg split failed for chunk {index}: {error_msg}")

        chunks.append({
            "path": chunk_path,
            "start_time": start,
            "end_time": end,
            "index": index
        })

        logger.info(f"Created audio chunk {index}: {start:.1f}s - {end:.1f}s")
        start = end
        index += 1

    return chunks
