"""
Transcription service using OpenAI Whisper API.
Handles large audio files by processing them in chunks.
Configured for Portuguese (pt) language.
"""

import os
import logging
from pathlib import Path
from openai import AsyncOpenAI
from models.schemas import TranscriptionChunk

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# Whisper prompt to improve accuracy for SaaS/tech terminology in Portuguese
WHISPER_PROMPT = (
    "Esta é uma sessão de onboarding de uma ferramenta SaaS. "
    "O conteúdo inclui terminologia técnica de software, produto digital, "
    "funcionalidades de sistema, configurações e fluxos de trabalho. "
    "Transcreva com precisão incluindo termos técnicos em inglês quando necessário."
)


async def transcribe_chunk(
    audio_path: str,
    start_time: float,
    chunk_index: int
) -> TranscriptionChunk:
    """
    Transcribe a single audio chunk using OpenAI Whisper API.

    Args:
        audio_path: Path to the audio chunk file
        start_time: Start time offset of this chunk in the original audio (seconds)
        chunk_index: Index of this chunk (for ordering)

    Returns:
        TranscriptionChunk with text and timing information
    """
    audio_path = Path(audio_path)
    file_size_mb = audio_path.stat().st_size / (1024 * 1024)

    logger.info(f"Transcribing chunk {chunk_index} ({file_size_mb:.1f}MB): {audio_path.name}")

    with open(audio_path, "rb") as audio_file:
        response = await client.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file,
            language="pt",
            prompt=WHISPER_PROMPT,
            response_format="verbose_json",
            timestamp_granularities=["segment"]
        )

    # Combine all segments into full text
    full_text = response.text.strip()

    # Calculate end time from segments if available
    end_time = start_time
    if hasattr(response, "segments") and response.segments:
        last_segment = response.segments[-1]
        end_time = start_time + last_segment.get("end", 0)
    elif hasattr(response, "duration"):
        end_time = start_time + response.duration

    logger.info(f"Chunk {chunk_index} transcribed: {len(full_text)} characters")

    return TranscriptionChunk(
        index=chunk_index,
        start_time=start_time,
        end_time=end_time,
        text=full_text
    )


async def transcribe_audio_chunks(
    chunks: list[dict],
    progress_callback=None
) -> tuple[str, list[TranscriptionChunk]]:
    """
    Transcribe multiple audio chunks sequentially and combine results.

    Args:
        chunks: List of chunk dicts with 'path', 'start_time', 'end_time', 'index'
        progress_callback: Optional async callback(progress: int, message: str)

    Returns:
        Tuple of (full_transcript_text, list_of_TranscriptionChunks)
    """
    transcribed_chunks = []
    total = len(chunks)

    for i, chunk in enumerate(chunks):
        if progress_callback:
            progress = int(20 + (i / total) * 50)  # 20-70% range
            await progress_callback(
                progress,
                f"Transcrevendo parte {i + 1} de {total}..."
            )

        transcription = await transcribe_chunk(
            audio_path=chunk["path"],
            start_time=chunk["start_time"],
            chunk_index=chunk["index"]
        )
        transcribed_chunks.append(transcription)

    # Sort by index to ensure correct order
    transcribed_chunks.sort(key=lambda c: c.index)

    # Combine all text
    full_transcript = "\n\n".join(chunk.text for chunk in transcribed_chunks)

    return full_transcript, transcribed_chunks
