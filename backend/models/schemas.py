from pydantic import BaseModel
from typing import Optional
from enum import Enum


class JobStatus(str, Enum):
    pending = "pending"
    extracting_audio = "extracting_audio"
    transcribing = "transcribing"
    analyzing = "analyzing"
    completed = "completed"
    failed = "failed"


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    progress: int  # 0-100
    message: str
    error: Optional[str] = None


class TranscriptionChunk(BaseModel):
    index: int
    start_time: float
    end_time: float
    text: str


class OnboardingScore(BaseModel):
    score: int  # 0-10
    justification: str
    recommendations: list[str]


class OnboardingAnalysis(BaseModel):
    overall_score: int
    summary: str
    boas_vindas_e_apresentacao: OnboardingScore
    alinhamento_de_objetivos: OnboardingScore
    demonstracao_de_funcionalidades: OnboardingScore
    personalizacao_para_o_cliente: OnboardingScore
    engajamento_e_participacao: OnboardingScore
    clareza_e_didatica: OnboardingScore
    proximos_passos: OnboardingScore
    documentacao_e_recursos: OnboardingScore
    gestao_do_tempo: OnboardingScore
    plano_de_sucesso: OnboardingScore
    pontos_fortes: list[str]
    areas_de_melhoria: list[str]
    acoes_recomendadas: list[str]


class JobResult(BaseModel):
    job_id: str
    status: JobStatus
    transcript: Optional[str] = None
    transcript_chunks: Optional[list[TranscriptionChunk]] = None
    analysis: Optional[OnboardingAnalysis] = None
    duration_seconds: Optional[float] = None
    error: Optional[str] = None
