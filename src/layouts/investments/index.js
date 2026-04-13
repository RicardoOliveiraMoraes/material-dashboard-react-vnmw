import { useState, useEffect, useMemo } from "react";

// @mui material components
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import Icon from "@mui/material/Icon";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import InputAdornment from "@mui/material/InputAdornment";

// react-chartjs-2
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip as ChartTooltip, Legend } from "chart.js";

// Material Dashboard 2 React components
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import MDButton from "components/MDButton";
import MDInput from "components/MDInput";

// Layout components
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import ComplexStatisticsCard from "examples/Cards/StatisticsCards/ComplexStatisticsCard";

ChartJS.register(ArcElement, ChartTooltip, Legend);

const STORAGE_KEY = "b3_investments";

const PORTFOLIO_COLORS = [
  "#4CAF50", "#2196F3", "#FF9800", "#E91E63", "#9C27B0",
  "#00BCD4", "#FF5722", "#607D8B", "#795548", "#F44336",
  "#3F51B5", "#009688", "#FFEB3B", "#8BC34A", "#FF4081",
];

const formatBRL = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);

const formatPercent = (value) =>
  `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;

const emptyForm = {
  ticker: "",
  quantity: "",
  buyPrice: "",
  currentPrice: "",
  buyDate: new Date().toISOString().split("T")[0],
  sector: "",
  notes: "",
};

function Investments() {
  const [investments, setInvestments] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [deleteId, setDeleteId] = useState(null);
  const [updatePriceId, setUpdatePriceId] = useState(null);
  const [newPrice, setNewPrice] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: "ticker", dir: "asc" });
  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(investments));
  }, [investments]);

  // --- Computed portfolio stats ---
  const stats = useMemo(() => {
    const totalInvested = investments.reduce((acc, inv) => acc + inv.quantity * inv.buyPrice, 0);
    const currentValue = investments.reduce((acc, inv) => acc + inv.quantity * inv.currentPrice, 0);
    const profitLoss = currentValue - totalInvested;
    const returnPct = totalInvested > 0 ? (profitLoss / totalInvested) * 100 : 0;
    return { totalInvested, currentValue, profitLoss, returnPct };
  }, [investments]);

  // --- Sorted investments ---
  const sorted = useMemo(() => {
    return [...investments].sort((a, b) => {
      let aVal, bVal;
      switch (sortConfig.key) {
        case "ticker":
          aVal = a.ticker; bVal = b.ticker; break;
        case "quantity":
          aVal = a.quantity; bVal = b.quantity; break;
        case "buyPrice":
          aVal = a.buyPrice; bVal = b.buyPrice; break;
        case "currentPrice":
          aVal = a.currentPrice; bVal = b.currentPrice; break;
        case "totalInvested":
          aVal = a.quantity * a.buyPrice; bVal = b.quantity * b.buyPrice; break;
        case "currentValue":
          aVal = a.quantity * a.currentPrice; bVal = b.quantity * b.currentPrice; break;
        case "profitLoss":
          aVal = a.quantity * a.currentPrice - a.quantity * a.buyPrice;
          bVal = b.quantity * b.currentPrice - b.quantity * b.buyPrice;
          break;
        case "returnPct":
          aVal = ((a.currentPrice - a.buyPrice) / a.buyPrice) * 100;
          bVal = ((b.currentPrice - b.buyPrice) / b.buyPrice) * 100;
          break;
        default:
          return 0;
      }
      if (typeof aVal === "string") {
        return sortConfig.dir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.dir === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [investments, sortConfig]);

  // --- Chart data ---
  const chartData = useMemo(() => {
    if (investments.length === 0) return null;
    return {
      labels: investments.map((inv) => inv.ticker),
      datasets: [
        {
          data: investments.map((inv) => inv.quantity * inv.currentPrice),
          backgroundColor: investments.map((_, i) => PORTFOLIO_COLORS[i % PORTFOLIO_COLORS.length]),
          borderWidth: 2,
          borderColor: "#fff",
        },
      ],
    };
  }, [investments]);

  const chartOptions = {
    plugins: {
      legend: { position: "right", labels: { boxWidth: 12, padding: 16, font: { size: 12 } } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
            return ` ${formatBRL(ctx.parsed)} (${pct}%)`;
          },
        },
      },
    },
    maintainAspectRatio: false,
  };

  // --- Form handlers ---
  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "asc" ? "desc" : "asc",
    }));
  };

  const validateForm = () => {
    const errors = {};
    if (!form.ticker.trim()) errors.ticker = "Ticker obrigatório";
    if (!form.quantity || Number(form.quantity) <= 0) errors.quantity = "Quantidade inválida";
    if (!form.buyPrice || Number(form.buyPrice) <= 0) errors.buyPrice = "Preço inválido";
    if (!form.currentPrice || Number(form.currentPrice) <= 0) errors.currentPrice = "Preço inválido";
    if (!form.buyDate) errors.buyDate = "Data obrigatória";
    return errors;
  };

  const openAdd = () => {
    setEditId(null);
    setForm(emptyForm);
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (inv) => {
    setEditId(inv.id);
    setForm({
      ticker: inv.ticker,
      quantity: String(inv.quantity),
      buyPrice: String(inv.buyPrice),
      currentPrice: String(inv.currentPrice),
      buyDate: inv.buyDate,
      sector: inv.sector || "",
      notes: inv.notes || "",
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const openUpdatePrice = (inv) => {
    setUpdatePriceId(inv.id);
    setNewPrice(String(inv.currentPrice));
    setPriceDialogOpen(true);
  };

  const openDelete = (id) => {
    setDeleteId(id);
    setDeleteDialogOpen(true);
  };

  const handleSave = () => {
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    const entry = {
      id: editId || Date.now(),
      ticker: form.ticker.toUpperCase().trim(),
      quantity: Number(form.quantity),
      buyPrice: Number(form.buyPrice),
      currentPrice: Number(form.currentPrice),
      buyDate: form.buyDate,
      sector: form.sector.trim(),
      notes: form.notes.trim(),
      updatedAt: new Date().toISOString(),
    };
    if (editId) {
      setInvestments((prev) => prev.map((inv) => (inv.id === editId ? entry : inv)));
    } else {
      setInvestments((prev) => [...prev, entry]);
    }
    setDialogOpen(false);
  };

  const handleUpdatePrice = () => {
    const price = Number(newPrice);
    if (!price || price <= 0) return;
    setInvestments((prev) =>
      prev.map((inv) =>
        inv.id === updatePriceId
          ? { ...inv, currentPrice: price, updatedAt: new Date().toISOString() }
          : inv
      )
    );
    setPriceDialogOpen(false);
  };

  const handleDelete = () => {
    setInvestments((prev) => prev.filter((inv) => inv.id !== deleteId));
    setDeleteDialogOpen(false);
  };

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // --- Helpers ---
  const getReturnColor = (value) => (value >= 0 ? "#4CAF50" : "#F44336");

  const columns = [
    { key: "ticker", label: "Ticker" },
    { key: "quantity", label: "Qtd." },
    { key: "buyPrice", label: "Preço Compra" },
    { key: "currentPrice", label: "Preço Atual" },
    { key: "totalInvested", label: "Total Investido" },
    { key: "currentValue", label: "Valor Atual" },
    { key: "profitLoss", label: "Lucro/Prejuízo" },
    { key: "returnPct", label: "Retorno %" },
  ];

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox py={3}>
        {/* Summary cards */}
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6} lg={3}>
            <MDBox mb={1.5}>
              <ComplexStatisticsCard
                color="info"
                icon="account_balance_wallet"
                title="Total Investido"
                count={formatBRL(stats.totalInvested)}
                percentage={{ color: "info", amount: `${investments.length}`, label: "ativos na carteira" }}
              />
            </MDBox>
          </Grid>
          <Grid item xs={12} sm={6} lg={3}>
            <MDBox mb={1.5}>
              <ComplexStatisticsCard
                color="primary"
                icon="trending_up"
                title="Valor Atual"
                count={formatBRL(stats.currentValue)}
                percentage={{ color: "text", amount: "", label: "valor de mercado" }}
              />
            </MDBox>
          </Grid>
          <Grid item xs={12} sm={6} lg={3}>
            <MDBox mb={1.5}>
              <ComplexStatisticsCard
                color={stats.profitLoss >= 0 ? "success" : "error"}
                icon={stats.profitLoss >= 0 ? "arrow_upward" : "arrow_downward"}
                title="Lucro / Prejuízo"
                count={formatBRL(stats.profitLoss)}
                percentage={{
                  color: stats.profitLoss >= 0 ? "success" : "error",
                  amount: stats.totalInvested > 0 ? formatPercent(stats.returnPct) : "—",
                  label: "retorno total",
                }}
              />
            </MDBox>
          </Grid>
          <Grid item xs={12} sm={6} lg={3}>
            <MDBox mb={1.5}>
              <ComplexStatisticsCard
                color={stats.returnPct >= 0 ? "success" : "error"}
                icon="percent"
                title="Retorno Total"
                count={stats.totalInvested > 0 ? formatPercent(stats.returnPct) : "—"}
                percentage={{
                  color: "text",
                  amount: "",
                  label: "sobre o capital investido",
                }}
              />
            </MDBox>
          </Grid>
        </Grid>

        {/* Chart + Action */}
        <MDBox mt={4}>
          <Grid container spacing={3}>
            {/* Doughnut chart */}
            <Grid item xs={12} md={5}>
              <Card sx={{ height: "100%", minHeight: 280 }}>
                <MDBox p={2}>
                  <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                    <MDTypography variant="h6">Distribuição da Carteira</MDTypography>
                  </MDBox>
                  <Divider />
                  <MDBox display="flex" justifyContent="center" alignItems="center" height="220px">
                    {chartData ? (
                      <Doughnut data={chartData} options={chartOptions} />
                    ) : (
                      <MDBox textAlign="center">
                        <Icon sx={{ fontSize: 48, color: "text.secondary", mb: 1 }}>pie_chart</Icon>
                        <MDTypography variant="body2" color="text">
                          Adicione investimentos para ver o gráfico
                        </MDTypography>
                      </MDBox>
                    )}
                  </MDBox>
                </MDBox>
              </Card>
            </Grid>

            {/* Summary info */}
            <Grid item xs={12} md={7}>
              <Card sx={{ height: "100%" }}>
                <MDBox p={2}>
                  <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                    <MDTypography variant="h6">Resumo por Ativo</MDTypography>
                    <MDButton variant="gradient" color="success" size="small" onClick={openAdd}>
                      <Icon sx={{ mr: 0.5 }}>add</Icon>
                      Adicionar Ativo
                    </MDButton>
                  </MDBox>
                  <Divider />
                  {investments.length === 0 ? (
                    <MDBox textAlign="center" py={4}>
                      <Icon sx={{ fontSize: 48, color: "text.secondary", mb: 1 }}>
                        show_chart
                      </Icon>
                      <MDTypography variant="body2" color="text">
                        Nenhum investimento cadastrado. Clique em &quot;Adicionar Ativo&quot;.
                      </MDTypography>
                    </MDBox>
                  ) : (
                    <MDBox sx={{ maxHeight: 220, overflowY: "auto" }}>
                      {sorted.map((inv) => {
                        const pl = inv.quantity * inv.currentPrice - inv.quantity * inv.buyPrice;
                        const pct = ((inv.currentPrice - inv.buyPrice) / inv.buyPrice) * 100;
                        return (
                          <MDBox
                            key={inv.id}
                            display="flex"
                            justifyContent="space-between"
                            alignItems="center"
                            py={0.75}
                            borderBottom="1px solid rgba(0,0,0,0.08)"
                          >
                            <MDBox display="flex" alignItems="center" gap={1}>
                              <Chip label={inv.ticker} size="small" color="info" />
                              {inv.sector && (
                                <MDTypography variant="caption" color="text">
                                  {inv.sector}
                                </MDTypography>
                              )}
                            </MDBox>
                            <MDBox textAlign="right">
                              <MDTypography variant="button" fontWeight="medium">
                                {formatBRL(inv.quantity * inv.currentPrice)}
                              </MDTypography>
                              <MDTypography
                                variant="caption"
                                display="block"
                                sx={{ color: getReturnColor(pl) }}
                              >
                                {formatBRL(pl)} ({formatPercent(pct)})
                              </MDTypography>
                            </MDBox>
                          </MDBox>
                        );
                      })}
                    </MDBox>
                  )}
                </MDBox>
              </Card>
            </Grid>
          </Grid>
        </MDBox>

        {/* Main investments table */}
        <MDBox mt={4}>
          <Card>
            <MDBox p={2}>
              <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <MDTypography variant="h6">Carteira de Investimentos — B3</MDTypography>
                <MDButton variant="outlined" color="info" size="small" onClick={openAdd}>
                  <Icon sx={{ mr: 0.5 }}>add</Icon>
                  Novo Ativo
                </MDButton>
              </MDBox>
              <Divider />
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {columns.map((col) => (
                        <TableCell
                          key={col.key}
                          sortDirection={sortConfig.key === col.key ? sortConfig.dir : false}
                          sx={{ fontWeight: "bold", whiteSpace: "nowrap", fontSize: "0.75rem" }}
                        >
                          <TableSortLabel
                            active={sortConfig.key === col.key}
                            direction={sortConfig.key === col.key ? sortConfig.dir : "asc"}
                            onClick={() => handleSort(col.key)}
                          >
                            {col.label}
                          </TableSortLabel>
                        </TableCell>
                      ))}
                      <TableCell sx={{ fontWeight: "bold", fontSize: "0.75rem" }}>
                        Data Compra
                      </TableCell>
                      <TableCell sx={{ fontWeight: "bold", fontSize: "0.75rem" }}>Ações</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sorted.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={10} align="center" sx={{ py: 4 }}>
                          <MDTypography variant="body2" color="text">
                            Nenhum ativo cadastrado ainda.
                          </MDTypography>
                        </TableCell>
                      </TableRow>
                    )}
                    {sorted.map((inv) => {
                      const totalInvested = inv.quantity * inv.buyPrice;
                      const currentValue = inv.quantity * inv.currentPrice;
                      const pl = currentValue - totalInvested;
                      const pct = ((inv.currentPrice - inv.buyPrice) / inv.buyPrice) * 100;
                      return (
                        <TableRow key={inv.id} hover>
                          <TableCell>
                            <MDBox display="flex" alignItems="center" gap={0.5}>
                              <Chip label={inv.ticker} size="small" color="default" />
                              {inv.sector && (
                                <MDTypography variant="caption" color="text">
                                  {inv.sector}
                                </MDTypography>
                              )}
                            </MDBox>
                          </TableCell>
                          <TableCell>
                            <MDTypography variant="caption">{inv.quantity}</MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDTypography variant="caption">{formatBRL(inv.buyPrice)}</MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDBox display="flex" alignItems="center" gap={0.5}>
                              <MDTypography variant="caption" fontWeight="medium">
                                {formatBRL(inv.currentPrice)}
                              </MDTypography>
                              <Tooltip title="Atualizar preço">
                                <IconButton
                                  size="small"
                                  onClick={() => openUpdatePrice(inv)}
                                  sx={{ p: 0.25 }}
                                >
                                  <Icon sx={{ fontSize: "0.9rem !important", color: "info.main" }}>
                                    edit
                                  </Icon>
                                </IconButton>
                              </Tooltip>
                            </MDBox>
                          </TableCell>
                          <TableCell>
                            <MDTypography variant="caption">{formatBRL(totalInvested)}</MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDTypography variant="caption" fontWeight="medium">
                              {formatBRL(currentValue)}
                            </MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDTypography
                              variant="caption"
                              fontWeight="medium"
                              sx={{ color: getReturnColor(pl) }}
                            >
                              {formatBRL(pl)}
                            </MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDTypography
                              variant="caption"
                              fontWeight="bold"
                              sx={{ color: getReturnColor(pct) }}
                            >
                              {formatPercent(pct)}
                            </MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDTypography variant="caption">{inv.buyDate}</MDTypography>
                          </TableCell>
                          <TableCell>
                            <MDBox display="flex" gap={0.5}>
                              <Tooltip title="Editar">
                                <IconButton size="small" onClick={() => openEdit(inv)}>
                                  <Icon sx={{ fontSize: "1rem !important" }}>edit_note</Icon>
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Excluir">
                                <IconButton
                                  size="small"
                                  onClick={() => openDelete(inv.id)}
                                  sx={{ color: "error.main" }}
                                >
                                  <Icon sx={{ fontSize: "1rem !important" }}>delete</Icon>
                                </IconButton>
                              </Tooltip>
                            </MDBox>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </MDBox>
          </Card>
        </MDBox>
      </MDBox>

      {/* Add / Edit dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <MDTypography variant="h6">
            {editId ? "Editar Investimento" : "Adicionar Investimento"}
          </MDTypography>
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Ticker (ex: PETR4)"
                fullWidth
                size="small"
                value={form.ticker}
                onChange={(e) => handleFormChange("ticker", e.target.value.toUpperCase())}
                error={!!formErrors.ticker}
                helperText={formErrors.ticker}
                inputProps={{ maxLength: 8 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Setor (opcional)"
                fullWidth
                size="small"
                value={form.sector}
                onChange={(e) => handleFormChange("sector", e.target.value)}
                placeholder="ex: Petróleo, FII, Banco"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Quantidade"
                fullWidth
                size="small"
                type="number"
                value={form.quantity}
                onChange={(e) => handleFormChange("quantity", e.target.value)}
                error={!!formErrors.quantity}
                helperText={formErrors.quantity}
                inputProps={{ min: 1, step: 1 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Data da Compra"
                fullWidth
                size="small"
                type="date"
                value={form.buyDate}
                onChange={(e) => handleFormChange("buyDate", e.target.value)}
                error={!!formErrors.buyDate}
                helperText={formErrors.buyDate}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Preço de Compra (R$)"
                fullWidth
                size="small"
                type="number"
                value={form.buyPrice}
                onChange={(e) => handleFormChange("buyPrice", e.target.value)}
                error={!!formErrors.buyPrice}
                helperText={formErrors.buyPrice}
                inputProps={{ min: 0.01, step: 0.01 }}
                InputProps={{
                  startAdornment: <InputAdornment position="start">R$</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Preço Atual (R$)"
                fullWidth
                size="small"
                type="number"
                value={form.currentPrice}
                onChange={(e) => handleFormChange("currentPrice", e.target.value)}
                error={!!formErrors.currentPrice}
                helperText={formErrors.currentPrice}
                inputProps={{ min: 0.01, step: 0.01 }}
                InputProps={{
                  startAdornment: <InputAdornment position="start">R$</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Observações (opcional)"
                fullWidth
                size="small"
                multiline
                rows={2}
                value={form.notes}
                onChange={(e) => handleFormChange("notes", e.target.value)}
                placeholder="Notas sobre este investimento..."
              />
            </Grid>
            {/* Preview */}
            {form.quantity && form.buyPrice && form.currentPrice && (
              <Grid item xs={12}>
                <MDBox
                  bgColor="grey-100"
                  borderRadius="lg"
                  p={1.5}
                  display="flex"
                  justifyContent="space-between"
                  flexWrap="wrap"
                  gap={1}
                >
                  <MDBox>
                    <MDTypography variant="caption" color="text">
                      Total investido
                    </MDTypography>
                    <MDTypography variant="button" fontWeight="medium" display="block">
                      {formatBRL(Number(form.quantity) * Number(form.buyPrice))}
                    </MDTypography>
                  </MDBox>
                  <MDBox>
                    <MDTypography variant="caption" color="text">
                      Valor atual
                    </MDTypography>
                    <MDTypography variant="button" fontWeight="medium" display="block">
                      {formatBRL(Number(form.quantity) * Number(form.currentPrice))}
                    </MDTypography>
                  </MDBox>
                  <MDBox>
                    <MDTypography variant="caption" color="text">
                      Resultado
                    </MDTypography>
                    {(() => {
                      const pl =
                        Number(form.quantity) * Number(form.currentPrice) -
                        Number(form.quantity) * Number(form.buyPrice);
                      const pct =
                        Number(form.buyPrice) > 0
                          ? ((Number(form.currentPrice) - Number(form.buyPrice)) /
                              Number(form.buyPrice)) *
                            100
                          : 0;
                      return (
                        <MDTypography
                          variant="button"
                          fontWeight="bold"
                          display="block"
                          sx={{ color: getReturnColor(pl) }}
                        >
                          {formatBRL(pl)} ({formatPercent(pct)})
                        </MDTypography>
                      );
                    })()}
                  </MDBox>
                </MDBox>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <MDButton variant="text" color="secondary" onClick={() => setDialogOpen(false)}>
            Cancelar
          </MDButton>
          <MDButton variant="gradient" color="success" onClick={handleSave}>
            {editId ? "Salvar Alterações" : "Adicionar"}
          </MDButton>
        </DialogActions>
      </Dialog>

      {/* Update price dialog */}
      <Dialog open={priceDialogOpen} onClose={() => setPriceDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>
          <MDTypography variant="h6">Atualizar Preço Atual</MDTypography>
        </DialogTitle>
        <DialogContent dividers>
          <TextField
            label="Novo preço (R$)"
            fullWidth
            type="number"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            inputProps={{ min: 0.01, step: 0.01 }}
            InputProps={{
              startAdornment: <InputAdornment position="start">R$</InputAdornment>,
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <MDButton variant="text" color="secondary" onClick={() => setPriceDialogOpen(false)}>
            Cancelar
          </MDButton>
          <MDButton variant="gradient" color="info" onClick={handleUpdatePrice}>
            Atualizar
          </MDButton>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="xs">
        <DialogTitle>
          <MDTypography variant="h6">Confirmar Exclusão</MDTypography>
        </DialogTitle>
        <DialogContent>
          <MDTypography variant="body2" color="text">
            Tem certeza que deseja remover este ativo da carteira? Esta ação não pode ser desfeita.
          </MDTypography>
        </DialogContent>
        <DialogActions>
          <MDButton variant="text" color="secondary" onClick={() => setDeleteDialogOpen(false)}>
            Cancelar
          </MDButton>
          <MDButton variant="gradient" color="error" onClick={handleDelete}>
            Excluir
          </MDButton>
        </DialogActions>
      </Dialog>
    </DashboardLayout>
  );
}

export default Investments;
