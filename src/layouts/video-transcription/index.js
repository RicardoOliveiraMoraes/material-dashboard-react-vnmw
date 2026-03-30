import { useState, useRef, useCallback, useEffect } from "react";

// @mui material components
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import LinearProgress from "@mui/material/LinearProgress";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Icon from "@mui/material/Icon";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Tooltip from "@mui/material/Tooltip";

// Material Dashboard 2 React components
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import MDButton from "components/MDButton";

// Material Dashboard 2 React example components
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const POLL_INTERVAL_MS = 3000;

const CRITERIA_LABELS = {
  boas_vindas_e_apresentacao: { label: "Boas-vindas e Apresentação", icon: "waving_hand" },
  alinhamento_de_objetivos: { label: "Alinhamento de Objetivos", icon: "track_changes" },
  demonstracao_de_funcionalidades: { label: "Demonstração de Funcionalidades", icon: "desktop_mac" },
  personalizacao_para_o_cliente: { label: "Personalização para o Cliente", icon: "person_pin" },
  engajamento_e_participacao: { label: "Engajamento e Participação", icon: "forum" },
  clareza_e_didatica: { label: "Clareza e Didática", icon: "school" },
  proximos_passos: { label: "Próximos Passos", icon: "next_plan" },
  documentacao_e_recursos: { label: "Documentação e Recursos", icon: "menu_book" },
  gestao_do_tempo: { label: "Gestão do Tempo", icon: "schedule" },
  plano_de_sucesso: { label: "Plano de Sucesso", icon: "emoji_events" },
};

function scoreColor(score) {
  if (score >= 8) return "success";
  if (score >= 6) return "warning";
  return "error";
}

function overallColor(score) {
  if (score >= 75) return "success";
  if (score >= 50) return "warning";
  return "error";
}

function ScoreGauge({ score, size = 80 }) {
  const color = overallColor(score);
  const colorMap = { success: "#4CAF50", warning: "#FF9800", error: "#f44336" };
  const strokeColor = colorMap[color];
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <MDBox display="flex" alignItems="center" justifyContent="center" position="relative" width={size} height={size}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e0e0e0" strokeWidth={8} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={8}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <MDBox position="absolute" display="flex" flexDirection="column" alignItems="center">
        <MDTypography variant="h5" fontWeight="bold" color={color}>
          {score}
        </MDTypography>
        <MDTypography variant="caption" color="text">
          /100
        </MDTypography>
      </MDBox>
    </MDBox>
  );
}

function CriterionCard({ criterionKey, data }) {
  const meta = CRITERIA_LABELS[criterionKey] || { label: criterionKey, icon: "star" };
  const color = scoreColor(data.score);

  return (
    <Accordion
      sx={{
        mb: 1,
        boxShadow: "none",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "8px !important",
        "&:before": { display: "none" },
      }}
    >
      <AccordionSummary expandIcon={<Icon>expand_more</Icon>}>
        <MDBox display="flex" alignItems="center" width="100%" gap={2}>
          <Icon color={color} fontSize="small">{meta.icon}</Icon>
          <MDTypography variant="button" fontWeight="medium" sx={{ flex: 1 }}>
            {meta.label}
          </MDTypography>
          <Chip
            label={`${data.score}/10`}
            color={color}
            size="small"
            sx={{ fontWeight: "bold", mr: 1 }}
          />
        </MDBox>
      </AccordionSummary>
      <AccordionDetails>
        <MDTypography variant="body2" color="text" mb={2}>
          {data.justification}
        </MDTypography>
        {data.recommendations?.length > 0 && (
          <>
            <MDTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase">
              Recomendações
            </MDTypography>
            <MDBox component="ul" pl={2} mt={0.5}>
              {data.recommendations.map((rec, i) => (
                <MDBox component="li" key={i} mb={0.5}>
                  <MDTypography variant="body2" color="text">
                    {rec}
                  </MDTypography>
                </MDBox>
              ))}
            </MDBox>
          </>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

function AnalysisResult({ result }) {
  const { analysis, transcript, duration_seconds } = result;
  const [showTranscript, setShowTranscript] = useState(false);

  const durationMin = duration_seconds ? Math.round(duration_seconds / 60) : null;

  return (
    <MDBox>
      {/* Header summary card */}
      <Card sx={{ mb: 3 }}>
        <MDBox p={3}>
          <MDBox display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2} mb={2}>
            <MDBox>
              <MDTypography variant="h5" fontWeight="bold">
                Resultado da Análise de Onboarding
              </MDTypography>
              {durationMin && (
                <MDTypography variant="caption" color="text">
                  Duração da sessão: ~{durationMin} minutos
                </MDTypography>
              )}
            </MDBox>
            <ScoreGauge score={analysis.overall_score} size={100} />
          </MDBox>

          <Divider sx={{ my: 2 }} />

          <MDTypography variant="body2" color="text" lineHeight={1.7}>
            {analysis.summary}
          </MDTypography>
        </MDBox>
      </Card>

      <Grid container spacing={3} mb={3}>
        {/* Strengths */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: "100%" }}>
            <MDBox p={2.5}>
              <MDBox display="flex" alignItems="center" gap={1} mb={1.5}>
                <Icon color="success" fontSize="small">thumb_up</Icon>
                <MDTypography variant="h6" fontWeight="bold">
                  Pontos Fortes
                </MDTypography>
              </MDBox>
              <MDBox component="ul" pl={2}>
                {analysis.pontos_fortes.map((item, i) => (
                  <MDBox component="li" key={i} mb={0.5}>
                    <MDTypography variant="body2" color="text">{item}</MDTypography>
                  </MDBox>
                ))}
              </MDBox>
            </MDBox>
          </Card>
        </Grid>

        {/* Areas for improvement */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: "100%" }}>
            <MDBox p={2.5}>
              <MDBox display="flex" alignItems="center" gap={1} mb={1.5}>
                <Icon color="warning" fontSize="small">build</Icon>
                <MDTypography variant="h6" fontWeight="bold">
                  Áreas de Melhoria
                </MDTypography>
              </MDBox>
              <MDBox component="ul" pl={2}>
                {analysis.areas_de_melhoria.map((item, i) => (
                  <MDBox component="li" key={i} mb={0.5}>
                    <MDTypography variant="body2" color="text">{item}</MDTypography>
                  </MDBox>
                ))}
              </MDBox>
            </MDBox>
          </Card>
        </Grid>

        {/* Recommended actions */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: "100%" }}>
            <MDBox p={2.5}>
              <MDBox display="flex" alignItems="center" gap={1} mb={1.5}>
                <Icon color="info" fontSize="small">rocket_launch</Icon>
                <MDTypography variant="h6" fontWeight="bold">
                  Ações Recomendadas
                </MDTypography>
              </MDBox>
              <MDBox component="ol" pl={2}>
                {analysis.acoes_recomendadas.map((item, i) => (
                  <MDBox component="li" key={i} mb={0.5}>
                    <MDTypography variant="body2" color="text">{item}</MDTypography>
                  </MDBox>
                ))}
              </MDBox>
            </MDBox>
          </Card>
        </Grid>
      </Grid>

      {/* Criteria breakdown */}
      <Card sx={{ mb: 3 }}>
        <MDBox p={3}>
          <MDTypography variant="h6" fontWeight="bold" mb={2}>
            Avaliação Detalhada por Critério
          </MDTypography>
          {Object.entries(CRITERIA_LABELS).map(([key]) => {
            const data = analysis[key];
            if (!data) return null;
            return <CriterionCard key={key} criterionKey={key} data={data} />;
          })}
        </MDBox>
      </Card>

      {/* Transcript toggle */}
      {transcript && (
        <Card>
          <MDBox p={3}>
            <MDBox display="flex" alignItems="center" justifyContent="space-between" mb={2}>
              <MDTypography variant="h6" fontWeight="bold">
                Transcrição Completa
              </MDTypography>
              <MDButton
                variant="outlined"
                color="info"
                size="small"
                onClick={() => setShowTranscript((v) => !v)}
                startIcon={<Icon>{showTranscript ? "visibility_off" : "visibility"}</Icon>}
              >
                {showTranscript ? "Ocultar" : "Exibir"}
              </MDButton>
            </MDBox>
            {showTranscript && (
              <MDBox
                sx={{
                  maxHeight: 400,
                  overflowY: "auto",
                  bgcolor: "grey.100",
                  borderRadius: 2,
                  p: 2,
                }}
              >
                <MDTypography
                  variant="body2"
                  color="text"
                  sx={{ whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: "0.8rem" }}
                >
                  {transcript}
                </MDTypography>
              </MDBox>
            )}
          </MDBox>
        </Card>
      )}
    </MDBox>
  );
}

function UploadZone({ onFileSelected, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      if (disabled) return;
      const file = e.dataTransfer.files[0];
      if (file) onFileSelected(file);
    },
    [disabled, onFileSelected]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDragLeave = () => setDragging(false);

  const handleClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const handleChange = (e) => {
    const file = e.target.files[0];
    if (file) onFileSelected(file);
    e.target.value = "";
  };

  return (
    <MDBox
      onClick={handleClick}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      sx={{
        border: "2px dashed",
        borderColor: dragging ? "info.main" : "grey.400",
        borderRadius: 3,
        p: 6,
        textAlign: "center",
        cursor: disabled ? "not-allowed" : "pointer",
        bgcolor: dragging ? "info.light" : "grey.50",
        transition: "all 0.2s ease",
        opacity: disabled ? 0.5 : 1,
        "&:hover": disabled ? {} : { borderColor: "info.main", bgcolor: "info.light" },
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        style={{ display: "none" }}
        onChange={handleChange}
        disabled={disabled}
      />
      <Icon sx={{ fontSize: "48px !important", color: "grey.500", mb: 1 }}>cloud_upload</Icon>
      <MDTypography variant="h6" color="text" mb={0.5}>
        Arraste o vídeo aqui ou clique para selecionar
      </MDTypography>
      <MDTypography variant="caption" color="text">
        Formatos suportados: MP4, MOV, AVI, MKV, WebM &nbsp;|&nbsp; Tamanho máximo: 1GB
      </MDTypography>
    </MDBox>
  );
}

function VideoTranscription() {
  const [phase, setPhase] = useState("idle"); // idle | uploading | processing | done | error
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);

  // Stop polling on unmount
  useEffect(() => () => clearInterval(pollRef.current), []);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const pollStatus = useCallback(
    async (id) => {
      try {
        const res = await fetch(`${API_BASE}/status/${id}`);
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        setJobStatus(data);

        if (data.status === "completed") {
          stopPolling();
          // Fetch full result
          const resultRes = await fetch(`${API_BASE}/result/${id}`);
          if (!resultRes.ok) throw new Error("Falha ao buscar resultado.");
          const resultData = await resultRes.json();
          setResult(resultData);
          setPhase("done");
        } else if (data.status === "failed") {
          stopPolling();
          setError(data.error || "Falha no processamento do vídeo.");
          setPhase("error");
        }
      } catch (err) {
        // Network hiccup — keep polling
        console.warn("Poll error:", err);
      }
    },
    []
  );

  const handleFileSelected = (file) => {
    setSelectedFile(file);
    setError(null);
    setResult(null);
    setPhase("idle");
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setPhase("uploading");
    setUploadProgress(0);
    setError(null);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      // Use XMLHttpRequest for upload progress tracking
      const response = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${API_BASE}/upload`);

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status === 202 || xhr.status === 200) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            try {
              const errData = JSON.parse(xhr.responseText);
              reject(new Error(errData.detail || `Erro ${xhr.status}`));
            } catch {
              reject(new Error(`Erro ${xhr.status}`));
            }
          }
        };

        xhr.onerror = () => reject(new Error("Falha na conexão com o servidor."));
        xhr.send(formData);
      });

      setJobId(response.job_id);
      setJobStatus(response);
      setPhase("processing");

      // Start polling
      pollRef.current = setInterval(() => pollStatus(response.job_id), POLL_INTERVAL_MS);
      pollStatus(response.job_id);
    } catch (err) {
      setError(err.message);
      setPhase("error");
    }
  };

  const handleReset = () => {
    stopPolling();
    setPhase("idle");
    setSelectedFile(null);
    setJobId(null);
    setJobStatus(null);
    setResult(null);
    setError(null);
    setUploadProgress(0);
  };

  const STATUS_LABELS = {
    pending: "Aguardando início...",
    extracting_audio: "Extraindo áudio do vídeo...",
    transcribing: "Transcrevendo em português...",
    analyzing: "Analisando com IA...",
    completed: "Concluído!",
    failed: "Falha no processamento",
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox py={3}>
        <MDBox mb={3}>
          <MDTypography variant="h4" fontWeight="bold">
            Análise de Onboarding SaaS
          </MDTypography>
          <MDTypography variant="body2" color="text">
            Envie um vídeo de sessão de onboarding para transcrição automática em português e análise baseada em melhores práticas de Customer Success.
          </MDTypography>
        </MDBox>

        {/* Upload section */}
        {phase !== "done" && (
          <Card sx={{ mb: 3 }}>
            <MDBox p={3}>
              <MDTypography variant="h6" fontWeight="bold" mb={2}>
                1. Selecione o vídeo da sessão
              </MDTypography>

              <UploadZone
                onFileSelected={handleFileSelected}
                disabled={phase === "uploading" || phase === "processing"}
              />

              {selectedFile && phase === "idle" && (
                <MDBox mt={2} display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                  <MDBox display="flex" alignItems="center" gap={1}>
                    <Icon color="success">check_circle</Icon>
                    <MDTypography variant="body2" color="text">
                      <strong>{selectedFile.name}</strong> &nbsp; ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)
                    </MDTypography>
                  </MDBox>
                  <MDButton
                    variant="gradient"
                    color="info"
                    onClick={handleUpload}
                    startIcon={<Icon>upload</Icon>}
                  >
                    Iniciar Análise
                  </MDButton>
                </MDBox>
              )}

              {/* Upload progress */}
              {phase === "uploading" && (
                <MDBox mt={2}>
                  <MDBox display="flex" justifyContent="space-between" mb={0.5}>
                    <MDTypography variant="caption" color="text">
                      Enviando arquivo...
                    </MDTypography>
                    <MDTypography variant="caption" color="text">
                      {uploadProgress}%
                    </MDTypography>
                  </MDBox>
                  <LinearProgress variant="determinate" value={uploadProgress} color="info" />
                </MDBox>
              )}

              {/* Processing progress */}
              {phase === "processing" && jobStatus && (
                <MDBox mt={2}>
                  <MDBox display="flex" justifyContent="space-between" mb={0.5}>
                    <MDBox display="flex" alignItems="center" gap={1}>
                      <CircularProgress size={14} thickness={5} color="info" />
                      <MDTypography variant="caption" color="text">
                        {STATUS_LABELS[jobStatus.status] || jobStatus.message}
                      </MDTypography>
                    </MDBox>
                    <MDTypography variant="caption" color="text">
                      {jobStatus.progress}%
                    </MDTypography>
                  </MDBox>
                  <LinearProgress
                    variant="determinate"
                    value={jobStatus.progress}
                    color="info"
                    sx={{ borderRadius: 1 }}
                  />

                  <MDBox mt={1.5} p={1.5} bgcolor="grey.100" borderRadius={2}>
                    <MDTypography variant="caption" color="text" fontStyle="italic">
                      Processamento assíncrono em andamento. Isso pode levar alguns minutos dependendo do tamanho e duração do vídeo.
                    </MDTypography>
                  </MDBox>
                </MDBox>
              )}

              {/* Error */}
              {phase === "error" && error && (
                <MDBox mt={2}>
                  <Alert
                    severity="error"
                    action={
                      <MDButton size="small" color="error" onClick={handleReset}>
                        Tentar Novamente
                      </MDButton>
                    }
                  >
                    {error}
                  </Alert>
                </MDBox>
              )}
            </MDBox>
          </Card>
        )}

        {/* Results */}
        {phase === "done" && result && (
          <MDBox>
            <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <MDTypography variant="h6" color="text">
                Arquivo: <strong>{selectedFile?.name}</strong>
              </MDTypography>
              <MDButton
                variant="outlined"
                color="info"
                size="small"
                onClick={handleReset}
                startIcon={<Icon>refresh</Icon>}
              >
                Nova Análise
              </MDButton>
            </MDBox>
            <AnalysisResult result={result} />
          </MDBox>
        )}
      </MDBox>
    </DashboardLayout>
  );
}

export default VideoTranscription;
