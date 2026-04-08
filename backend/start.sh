#!/bin/bash
# Start the Video Transcription & Onboarding Analysis backend

set -e

# Check required dependencies
command -v ffmpeg >/dev/null 2>&1 || { echo "ERROR: ffmpeg is required. Install with: sudo apt install ffmpeg"; exit 1; }
command -v ffprobe >/dev/null 2>&1 || { echo "ERROR: ffprobe is required (part of ffmpeg package)."; exit 1; }

# Check .env file
if [ ! -f .env ]; then
    echo "ERROR: .env file not found. Copy .env.example and fill in your API keys:"
    echo "  cp .env.example .env"
    exit 1
fi

# Install dependencies if needed
if [ ! -d ".venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv .venv
fi

source .venv/bin/activate

echo "Installing dependencies..."
pip install -r requirements.txt -q

echo "Starting server on http://localhost:8000"
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
