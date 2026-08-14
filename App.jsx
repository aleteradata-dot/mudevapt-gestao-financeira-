import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  LayoutDashboard, Receipt, CalendarClock, TrendingUp, PiggyBank,
  Wallet, Users, Scale, FileBarChart, LineChart as LineChartIcon,
  Settings, Plus, X, Search, ChevronDown, ArrowUpRight, ArrowDownRight,
  CheckCircle2, Clock, AlertTriangle, Download, Trash2, Pencil, Building2, History, DollarSign, Ban, RotateCcw,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Design tokens                                                      */
/* ------------------------------------------------------------------ */
const BLUE = "#0D47A1";
const BLUE_DARK = "#082A61";
const NAVY = "#081B36";
const ORANGE = "#FF6A00";
const BG = "#F4F6FA";
const CARD = "#FFFFFF";
const INK = "#12203D";
const MUTED = "#6B7A99";
const LINE = "#E4E9F2";
const GREEN = "#1D9A6C";
const RED = "#E5484D";
const AMBER = "#D98C1F";

const CAT_COLORS = {
  Tecnologia: "#0D47A1",
  Marketing: "#FF6A00",
  Telecomunicações: "#1D9A6C",
  Operacional: "#7C4DFF",
  Investimentos: "#D98C1F",
  Outros: "#6B7A99",
};

const MONTHS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const MONTHS_FULL = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

const fmtBRL = (v) =>
  (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const uid = () => Math.random().toString(36).slice(2, 10);

/* ------------------------------------------------------------------ */
/*  Supabase (plano gratuito) — configuração                           */
/* ------------------------------------------------------------------ */
// 1. Crie um projeto gratuito em https://supabase.com
// 2. Rode o SQL de criação de tabelas (ver mensagem de instruções)
// 3. Em Project Settings > API, copie a "Project URL" e a "anon public" key e cole abaixo
const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
const SUPABASE_ANON_KEY = "SUA-CHAVE-ANON-PUBLICA";
const SUPABASE_CONFIGURED =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("SEU-PROJETO") &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes("SUA-CHAVE");

// Converte entre camelCase (JS) e snake_case (colunas do Postgres) automaticamente,
// para não precisar mapear campo a campo em cada tabela.
const toSnake = (s) => s.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
const toCamel = (s) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const objToSnake = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [toSnake(k), v]));
const objToCamel = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [toCamel(k), v]));

// Cliente mínimo via REST (PostgREST) — evita depender do SDK @supabase/supabase-js,
// que não está disponível no sandbox de artifacts.
const sb = {
  headers: () => ({
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  }),
  async select(table, order) {
    const q = order ? `&order=${order}` : "";
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*${q}`, { headers: sb.headers() });
    if (!res.ok) throw new Error(`Erro ao buscar ${table}: ${res.status}`);
    return res.json();
  },
  async insert(table, rowOrRows) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...sb.headers(), Prefer: "return=representation" },
      body: JSON.stringify(rowOrRows),
    });
    if (!res.ok) throw new Error(`Erro ao inserir em ${table}: ${res.status}`);
    return res.json();
  },
  async update(table, id, patch) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { ...sb.headers(), Prefer: "return=representation" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error(`Erro ao atualizar ${table}: ${res.status}`);
    return res.json();
  },
  async remove(table, id) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: sb.headers(),
    });
    if (!res.ok) throw new Error(`Erro ao excluir em ${table}: ${res.status}`);
  },
  async removeAll(table) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=not.is.null`, {
      method: "DELETE",
      headers: sb.headers(),
    });
    if (!res.ok) throw new Error(`Erro ao limpar ${table}: ${res.status}`);
  },
};

/* ------------------------------------------------------------------ */
/*  Seed data — generated strictly from the briefing in section 31/2   */
/* ------------------------------------------------------------------ */
const YEAR = 2026;
const CURRENT_MONTH_IDX = 7; // Agosto (0-indexed)

function buildSeedLancamentos() {
  const rows = [];
  const push = (m, o) =>
    rows.push({
      id: uid(),
      data: `${YEAR}-${String(m + 1).padStart(2, "0")}-05`,
      competencia: `${YEAR}-${String(m + 1).padStart(2, "0")}`,
      status: m <= CURRENT_MONTH_IDX ? "Pago" : "Previsto",
      formaPagamento: "Pix",
      socioPagador: "socio-1",
      divisao: "igual",
      observacoes: "",
      criadoEm: `${YEAR}-01-01`,
      atualizadoEm: `${YEAR}-01-01`,
      ...o,
    });

  // Todos os valores (custos, despesas e investimentos) passam a ser considerados a partir de Agosto/2026,
  // mês em que a MudeVapt começou a registrar seus lançamentos financeiros.
  for (let m = CURRENT_MONTH_IDX; m < 12; m++) {
    push(m, { descricao: "Plano Pré-pago", categoria: "Telecomunicações", subcategoria: "Vivo", tipo: "Despesa", fornecedor: "Vivo", valor: 20, recorrencia: "Sim", periodicidade: "Mensal", vencimento: `${YEAR}-${String(m+1).padStart(2,"0")}-15` });
    push(m, { descricao: "Inteligência Artificial", categoria: "Tecnologia", subcategoria: "Lovable", tipo: "Despesa", fornecedor: "Lovable", valor: 130, recorrencia: "Sim", periodicidade: "Mensal", vencimento: `${YEAR}-${String(m+1).padStart(2,"0")}-15` });
    push(m, { descricao: "Campanha Google Ads", categoria: "Marketing", subcategoria: "Google Ads", tipo: "Despesa", fornecedor: "Google Ads", valor: 768.90, recorrencia: "Sim", periodicidade: "Mensal", vencimento: `${YEAR}-${String(m+1).padStart(2,"0")}-15` });
    push(m, { descricao: "Integração WhatsApp", categoria: "Tecnologia", subcategoria: "APIs", tipo: "Despesa", fornecedor: "Z-API", valor: 99.99, recorrencia: "Sim", periodicidade: "Mensal", vencimento: `${YEAR}-${String(m+1).padStart(2,"0")}-15` });
  }
  // Anual — Domínio (a partir de Agosto/2026)
  push(CURRENT_MONTH_IDX, { descricao: "Domínio", categoria: "Tecnologia", subcategoria: "Domínio", tipo: "Despesa", fornecedor: "Registro.BR", valor: 40, recorrencia: "Sim", periodicidade: "Anual", vencimento: `${YEAR}-08-15` });
  // Único — Chip (Agosto/2026)
  push(CURRENT_MONTH_IDX, { descricao: "Chip da MudeVapt", categoria: "Telecomunicações", subcategoria: "Vivo", tipo: "Despesa", fornecedor: "Vivo", valor: 13, recorrencia: "Não", periodicidade: "Único", vencimento: `${YEAR}-08-15` });

  return rows;
}

function buildSeedAportes() {
  return [
    { id: uid(), socioId: "socio-1", valor: 1000, data: `${YEAR}-08-15`, descricao: "Aporte inicial de caixa" },
    { id: uid(), socioId: "socio-2", valor: 500, data: `${YEAR}-08-15`, descricao: "Aporte inicial de caixa" },
    { id: uid(), socioId: "socio-3", valor: 500, data: `${YEAR}-08-15`, descricao: "Aporte inicial de caixa" },
  ];
}

const SEED_SOCIOS = [
  { id: "socio-1", nome: "Sócio A", email: "socioa@mudevapt.com", participacao: 33.33, status: "Ativo", cor: BLUE },
  { id: "socio-2", nome: "Sócio B", email: "sociob@mudevapt.com", participacao: 33.33, status: "Ativo", cor: ORANGE },
  { id: "socio-3", nome: "Sócio C", email: "socioc@mudevapt.com", participacao: 33.34, status: "Ativo", cor: GREEN },
];

const CATEGORIAS = ["Tecnologia", "Marketing", "Telecomunicações", "Operacional", "Investimentos", "Outros"];
const RECEITA_CATEGORIAS = ["Venda de Leads", "Plano de empresa", "Assinatura", "Serviços", "Publicidade", "Outros"];
const TIPOS = ["Despesa", "Investimento", "Receita", "Aporte dos sócios", "Reembolso", "Retirada", "Outros"];
const PERIODICIDADES = ["Único", "Semanal", "Mensal", "Trimestral", "Semestral", "Anual", "Personalizada"];

/* ------------------------------------------------------------------ */
/*  Small UI atoms                                                     */
/* ------------------------------------------------------------------ */
function NavItem({ icon: Icon, label, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 10, width: "100%",
        padding: "9px 12px", borderRadius: 10, border: "none", cursor: "pointer",
        background: active ? "rgba(255,106,0,0.14)" : "transparent",
        color: active ? "#FFFFFF" : "rgba(255,255,255,0.62)",
        fontSize: 13.5, fontWeight: active ? 600 : 500, textAlign: "left",
        transition: "background 0.15s, color 0.15s",
      }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
    >
      <Icon size={16} style={{ color: active ? ORANGE : "rgba(255,255,255,0.5)", flexShrink: 0 }} />
      <span style={{ flex: 1 }}>{label}</span>
      {badge ? (
        <span style={{ fontSize: 10.5, background: ORANGE, color: "#fff", borderRadius: 999, padding: "1px 6px", fontWeight: 700 }}>{badge}</span>
      ) : null}
    </button>
  );
}

function Card({ children, style, ...rest }) {
  return (
    <div
      style={{
        background: CARD, borderRadius: 16, border: `1px solid ${LINE}`,
        boxShadow: "0 1px 2px rgba(18,32,61,0.04)", ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

function KpiCard({ label, value, delta, deltaGood, icon: Icon, accent }) {
  return (
    <Card style={{ padding: "18px 18px 16px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase", color: MUTED }}>{label}</span>
        <div style={{ width: 30, height: 30, borderRadius: 9, background: `${accent}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={15} style={{ color: accent }} />
        </div>
      </div>
      <div style={{ fontSize: 24, fontWeight: 800, color: INK, marginTop: 10, letterSpacing: -0.3, fontFamily: "'Sora', Inter, sans-serif" }}>{value}</div>
      {delta !== undefined && (
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
          {delta >= 0 ? <ArrowUpRight size={13} style={{ color: deltaGood ? GREEN : RED }} /> : <ArrowDownRight size={13} style={{ color: deltaGood ? RED : GREEN }} />}
          <span style={{ fontSize: 12, fontWeight: 700, color: delta >= 0 ? (deltaGood ? GREEN : RED) : (deltaGood ? RED : GREEN) }}>
            {Math.abs(delta).toFixed(1)}%
          </span>
          <span style={{ fontSize: 11.5, color: MUTED }}>vs. mês anterior</span>
        </div>
      )}
    </Card>
  );
}

function StatusPill({ status }) {
  const map = {
    Pago: { bg: "#E8F6EE", fg: GREEN },
    Previsto: { bg: "#EAF1FF", fg: BLUE },
    Pendente: { bg: "#FFF3E0", fg: AMBER },
    Vencido: { bg: "#FDECEC", fg: RED },
  };
  const s = map[status] || map.Pendente;
  return (
    <span style={{ background: s.bg, color: s.fg, fontSize: 11.5, fontWeight: 700, padding: "3px 9px", borderRadius: 999 }}>
      {status}
    </span>
  );
}

function SectionHeader({ eyebrow, title, action }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
      <div>
        <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: ORANGE, marginBottom: 3 }}>{eyebrow}</div>
        <h1 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 24, fontWeight: 800, color: INK, margin: 0, letterSpacing: -0.4 }}>{title}</h1>
      </div>
      {action}
    </div>
  );
}

function Button({ children, variant = "primary", onClick, style, type = "button", size = "md" }) {
  const base = {
    display: "inline-flex", alignItems: "center", gap: 7, borderRadius: 10, cursor: "pointer",
    fontWeight: 700, fontSize: size === "sm" ? 12.5 : 13.5, border: "none",
    padding: size === "sm" ? "7px 12px" : "10px 16px", transition: "opacity 0.15s, transform 0.1s",
  };
  const variants = {
    primary: { background: ORANGE, color: "#fff" },
    secondary: { background: "#EAF1FF", color: BLUE },
    ghost: { background: "transparent", color: MUTED, border: `1px solid ${LINE}` },
    danger: { background: "#FDECEC", color: RED },
  };
  return (
    <button
      type={type}
      onClick={onClick}
      style={{ ...base, ...variants[variant], ...style }}
      onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.97)")}
      onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
    >
      {children}
    </button>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 12.5, fontWeight: 600, color: MUTED }}>
      {label}
      {children}
    </label>
  );
}

const inputStyle = {
  border: `1px solid ${LINE}`, borderRadius: 9, padding: "9px 11px", fontSize: 13.5,
  color: INK, outline: "none", fontFamily: "inherit", background: "#FBFCFE",
};

/* ------------------------------------------------------------------ */
/*  Modal — novo lançamento                                            */
/* ------------------------------------------------------------------ */
function NovoLancamentoModal({ onClose, onSave, socios, editing }) {
  const [form, setForm] = useState(() => editing ? {
    descricao: editing.descricao, categoria: editing.categoria, tipo: editing.tipo, fornecedor: editing.fornecedor,
    valor: String(editing.valor), periodicidade: editing.periodicidade, recorrencia: editing.recorrencia,
    competencia: editing.competencia, vencimento: editing.vencimento, socioPagador: editing.socioPagador,
    status: editing.status, formaPagamento: editing.formaPagamento, observacoes: editing.observacoes || "",
  } : {
    descricao: "", categoria: CATEGORIAS[0], tipo: "Despesa", fornecedor: "",
    valor: "", periodicidade: "Mensal", recorrencia: "Não",
    competencia: `${YEAR}-${String(CURRENT_MONTH_IDX + 1).padStart(2, "0")}`,
    vencimento: "", socioPagador: socios[0]?.id, status: "Pendente", formaPagamento: "Pix", observacoes: "",
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,27,54,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD, borderRadius: 18, width: 560, maxWidth: "100%", maxHeight: "90vh", overflowY: "auto", padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 18, fontWeight: 800, color: INK, margin: 0 }}>{editing ? "Editar lançamento" : "Novo lançamento"}</h2>
          <button onClick={onClose} style={{ border: "none", background: "#F1F4F9", borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <X size={15} color={MUTED} />
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Descrição">
              <input style={inputStyle} value={form.descricao} onChange={set("descricao")} placeholder="Ex: Campanha Google Ads" />
            </Field>
          </div>
          <Field label="Tipo">
            <select style={inputStyle} value={form.tipo} onChange={set("tipo")}>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Categoria">
            <select style={inputStyle} value={form.categoria} onChange={set("categoria")}>
              {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Fornecedor">
            <input style={inputStyle} value={form.fornecedor} onChange={set("fornecedor")} placeholder="Ex: Google Ads" />
          </Field>
          <Field label="Valor total (R$)">
            <input style={inputStyle} type="number" step="0.01" value={form.valor} onChange={set("valor")} placeholder="0,00" />
          </Field>
          <Field label="Competência">
            <input style={inputStyle} type="month" value={form.competencia} onChange={set("competencia")} />
          </Field>
          <Field label="Vencimento">
            <input style={inputStyle} type="date" value={form.vencimento} onChange={set("vencimento")} />
          </Field>
          <Field label="Periodicidade">
            <select style={inputStyle} value={form.periodicidade} onChange={set("periodicidade")}>
              {PERIODICIDADES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Recorrente?">
            <select style={inputStyle} value={form.recorrencia} onChange={set("recorrencia")}>
              <option>Não</option><option>Sim</option>
            </select>
          </Field>
          <Field label="Sócio pagador">
            <select style={inputStyle} value={form.socioPagador} onChange={set("socioPagador")}>
              {socios.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select style={inputStyle} value={form.status} onChange={set("status")}>
              <option>Pendente</option><option>Pago</option><option>Previsto</option><option>Vencido</option>
            </select>
          </Field>
          <Field label="Forma de pagamento">
            <select style={inputStyle} value={form.formaPagamento} onChange={set("formaPagamento")}>
              <option>Pix</option><option>Cartão</option><option>Boleto</option><option>Transferência</option>
            </select>
          </Field>
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Observações">
              <input style={inputStyle} value={form.observacoes} onChange={set("observacoes")} placeholder="Opcional" />
            </Field>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={() => {
              if (!form.descricao || !form.valor) return;
              onSave({ ...(editing ? { id: editing.id } : {}), ...form, valor: parseFloat(form.valor), divisao: "igual" });
              onClose();
            }}
          >
            {editing ? "Salvar alterações" : "Salvar lançamento"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function EditSocioModal({ socio, onClose, onSave }) {
  const [form, setForm] = useState({ nome: socio.nome, email: socio.email, participacao: socio.participacao, status: socio.status });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,27,54,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD, borderRadius: 18, width: 420, maxWidth: "100%", padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 18, fontWeight: 800, color: INK, margin: 0 }}>Editar sócio</h2>
          <button onClick={onClose} style={{ border: "none", background: "#F1F4F9", borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <X size={15} color={MUTED} />
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Nome"><input style={inputStyle} value={form.nome} onChange={set("nome")} /></Field>
          <Field label="E-mail"><input style={inputStyle} type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="Participação (%)"><input style={inputStyle} type="number" step="0.01" value={form.participacao} onChange={set("participacao")} /></Field>
          <Field label="Status">
            <select style={inputStyle} value={form.status} onChange={set("status")}>
              <option>Ativo</option><option>Inativo</option>
            </select>
          </Field>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { if (!form.nome) return; onSave({ id: socio.id, ...form, participacao: parseFloat(form.participacao) }); onClose(); }}>Salvar alterações</Button>
        </div>
      </div>
    </div>
  );
}

function EditAporteModal({ aporte, socios, onClose, onSave }) {
  const [form, setForm] = useState({ socioId: aporte.socioId, valor: String(aporte.valor), data: aporte.data, descricao: aporte.descricao || "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,27,54,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD, borderRadius: 18, width: 420, maxWidth: "100%", padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 18, fontWeight: 800, color: INK, margin: 0 }}>Editar aporte</h2>
          <button onClick={onClose} style={{ border: "none", background: "#F1F4F9", borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={15} color={MUTED} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Sócio">
            <select style={inputStyle} value={form.socioId} onChange={set("socioId")}>
              {socios.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </Field>
          <Field label="Valor (R$)"><input style={inputStyle} type="number" step="0.01" value={form.valor} onChange={set("valor")} /></Field>
          <Field label="Data"><input style={inputStyle} type="date" value={form.data} onChange={set("data")} /></Field>
          <Field label="Descrição"><input style={inputStyle} value={form.descricao} onChange={set("descricao")} /></Field>
          <div style={{ fontSize: 11.5, color: MUTED }}>Criado em {aporte.criadoEm ? new Date(aporte.criadoEm).toLocaleString("pt-BR") : "—"}{aporte.atualizadoEm && aporte.atualizadoEm !== aporte.criadoEm ? ` · Última alteração em ${new Date(aporte.atualizadoEm).toLocaleString("pt-BR")}` : ""}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { if (!form.valor) return; onSave({ id: aporte.id, ...form, valor: parseFloat(form.valor) }); onClose(); }}>Salvar alterações</Button>
        </div>
      </div>
    </div>
  );
}

function NovaReceitaModal({ onClose, onSave, socios, editing }) {
  const [form, setForm] = useState(() => editing ? {
    descricao: editing.descricao, cliente: editing.cliente || "", categoria: editing.categoria, subcategoria: editing.subcategoria || "",
    valor: String(editing.valor), competencia: editing.competencia, dataPrevista: editing.dataPrevista || "",
    dataRecebimento: editing.dataRecebimento || "", status: editing.status, formaPagamento: editing.formaPagamento || "Pix",
    socioResponsavel: editing.socioResponsavel, observacoes: editing.observacoes || "",
  } : {
    descricao: "", cliente: "", categoria: RECEITA_CATEGORIAS[0], subcategoria: "", valor: "",
    competencia: `${YEAR}-${String(CURRENT_MONTH_IDX + 1).padStart(2, "0")}`, dataPrevista: "", dataRecebimento: "",
    status: "Pendente", formaPagamento: "Pix", socioResponsavel: socios[0]?.id, observacoes: "",
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,27,54,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD, borderRadius: 18, width: 560, maxWidth: "100%", maxHeight: "90vh", overflowY: "auto", padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 18, fontWeight: 800, color: INK, margin: 0 }}>{editing ? "Editar receita" : "Nova receita"}</h2>
          <button onClick={onClose} style={{ border: "none", background: "#F1F4F9", borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={15} color={MUTED} /></button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ gridColumn: "1 / -1" }}><Field label="Descrição"><input style={inputStyle} value={form.descricao} onChange={set("descricao")} placeholder="Ex: Plano empresa de mudança — Cliente X" /></Field></div>
          <Field label="Cliente"><input style={inputStyle} value={form.cliente} onChange={set("cliente")} /></Field>
          <Field label="Categoria">
            <select style={inputStyle} value={form.categoria} onChange={set("categoria")}>{RECEITA_CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Subcategoria"><input style={inputStyle} value={form.subcategoria} onChange={set("subcategoria")} /></Field>
          <Field label="Valor (R$)"><input style={inputStyle} type="number" step="0.01" value={form.valor} onChange={set("valor")} /></Field>
          <Field label="Competência"><input style={inputStyle} type="month" value={form.competencia} onChange={set("competencia")} /></Field>
          <Field label="Sócio responsável">
            <select style={inputStyle} value={form.socioResponsavel} onChange={set("socioResponsavel")}>{socios.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
          </Field>
          <Field label="Data prevista de recebimento"><input style={inputStyle} type="date" value={form.dataPrevista} onChange={set("dataPrevista")} /></Field>
          <Field label="Data efetiva de recebimento"><input style={inputStyle} type="date" value={form.dataRecebimento} onChange={set("dataRecebimento")} /></Field>
          <Field label="Status">
            <select style={inputStyle} value={form.status} onChange={set("status")}><option>Pendente</option><option>Recebida</option><option>Cancelada</option></select>
          </Field>
          <Field label="Forma de pagamento">
            <select style={inputStyle} value={form.formaPagamento} onChange={set("formaPagamento")}><option>Pix</option><option>Cartão</option><option>Boleto</option><option>Transferência</option></select>
          </Field>
          <div style={{ gridColumn: "1 / -1" }}><Field label="Observações"><input style={inputStyle} value={form.observacoes} onChange={set("observacoes")} /></Field></div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { if (!form.descricao || !form.valor) return; onSave({ ...(editing ? { id: editing.id } : {}), ...form, valor: parseFloat(form.valor) }); onClose(); }}>
            {editing ? "Salvar alterações" : "Salvar receita"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function HistoricoModal({ entidade, id, titulo, auditoria, onClose }) {
  const eventos = auditoria.filter((a) => a.lancamentoId === id && a.entidade === entidade).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  const acaoColor = { "Criação": GREEN, "Edição": BLUE, "Alteração de status": AMBER, "Exclusão": RED, "Cancelamento": RED, "Reativação": GREEN };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,27,54,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD, borderRadius: 18, width: 520, maxWidth: "100%", maxHeight: "80vh", overflowY: "auto", padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <h2 style={{ fontFamily: "'Sora', Inter, sans-serif", fontSize: 17, fontWeight: 800, color: INK, margin: 0 }}>Histórico de alterações</h2>
          <button onClick={onClose} style={{ border: "none", background: "#F1F4F9", borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={15} color={MUTED} /></button>
        </div>
        <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 16 }}>{titulo}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {eventos.map((e, i) => (
            <div key={e.id} style={{ display: "flex", gap: 12, paddingBottom: 16, position: "relative" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                <span style={{ width: 9, height: 9, borderRadius: 999, background: acaoColor[e.acao] || MUTED, marginTop: 3 }} />
                {i < eventos.length - 1 && <span style={{ width: 2, flex: 1, background: LINE, marginTop: 4 }} />}
              </div>
              <div style={{ paddingBottom: 4 }}>
                <div style={{ fontSize: 12, color: MUTED, fontWeight: 600 }}>{new Date(e.timestamp).toLocaleString("pt-BR")}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: INK, marginTop: 2 }}>{e.acao}{e.campo && e.campo !== "—" ? ` — ${e.campo}` : ""}</div>
                {e.valorAnterior !== "—" || e.valorNovo !== "—" ? (
                  <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>
                    {e.valorAnterior !== "—" && <span style={{ textDecoration: "line-through" }}>{e.valorAnterior}</span>} {e.valorNovo !== "—" && <span style={{ color: INK, fontWeight: 700 }}>→ {e.valorNovo}</span>}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
          {eventos.length === 0 && <div style={{ fontSize: 12.5, color: MUTED, textAlign: "center", padding: 20 }}>Nenhum evento de auditoria registrado para este item.</div>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sidebar                                                             */
/* ------------------------------------------------------------------ */
const NAV_SECTIONS = [
  { group: "Visão geral", items: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "analises", label: "Análises", icon: LineChartIcon },
  ]},
  { group: "Movimentações", items: [
    { id: "lancamentos", label: "Lançamentos", icon: Receipt },
    { id: "receitas", label: "Receitas", icon: DollarSign },
    { id: "contas", label: "Contas a Pagar", icon: CalendarClock },
    { id: "investimentos", label: "Investimentos", icon: TrendingUp },
    { id: "aportes", label: "Aportes", icon: PiggyBank },
    { id: "caixa", label: "Fluxo de Caixa", icon: Wallet },
  ]},
  { group: "Sócios", items: [
    { id: "socios", label: "Sócios", icon: Users },
    { id: "acertos", label: "Acertos", icon: Scale },
  ]},
  { group: "Gestão", items: [
    { id: "relatorios", label: "Relatórios", icon: FileBarChart },
    { id: "auditoria", label: "Auditoria", icon: History },
    { id: "config", label: "Configurações", icon: Settings },
  ]},
];

function Sidebar({ view, setView, contasVencendo }) {
  return (
    <div style={{ width: 236, background: NAVY, minHeight: "100vh", padding: "20px 14px", display: "flex", flexDirection: "column", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "4px 8px 22px" }}>
        <div style={{ width: 32, height: 32, borderRadius: 9, background: `linear-gradient(135deg, ${BLUE}, ${ORANGE})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Building2 size={16} color="#fff" />
        </div>
        <div>
          <div style={{ color: "#fff", fontWeight: 800, fontSize: 14.5, fontFamily: "'Sora', Inter, sans-serif", letterSpacing: -0.2 }}>MudeVapt</div>
          <div style={{ color: "rgba(255,255,255,0.45)", fontSize: 10.5, fontWeight: 600, letterSpacing: 0.3 }}>Gestão Financeira</div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18, overflowY: "auto" }}>
        {NAV_SECTIONS.map((sec) => (
          <div key={sec.group}>
            <div style={{ color: "rgba(255,255,255,0.32)", fontSize: 10.5, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", padding: "0 12px 6px" }}>{sec.group}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {sec.items.map((it) => (
                <NavItem key={it.id} icon={it.icon} label={it.label} active={view === it.id} onClick={() => setView(it.id)}
                  badge={it.id === "contas" && contasVencendo > 0 ? contasVencendo : null} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: "auto", padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.05)" }}>
        <div style={{ color: "rgba(255,255,255,0.85)", fontSize: 11.5, fontWeight: 700 }}>Regra de divisão</div>
        <div style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, marginTop: 3, lineHeight: 1.4 }}>Custos divididos igualmente entre 3 sócios, salvo configuração específica.</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main App                                                            */
/* ------------------------------------------------------------------ */
export default function MudeVaptFinanceiro() {
  const [lancamentos, setLancamentos] = useState(buildSeedLancamentos);
  const [socios, setSocios] = useState(SEED_SOCIOS);
  const [investimentos, setInvestimentos] = useState([]);
  const [aportes, setAportes] = useState(buildSeedAportes);
  const [receitas, setReceitas] = useState([]);
  const [view, setView] = useState("dashboard");
  const [monthIdx, setMonthIdx] = useState(CURRENT_MONTH_IDX);
  const [year] = useState(YEAR);
  const [showModal, setShowModal] = useState(false);
  const [editingLancamento, setEditingLancamento] = useState(null);
  const [editingSocio, setEditingSocio] = useState(null);
  const [showSocioModal, setShowSocioModal] = useState(false);
  const [search, setSearch] = useState("");
  const [auditoria, setAuditoria] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const [historico, setHistorico] = useState(null); // { entidade, id, titulo } | null

  /* -------------------- Persistência real (Supabase) -------------------- */
  // Carrega tudo do banco na montagem. Se as tabelas estiverem vazias (primeiro uso),
  // grava os dados iniciais da MudeVapt no banco em vez de deixá-los só em memória.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!SUPABASE_CONFIGURED) { setDataLoaded(true); setStorageOk(false); return; }
      try {
        let [s, l, inv, apo, rec, aud] = await Promise.all([
          sb.select("socios"),
          sb.select("lancamentos", "data.desc"),
          sb.select("investimentos"),
          sb.select("aportes", "data.desc"),
          sb.select("receitas", "data.desc"),
          sb.select("auditoria", "timestamp.desc"),
        ]);
        if (!s.length) {
          const seedSocios = SEED_SOCIOS, seedLanc = buildSeedLancamentos(), seedApo = buildSeedAportes();
          await sb.insert("socios", seedSocios.map(objToSnake));
          await sb.insert("lancamentos", seedLanc.map(objToSnake));
          await sb.insert("aportes", seedApo.map(objToSnake));
          s = seedSocios; l = seedLanc; inv = []; apo = seedApo; rec = []; aud = [];
        } else {
          s = s.map(objToCamel); l = l.map(objToCamel); inv = inv.map(objToCamel);
          apo = apo.map(objToCamel); rec = rec.map(objToCamel); aud = aud.map(objToCamel);
        }
        if (cancelled) return;
        setSocios(s); setLancamentos(l); setInvestimentos(inv); setAportes(apo); setReceitas(rec); setAuditoria(aud);
        setStorageOk(true);
      } catch {
        if (!cancelled) setStorageOk(false);
      } finally {
        if (!cancelled) setDataLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const resetToSeed = useCallback(async () => {
    const seedSocios = SEED_SOCIOS, seedLanc = buildSeedLancamentos(), seedApo = buildSeedAportes();
    try {
      await Promise.all(["lancamentos", "investimentos", "aportes", "receitas", "auditoria"].map((t) => sb.removeAll(t)));
      await sb.removeAll("socios");
      await sb.insert("socios", seedSocios.map(objToSnake));
      await sb.insert("lancamentos", seedLanc.map(objToSnake));
      await sb.insert("aportes", seedApo.map(objToSnake));
      setSocios(seedSocios); setLancamentos(seedLanc); setInvestimentos([]); setAportes(seedApo); setReceitas([]); setAuditoria([]);
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, []);

  /* -------------------- Auditoria -------------------- */
  const logAudit = useCallback(async (entries) => {
    const list = (Array.isArray(entries) ? entries : [entries]).map((e) => ({ id: uid(), timestamp: new Date().toISOString(), usuario: "Painel MudeVapt", ...e }));
    setAuditoria((prev) => [...list, ...prev]);
    if (!SUPABASE_CONFIGURED) return;
    try { await sb.insert("auditoria", list.map(objToSnake)); } catch { setStorageOk(false); }
  }, []);

  // Compara um objeto "antes" e "depois" campo a campo e devolve os registros de auditoria correspondentes.
  const diffFields = (entidade, id, descricao, before, after, labels) => {
    const changes = [];
    Object.keys(labels).forEach((k) => {
      const a = before?.[k], b = after?.[k];
      if (String(a ?? "") !== String(b ?? "")) {
        changes.push({ entidade, acao: "Edição", lancamentoId: id, descricao, campo: labels[k], valorAnterior: String(a ?? "—"), valorNovo: String(b ?? "—") });
      }
    });
    return changes;
  };

  const FIELD_LABELS = {
    descricao: "Descrição", categoria: "Categoria", tipo: "Tipo", fornecedor: "Fornecedor",
    valor: "Valor", periodicidade: "Periodicidade", recorrencia: "Recorrência", competencia: "Competência",
    vencimento: "Vencimento", socioPagador: "Sócio pagador", status: "Status", formaPagamento: "Forma de pagamento",
    observacoes: "Observações",
  };
  const SOCIO_FIELD_LABELS = { nome: "Nome", email: "E-mail", participacao: "Participação (%)", status: "Status" };
  const APORTE_FIELD_LABELS = { socioId: "Sócio", valor: "Valor", data: "Data", descricao: "Descrição", categoria: "Categoria", status: "Status" };
  const RECEITA_FIELD_LABELS = {
    descricao: "Descrição", cliente: "Cliente", categoria: "Categoria", subcategoria: "Subcategoria", valor: "Valor",
    competencia: "Competência", dataPrevista: "Data prevista", dataRecebimento: "Data de recebimento",
    status: "Status", formaPagamento: "Forma de pagamento", socioResponsavel: "Sócio responsável", observacoes: "Observações",
  };

  /* -------------------- Lançamentos -------------------- */
  const saveLancamento = useCallback(async (l) => {
    try {
      if (l.id) {
        const before = lancamentos.find((x) => x.id === l.id);
        const changes = diffFields("Lançamento", l.id, before?.descricao, before, l, FIELD_LABELS);
        const patch = { ...l }; delete patch.id; patch.atualizadoEm = new Date().toISOString();
        if (SUPABASE_CONFIGURED) {
          const [updated] = await sb.update("lancamentos", l.id, objToSnake(patch));
          setLancamentos((prev) => prev.map((x) => x.id === l.id ? objToCamel(updated) : x));
        } else {
          setLancamentos((prev) => prev.map((x) => x.id === l.id ? { ...x, ...patch } : x));
        }
        if (changes.length) await logAudit(changes);
      } else {
        const novo = { id: uid(), criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), ...l };
        if (SUPABASE_CONFIGURED) {
          const [inserted] = await sb.insert("lancamentos", objToSnake(novo));
          setLancamentos((prev) => [objToCamel(inserted), ...prev]);
        } else {
          setLancamentos((prev) => [novo, ...prev]);
        }
        await logAudit({ entidade: "Lançamento", acao: "Criação", lancamentoId: novo.id, descricao: novo.descricao, campo: "—", valorAnterior: "—", valorNovo: fmtBRL(novo.valor) });
      }
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [lancamentos, logAudit]);

  const toggleStatus = useCallback(async (id) => {
    const l = lancamentos.find((x) => x.id === id);
    if (!l) return;
    const novoStatus = l.status === "Pago" ? "Pendente" : "Pago";
    try {
      const patch = { status: novoStatus, atualizadoEm: new Date().toISOString() };
      if (SUPABASE_CONFIGURED) {
        const [updated] = await sb.update("lancamentos", id, objToSnake(patch));
        setLancamentos((prev) => prev.map((x) => x.id === id ? objToCamel(updated) : x));
      } else {
        setLancamentos((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x));
      }
      await logAudit({ entidade: "Lançamento", acao: "Alteração de status", lancamentoId: id, descricao: l.descricao, campo: "Status", valorAnterior: l.status, valorNovo: novoStatus });
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [lancamentos, logAudit]);

  const removeLancamento = useCallback(async (id) => {
    const alvo = lancamentos.find((x) => x.id === id);
    try {
      if (SUPABASE_CONFIGURED) await sb.remove("lancamentos", id);
      setLancamentos((prev) => prev.filter((x) => x.id !== id));
      if (alvo) await logAudit({ entidade: "Lançamento", acao: "Exclusão", lancamentoId: id, descricao: alvo.descricao, campo: "—", valorAnterior: fmtBRL(alvo.valor), valorNovo: "—" });
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [lancamentos, logAudit]);

  /* -------------------- Sócios -------------------- */
  const updateSocio = useCallback(async (s) => {
    const before = socios.find((x) => x.id === s.id);
    const changes = diffFields("Sócio", s.id, `Sócio: ${before?.nome}`, before, s, SOCIO_FIELD_LABELS);
    try {
      const patch = { ...s }; delete patch.id;
      if (SUPABASE_CONFIGURED) {
        const [updated] = await sb.update("socios", s.id, objToSnake(patch));
        setSocios((prev) => prev.map((x) => x.id === s.id ? objToCamel(updated) : x));
      } else {
        setSocios((prev) => prev.map((x) => x.id === s.id ? { ...x, ...patch } : x));
      }
      if (changes.length) await logAudit(changes);
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [socios, logAudit]);

  /* -------------------- Investimentos -------------------- */
  const addInvestimento = useCallback(async (inv) => {
    const novo = { id: uid(), status: "Ativo", criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), ...inv };
    try {
      if (SUPABASE_CONFIGURED) {
        const [inserted] = await sb.insert("investimentos", objToSnake(novo));
        setInvestimentos((p) => [...p, objToCamel(inserted)]);
      } else {
        setInvestimentos((p) => [...p, novo]);
      }
      await logAudit({ entidade: "Investimento", acao: "Criação", lancamentoId: novo.id, descricao: novo.descricao, campo: "—", valorAnterior: "—", valorNovo: fmtBRL(novo.valor) });
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [logAudit]);

  /* -------------------- Aportes (com edição e cancelamento lógico) -------------------- */
  const saveAporte = useCallback(async (a) => {
    try {
      if (a.id) {
        const before = aportes.find((x) => x.id === a.id);
        const changes = diffFields("Aporte", a.id, `Aporte de ${socioNameRef.current(before?.socioId)}`, before, a, APORTE_FIELD_LABELS);
        const patch = { ...a }; delete patch.id; patch.atualizadoEm = new Date().toISOString();
        if (SUPABASE_CONFIGURED) {
          const [updated] = await sb.update("aportes", a.id, objToSnake(patch));
          setAportes((prev) => prev.map((x) => x.id === a.id ? objToCamel(updated) : x));
        } else {
          setAportes((prev) => prev.map((x) => x.id === a.id ? { ...x, ...patch } : x));
        }
        if (changes.length) await logAudit(changes);
      } else {
        const novo = { id: uid(), status: "Ativo", criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), ...a };
        if (SUPABASE_CONFIGURED) {
          const [inserted] = await sb.insert("aportes", objToSnake(novo));
          setAportes((prev) => [objToCamel(inserted), ...prev]);
        } else {
          setAportes((prev) => [novo, ...prev]);
        }
        await logAudit({ entidade: "Aporte", acao: "Criação", lancamentoId: novo.id, descricao: `Aporte de ${socioNameRef.current(novo.socioId)}`, campo: "—", valorAnterior: "—", valorNovo: fmtBRL(novo.valor) });
      }
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [aportes, logAudit]);

  const cancelAporte = useCallback(async (id) => {
    const a = aportes.find((x) => x.id === id);
    if (!a) return;
    const novoStatus = a.status === "Cancelado" ? "Ativo" : "Cancelado";
    try {
      const patch = { status: novoStatus, atualizadoEm: new Date().toISOString() };
      if (SUPABASE_CONFIGURED) {
        const [updated] = await sb.update("aportes", id, objToSnake(patch));
        setAportes((prev) => prev.map((x) => x.id === id ? objToCamel(updated) : x));
      } else {
        setAportes((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x));
      }
      await logAudit({ entidade: "Aporte", acao: novoStatus === "Cancelado" ? "Cancelamento" : "Reativação", lancamentoId: id, descricao: `Aporte de ${socioNameRef.current(a.socioId)}`, campo: "Status", valorAnterior: a.status || "Ativo", valorNovo: novoStatus });
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [aportes, logAudit]);

  /* -------------------- Receitas -------------------- */
  const saveReceita = useCallback(async (r) => {
    try {
      if (r.id) {
        const before = receitas.find((x) => x.id === r.id);
        const changes = diffFields("Receita", r.id, before?.descricao, before, r, RECEITA_FIELD_LABELS);
        const patch = { ...r }; delete patch.id; patch.atualizadoEm = new Date().toISOString();
        if (SUPABASE_CONFIGURED) {
          const [updated] = await sb.update("receitas", r.id, objToSnake(patch));
          setReceitas((prev) => prev.map((x) => x.id === r.id ? objToCamel(updated) : x));
        } else {
          setReceitas((prev) => prev.map((x) => x.id === r.id ? { ...x, ...patch } : x));
        }
        if (changes.length) await logAudit(changes);
      } else {
        const novo = { id: uid(), status: "Pendente", criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), ...r };
        if (SUPABASE_CONFIGURED) {
          const [inserted] = await sb.insert("receitas", objToSnake(novo));
          setReceitas((prev) => [objToCamel(inserted), ...prev]);
        } else {
          setReceitas((prev) => [novo, ...prev]);
        }
        await logAudit({ entidade: "Receita", acao: "Criação", lancamentoId: novo.id, descricao: novo.descricao, campo: "—", valorAnterior: "—", valorNovo: fmtBRL(novo.valor) });
      }
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [receitas, logAudit]);

  const cancelReceita = useCallback(async (id) => {
    const r = receitas.find((x) => x.id === id);
    if (!r) return;
    const novoStatus = r.status === "Cancelada" ? "Pendente" : "Cancelada";
    try {
      const patch = { status: novoStatus, atualizadoEm: new Date().toISOString() };
      if (SUPABASE_CONFIGURED) {
        const [updated] = await sb.update("receitas", id, objToSnake(patch));
        setReceitas((prev) => prev.map((x) => x.id === id ? objToCamel(updated) : x));
      } else {
        setReceitas((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x));
      }
      await logAudit({ entidade: "Receita", acao: novoStatus === "Cancelada" ? "Cancelamento" : "Reativação", lancamentoId: id, descricao: r.descricao, campo: "Status", valorAnterior: r.status, valorNovo: novoStatus });
      setStorageOk(true);
    } catch { setStorageOk(false); }
  }, [receitas, logAudit]);

  const competenciaAtual = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
  const competenciaAnterior = `${year}-${String(monthIdx === 0 ? 12 : monthIdx).padStart(2, "0")}`;
  const numSocios = socios.length;
  const socioName = (id) => socios.find((s) => s.id === id)?.nome || "—";
  const socioNameRef = useRef(socioName);
  socioNameRef.current = socioName;

  /* ---------------- derived data ---------------- */
  const forCompetencia = (comp) => lancamentos.filter((l) => l.competencia === comp);

  const totalsFor = (comp) => {
    const rows = forCompetencia(comp).filter((l) => l.tipo === "Despesa");
    const total = rows.reduce((s, r) => s + r.valor, 0);
    return total;
  };

  const despesasMes = totalsFor(competenciaAtual);
  const despesasMesAnterior = totalsFor(competenciaAnterior);
  const deltaDespesas = despesasMesAnterior ? ((despesasMes - despesasMesAnterior) / despesasMesAnterior) * 100 : 0;

  const investimentosMes = investimentos.filter((i) => i.competencia === competenciaAtual).reduce((s, i) => s + i.valor, 0);
  const receitasAtivas = receitas.filter((r) => r.status !== "Cancelada");
  const receitasMes = receitasAtivas.filter((r) => r.competencia === competenciaAtual).reduce((s, r) => s + r.valor, 0);
  const receitasMesAnterior = receitasAtivas.filter((r) => r.competencia === competenciaAnterior).reduce((s, r) => s + r.valor, 0);
  const deltaReceitas = receitasMesAnterior ? ((receitasMes - receitasMesAnterior) / receitasMesAnterior) * 100 : 0;
  const aportesAtivos = aportes.filter((a) => a.status !== "Cancelado");
  const aportesMes = aportesAtivos.filter((a) => a.data?.startsWith(competenciaAtual)).reduce((s, a) => s + a.valor, 0);
  const resultadoMes = receitasMes - despesasMes - investimentosMes;
  const resultadoOperacional = receitasMes - despesasMes;
  const fluxoFinanceiroMes = receitasMes - despesasMes - investimentosMes + aportesMes;
  const custoPorSocio = despesasMes / numSocios;

  const despesasPendentes = lancamentos.filter((l) => l.tipo === "Despesa" && l.status !== "Pago").reduce((s, l) => s + l.valor, 0);
  const totalInvestidoGeral = investimentos.reduce((s, i) => s + i.valor, 0);
  const totalAportesGeral = aportesAtivos.reduce((s, a) => s + a.valor, 0);
  const totalReceitasGeral = receitasAtivas.reduce((s, r) => s + r.valor, 0);

  // Evolução 12 meses
  const evolucao = useMemo(() => MONTHS.map((m, i) => {
    const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
    const desp = totalsFor(comp);
    const inv = investimentos.filter((x) => x.competencia === comp).reduce((s, x) => s + x.valor, 0);
    return { mes: m, Despesas: Math.round(desp * 100) / 100, Investimentos: Math.round(inv * 100) / 100 };
  }), [lancamentos, investimentos, year]);

  // Evolução de gastos por categoria, mês a mês (Despesas + Investimentos, nunca Aportes)
  const [gastosFiltroTipo, setGastosFiltroTipo] = useState("Todos"); // Despesas | Investimentos | Todos
  const [gastosFiltroCategoria, setGastosFiltroCategoria] = useState("Todas");
  const gastosPorCategoriaMes = useMemo(() => {
    return MONTHS.map((m, i) => {
      const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
      const row = { mes: m };
      CATEGORIAS.forEach((cat) => {
        if (gastosFiltroCategoria !== "Todas" && gastosFiltroCategoria !== cat) return;
        let total = 0;
        if (gastosFiltroTipo !== "Investimentos") {
          total += lancamentos.filter((l) => l.tipo === "Despesa" && l.competencia === comp && l.categoria === cat).reduce((s, l) => s + l.valor, 0);
        }
        if (gastosFiltroTipo !== "Despesas") {
          total += investimentos.filter((x) => x.competencia === comp && x.categoria === cat).reduce((s, x) => s + x.valor, 0);
        }
        row[cat] = Math.round(total * 100) / 100;
      });
      return row;
    });
  }, [lancamentos, investimentos, year, gastosFiltroTipo, gastosFiltroCategoria]);
  const categoriasVisiveis = gastosFiltroCategoria === "Todas" ? CATEGORIAS : [gastosFiltroCategoria];

  // Distribuição por categoria (mês atual)
  const distribuicao = useMemo(() => {
    const rows = forCompetencia(competenciaAtual).filter((l) => l.tipo === "Despesa");
    const map = {};
    rows.forEach((r) => { map[r.categoria] = (map[r.categoria] || 0) + r.valor; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [lancamentos, competenciaAtual]);

  // Custos por fornecedor
  const porFornecedor = useMemo(() => {
    const rows = forCompetencia(competenciaAtual).filter((l) => l.tipo === "Despesa");
    const map = {};
    rows.forEach((r) => { map[r.fornecedor] = (map[r.fornecedor] || 0) + r.valor; });
    return Object.entries(map).map(([name, valor]) => ({ name, valor })).sort((a, b) => b.valor - a.valor);
  }, [lancamentos, competenciaAtual]);

  // Fluxo de caixa 12 meses
  const fluxoCaixa = useMemo(() => {
    let saldo = 0;
    return MONTHS.map((m, i) => {
      const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
      const desp = totalsFor(comp);
      const inv = investimentos.filter((x) => x.competencia === comp).reduce((s, x) => s + x.valor, 0);
      const rec = receitasAtivas.filter((x) => x.competencia === comp).reduce((s, x) => s + x.valor, 0);
      const apo = aportesAtivos.filter((x) => x.data?.startsWith(comp)).reduce((s, x) => s + x.valor, 0);
      const entradas = rec + apo;
      const saidas = desp + inv;
      saldo += entradas - saidas;
      return { mes: m, Entradas: entradas, Saidas: saidas, Saldo: Math.round(saldo * 100) / 100 };
    });
  }, [lancamentos, investimentos, receitas, aportes, year]);

  // Evolução de aportes por sócio, mês a mês
  const evolucaoAportes = useMemo(() => {
    return MONTHS.map((m, i) => {
      const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
      const row = { mes: m };
      let total = 0;
      socios.forEach((s) => {
        const v = aportesAtivos.filter((a) => a.socioId === s.id && a.data?.startsWith(comp)).reduce((sum, a) => sum + a.valor, 0);
        row[s.nome] = v;
        total += v;
      });
      row.Total = total;
      return row;
    });
  }, [aportes, socios, year]);
  let acumuladoAportes = 0;
  const evolucaoAportesAcumulado = evolucaoAportes.map((r) => { acumuladoAportes += r.Total; return { mes: r.mes, Acumulado: Math.round(acumuladoAportes * 100) / 100 }; });

  // Evolução de receitas mês a mês + acumulado
  const evolucaoReceitas = useMemo(() => {
    let acc = 0;
    return MONTHS.map((m, i) => {
      const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
      const total = receitasAtivas.filter((r) => r.competencia === comp).reduce((s, r) => s + r.valor, 0);
      acc += total;
      return { mes: m, Receita: Math.round(total * 100) / 100, Acumulado: Math.round(acc * 100) / 100 };
    });
  }, [receitas, year]);

  const receitasPorCategoria = useMemo(() => {
    const map = {};
    receitasAtivas.filter((r) => r.competencia === competenciaAtual).forEach((r) => { map[r.categoria] = (map[r.categoria] || 0) + r.valor; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [receitas, competenciaAtual]);

  const receitasStatusMes = useMemo(() => {
    const rows = receitas.filter((r) => r.competencia === competenciaAtual);
    return {
      Recebido: rows.filter((r) => r.status === "Recebida").reduce((s, r) => s + r.valor, 0),
      Pendente: rows.filter((r) => r.status === "Pendente").reduce((s, r) => s + r.valor, 0),
      Cancelado: rows.filter((r) => r.status === "Cancelada").reduce((s, r) => s + r.valor, 0),
    };
  }, [receitas, competenciaAtual]);

  const receitasTabelaMensal = useMemo(() => MONTHS.map((m, i) => {
    const comp = `${year}-${String(i + 1).padStart(2, "0")}`;
    const rows = receitas.filter((r) => r.competencia === comp);
    return {
      mes: m,
      total: rows.filter((r) => r.status !== "Cancelada").reduce((s, r) => s + r.valor, 0),
      recebidas: rows.filter((r) => r.status === "Recebida").reduce((s, r) => s + r.valor, 0),
      pendentes: rows.filter((r) => r.status === "Pendente").reduce((s, r) => s + r.valor, 0),
      canceladas: rows.filter((r) => r.status === "Cancelada").reduce((s, r) => s + r.valor, 0),
    };
  }), [receitas, year]);

  const mediaMensalReceita = totalReceitasGeral / (receitasTabelaMensal.filter((m) => m.total > 0).length || 1);
  const mediaMensalAporte = totalAportesGeral / (evolucaoAportes.filter((m) => m.Total > 0).length || 1);
  const maiorAportador = useMemo(() => {
    const totals = socios.map((s) => ({ nome: s.nome, total: aportesAtivos.filter((a) => a.socioId === s.id).reduce((sum, a) => sum + a.valor, 0) }));
    return totals.sort((a, b) => b.total - a.total)[0];
  }, [aportes, socios]);

  const burnRate = despesasMes + investimentosMes;
  const saldoCaixa = fluxoCaixa[monthIdx]?.Saldo ?? 0;
  const runway = burnRate > 0 ? (saldoCaixa > 0 ? saldoCaixa / burnRate : 0) : 0;

  // Acertos entre sócios (mês atual)
  const acertos = useMemo(() => {
    const balances = {};
    socios.forEach((s) => (balances[s.id] = 0));
    forCompetencia(competenciaAtual).filter((l) => l.tipo === "Despesa").forEach((l) => {
      const split = l.valor / numSocios;
      socios.forEach((s) => { balances[s.id] -= split; });
      if (balances[l.socioPagador] !== undefined) balances[l.socioPagador] += l.valor;
    });
    return socios.map((s) => ({ ...s, saldo: balances[s.id] }));
  }, [lancamentos, competenciaAtual, socios, numSocios]);

  // Contas a pagar
  const hoje = new Date(`${year}-${String(CURRENT_MONTH_IDX + 1).padStart(2, "0")}-12`);
  const contasAPagar = useMemo(() => {
    return lancamentos.filter((l) => l.tipo === "Despesa" && l.status !== "Pago").map((l) => {
      const venc = new Date(l.vencimento);
      const diff = Math.round((venc - hoje) / (1000 * 60 * 60 * 24));
      let bucket = "Pagas";
      if (diff < 0) bucket = "Vencidas";
      else if (diff === 0) bucket = "Vencendo hoje";
      else if (diff <= 7) bucket = "Próximos 7 dias";
      else bucket = "Próximos 30 dias";
      return { ...l, diff, bucket };
    }).sort((a, b) => a.diff - b.diff);
  }, [lancamentos]);
  const vencendoBadge = contasAPagar.filter((c) => c.bucket === "Vencidas" || c.bucket === "Vencendo hoje").length;

  // filtered lançamentos table
  const filteredLancamentos = useMemo(() => {
    return lancamentos.filter((l) =>
      (l.descricao + l.fornecedor + l.categoria).toLowerCase().includes(search.toLowerCase())
    ).sort((a, b) => (a.data < b.data ? 1 : -1));
  }, [lancamentos, search]);

  const googleAdsShare = despesasMes ? (768.9 / despesasMes) * 100 : 0;
  const marketingTotal = distribuicao.find((d) => d.name === "Marketing")?.value || 0;
  const marketingShare = despesasMes ? (marketingTotal / despesasMes) * 100 : 0;

  /* ---------------- render helpers ---------------- */
  const MonthSelector = () => (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <select value={monthIdx} onChange={(e) => setMonthIdx(parseInt(e.target.value))} style={{ ...inputStyle, fontWeight: 700, color: BLUE, cursor: "pointer" }}>
        {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
      </select>
      <div style={{ ...inputStyle, background: "#EAF1FF", color: BLUE, fontWeight: 700, border: "none" }}>{year}</div>
    </div>
  );

  /* ---------------- views ---------------- */
  function ViewDashboard() {
    return (
      <>
        <SectionHeader eyebrow="MudeVapt · Visão Financeira" title={`${MONTHS_FULL[monthIdx]} ${year}`} action={<div style={{ display: "flex", gap: 10 }}><MonthSelector /><Button onClick={() => { setEditingLancamento(null); setShowModal(true); }}><Plus size={15} /> Novo lançamento</Button></div>} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 16 }}>
          <KpiCard label="Despesas do mês" value={fmtBRL(despesasMes)} delta={deltaDespesas} deltaGood={false} icon={Receipt} accent={RED} />
          <KpiCard label="Investimentos do mês" value={fmtBRL(investimentosMes)} icon={TrendingUp} accent={BLUE} />
          <KpiCard label="Receitas do mês" value={fmtBRL(receitasMes)} icon={Wallet} accent={GREEN} />
          <KpiCard label="Resultado do mês" value={fmtBRL(resultadoMes)} icon={Scale} accent={resultadoMes >= 0 ? GREEN : RED} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
          <KpiCard label={`Custo por sócio (${numSocios})`} value={fmtBRL(custoPorSocio)} icon={Users} accent={ORANGE} />
          <KpiCard label="Despesas pendentes" value={fmtBRL(despesasPendentes)} icon={Clock} accent={AMBER} />
          <KpiCard label="Resultado operacional" value={fmtBRL(resultadoOperacional)} icon={Scale} accent={resultadoOperacional >= 0 ? GREEN : RED} />
          <KpiCard label="Fluxo financeiro do mês" value={fmtBRL(fluxoFinanceiroMes)} icon={Wallet} accent={fluxoFinanceiroMes >= 0 ? GREEN : RED} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 14, marginBottom: 14 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: INK, marginBottom: 4, fontFamily: "'Sora', Inter, sans-serif" }}>Evolução financeira</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 12 }}>Despesas e investimentos ao longo de {year}</div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={evolucao}>
                <defs>
                  <linearGradient id="gradDesp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={BLUE} stopOpacity={0.25} /><stop offset="100%" stopColor={BLUE} stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke={LINE} vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v/1000}k`} />
                <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ borderRadius: 10, border: `1px solid ${LINE}`, fontSize: 12.5 }} />
                <Area type="monotone" dataKey="Despesas" stroke={BLUE} fill="url(#gradDesp)" strokeWidth={2.5} />
                <Line type="monotone" dataKey="Investimentos" stroke={ORANGE} strokeWidth={2.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: INK, marginBottom: 4, fontFamily: "'Sora', Inter, sans-serif" }}>Despesas por categoria</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 12 }}>{MONTHS_FULL[monthIdx]}</div>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={distribuicao} dataKey="value" nameKey="name" innerRadius={54} outerRadius={80} paddingAngle={3}>
                  {distribuicao.map((d, i) => <Cell key={i} fill={CAT_COLORS[d.name] || MUTED} />)}
                </Pie>
                <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ borderRadius: 10, border: `1px solid ${LINE}`, fontSize: 12.5 }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
              {distribuicao.map((d) => (
                <div key={d.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 6, color: INK, fontWeight: 600 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: CAT_COLORS[d.name] || MUTED }} /> {d.name}
                  </span>
                  <span style={{ color: MUTED, fontWeight: 600 }}>{fmtBRL(d.value)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card style={{ padding: 20, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: INK, fontFamily: "'Sora', Inter, sans-serif" }}>Evolução dos Gastos por Categoria</div>
              <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>Como cada categoria evoluiu mês a mês em {year}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <select style={inputStyle} value={gastosFiltroTipo} onChange={(e) => setGastosFiltroTipo(e.target.value)}>
                <option value="Todos">Despesas + Investimentos</option>
                <option value="Despesas">Só despesas</option>
                <option value="Investimentos">Só investimentos</option>
              </select>
              <select style={inputStyle} value={gastosFiltroCategoria} onChange={(e) => setGastosFiltroCategoria(e.target.value)}>
                <option value="Todas">Todas as categorias</option>
                {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={gastosPorCategoriaMes}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v/1000}k`} />
              <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ borderRadius: 10, border: `1px solid ${LINE}`, fontSize: 12.5 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {categoriasVisiveis.map((cat) => <Bar key={cat} dataKey={cat} fill={CAT_COLORS[cat] || MUTED} radius={[4,4,0,0]} />)}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: INK, marginBottom: 12, fontFamily: "'Sora', Inter, sans-serif" }}>Próximas contas</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {contasAPagar.slice(0, 5).map((c) => (
                <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 10, borderBottom: `1px solid ${LINE}` }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: INK }}>{c.descricao}</div>
                    <div style={{ fontSize: 11.5, color: MUTED }}>Vence {new Date(c.vencimento).toLocaleDateString("pt-BR")} · {c.bucket}</div>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: INK }}>{fmtBRL(c.valor)}</div>
                </div>
              ))}
              {contasAPagar.length === 0 && <div style={{ fontSize: 12.5, color: MUTED }}>Nenhuma conta pendente.</div>}
            </div>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: INK, marginBottom: 12, fontFamily: "'Sora', Inter, sans-serif" }}>Resumo dos sócios</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {acertos.map((s) => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 10, borderBottom: `1px solid ${LINE}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: s.cor }} />
                    <span style={{ fontSize: 13, fontWeight: 700, color: INK }}>{s.nome}</span>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: s.saldo >= 0 ? GREEN : RED }}>
                    {s.saldo >= 0 ? `+${fmtBRL(s.saldo)} a receber` : `${fmtBRL(Math.abs(s.saldo))} a pagar`}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </>
    );
  }

  function ViewLancamentos() {
    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Lançamentos" action={<Button onClick={() => { setEditingLancamento(null); setShowModal(true); }}><Plus size={15} /> Novo lançamento</Button>} />
        <Card style={{ padding: 16, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#F6F8FC", borderRadius: 10, padding: "8px 12px", maxWidth: 340 }}>
            <Search size={15} color={MUTED} />
            <input placeholder="Buscar por descrição, fornecedor ou categoria" value={search} onChange={(e) => setSearch(e.target.value)} style={{ border: "none", background: "transparent", outline: "none", fontSize: 13, flex: 1 }} />
          </div>
        </Card>
        <Card style={{ overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F6F8FC", textAlign: "left" }}>
                  {["Data","Descrição","Categoria","Tipo","Valor","Sócio pagador","Status",""].map((h) => (
                    <th key={h} style={{ padding: "10px 14px", fontSize: 11, fontWeight: 700, color: MUTED, textTransform: "uppercase", letterSpacing: 0.3 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredLancamentos.map((l) => (
                  <tr key={l.id} style={{ borderTop: `1px solid ${LINE}` }}>
                    <td style={{ padding: "10px 14px", color: MUTED }}>{new Date(l.data).toLocaleDateString("pt-BR")}</td>
                    <td style={{ padding: "10px 14px", fontWeight: 700, color: INK }}>{l.descricao}<div style={{ fontSize: 11, color: MUTED, fontWeight: 500 }}>{l.fornecedor}</div></td>
                    <td style={{ padding: "10px 14px" }}><span style={{ fontSize: 11.5, fontWeight: 700, color: CAT_COLORS[l.categoria] }}>{l.categoria}</span></td>
                    <td style={{ padding: "10px 14px", color: MUTED }}>{l.tipo}</td>
                    <td style={{ padding: "10px 14px", fontWeight: 700, color: INK }}>{fmtBRL(l.valor)}</td>
                    <td style={{ padding: "10px 14px", color: MUTED }}>{socioName(l.socioPagador)}</td>
                    <td style={{ padding: "10px 14px" }}><StatusPill status={l.status} /></td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => { setEditingLancamento(l); setShowModal(true); }} title="Editar" style={{ border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={13} color={MUTED} /></button>
                        <button onClick={() => setHistorico({ entidade: "Lançamento", id: l.id, titulo: l.descricao })} title="Ver histórico" style={{ border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><History size={13} color={MUTED} /></button>
                        <button onClick={() => toggleStatus(l.id)} title="Marcar como pago" style={{ border: "none", background: "#EAF1FF", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><CheckCircle2 size={13} color={BLUE} /></button>
                        <button onClick={() => removeLancamento(l.id)} title="Excluir" style={{ border: "none", background: "#FDECEC", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={13} color={RED} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  }

  function ViewContas() {
    const buckets = ["Vencidas", "Vencendo hoje", "Próximos 7 dias", "Próximos 30 dias"];
    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Contas a Pagar" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
          {buckets.map((b) => {
            const rows = contasAPagar.filter((c) => c.bucket === b);
            const color = b === "Vencidas" ? RED : b === "Vencendo hoje" ? AMBER : BLUE;
            return (
              <Card key={b} style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                  <AlertTriangle size={14} color={color} />
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: INK }}>{b}</span>
                  <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color, background: `${color}18`, padding: "1px 7px", borderRadius: 999 }}>{rows.length}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {rows.map((c) => (
                    <div key={c.id} style={{ borderBottom: `1px solid ${LINE}`, paddingBottom: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: INK }}>{c.descricao}</div>
                      <div style={{ fontSize: 11, color: MUTED }}>{new Date(c.vencimento).toLocaleDateString("pt-BR")} · {fmtBRL(c.valor)}</div>
                    </div>
                  ))}
                  {rows.length === 0 && <div style={{ fontSize: 11.5, color: MUTED }}>Nada por aqui.</div>}
                </div>
              </Card>
            );
          })}
        </div>
      </>
    );
  }

  function ViewInvestimentos() {
    const [f, setF] = useState({ descricao: "", categoria: "Marketing", valor: "", objetivo: "" });
    const porCategoria = useMemo(() => {
      const map = {};
      investimentos.forEach((i) => { map[i.categoria] = (map[i.categoria] || 0) + i.valor; });
      return Object.entries(map).map(([name, valor]) => ({ name, valor }));
    }, [investimentos]);
    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Investimentos" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 14 }}>
          <KpiCard label="Investido no mês" value={fmtBRL(investimentosMes)} icon={TrendingUp} accent={BLUE} />
          <KpiCard label="Investido no ano" value={fmtBRL(investimentos.reduce((s,i)=>s+i.valor,0))} icon={TrendingUp} accent={ORANGE} />
          <KpiCard label="Acumulado desde o início" value={fmtBRL(totalInvestidoGeral)} icon={PiggyBank} accent={GREEN} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.3fr", gap: 14, marginBottom: 14 }}>
          <Card style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>Registrar investimento</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Field label="Descrição"><input style={inputStyle} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Field>
              <Field label="Categoria">
                <select style={inputStyle} value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
                  {["Marketing","Tecnologia","Produto","Desenvolvimento","Equipamentos","Expansão","Outros"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Valor (R$)"><input style={inputStyle} type="number" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
              <Field label="Objetivo"><input style={inputStyle} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} /></Field>
              <Button onClick={() => {
                if (!f.descricao || !f.valor) return;
                addInvestimento({ ...f, valor: parseFloat(f.valor), competencia: competenciaAtual, socioPagador: socios[0].id });
                setF({ descricao: "", categoria: "Marketing", valor: "", objetivo: "" });
              }}>Adicionar investimento</Button>
            </div>
          </Card>
          <Card style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>Investimento por categoria</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={porCategoria}>
                <CartesianGrid stroke={LINE} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => fmtBRL(v)} />
                <Bar dataKey="valor" fill={ORANGE} radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
            {investimentos.length === 0 && <div style={{ fontSize: 12, color: MUTED, textAlign: "center", marginTop: 8 }}>Nenhum investimento cadastrado ainda.</div>}
          </Card>
        </div>
        <Card style={{ overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: "#F6F8FC" }}>{["Descrição","Categoria","Objetivo","Competência","Valor",""].map(h=><th key={h} style={{ padding: "10px 14px", fontSize: 11, textAlign: "left", color: MUTED, textTransform: "uppercase" }}>{h}</th>)}</tr></thead>
              <tbody>
                {investimentos.map((i) => (
                  <tr key={i.id} style={{ borderTop: `1px solid ${LINE}` }}>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{i.descricao}</td>
                    <td style={{ padding: "9px 14px", color: CAT_COLORS[i.categoria] || MUTED, fontWeight: 700 }}>{i.categoria}</td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{i.objetivo || "—"}</td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{i.competencia}</td>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{fmtBRL(i.valor)}</td>
                    <td style={{ padding: "9px 14px" }}>
                      <button onClick={() => setHistorico({ entidade: "Investimento", id: i.id, titulo: i.descricao })} title="Ver histórico" style={{ border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><History size={13} color={MUTED} /></button>
                    </td>
                  </tr>
                ))}
                {investimentos.length === 0 && <tr><td colSpan={6} style={{ padding: 18, textAlign: "center", color: MUTED, fontSize: 12.5 }}>Nenhum investimento cadastrado ainda.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  }

  function ViewAportes() {
    const [f, setF] = useState({ socioId: socios[0].id, valor: "", descricao: "", categoria: "Aporte" });
    const [editing, setEditing] = useState(null);
    const [showEdit, setShowEdit] = useState(false);
    const porSocio = socios.map((s) => ({ nome: s.nome, valor: aportesAtivos.filter((a) => a.socioId === s.id).reduce((sum, a) => sum + a.valor, 0), cor: s.cor }));
    const total = totalAportesGeral;

    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Aportes dos Sócios" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 14 }}>
          <KpiCard label="Total aportado" value={fmtBRL(total)} icon={PiggyBank} accent={BLUE} />
          <KpiCard label="Aportes no mês" value={fmtBRL(aportesMes)} icon={TrendingUp} accent={ORANGE} />
          <KpiCard label="Média mensal" value={fmtBRL(mediaMensalAporte)} icon={Wallet} accent={GREEN} />
          <KpiCard label="Maior aportador" value={maiorAportador?.nome || "—"} icon={Users} accent={AMBER} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.3fr", gap: 14, marginBottom: 14 }}>
          <Card style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>Registrar aporte</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Field label="Sócio">
                <select style={inputStyle} value={f.socioId} onChange={(e) => setF({ ...f, socioId: e.target.value })}>
                  {socios.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                </select>
              </Field>
              <Field label="Valor (R$)"><input style={inputStyle} type="number" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
              <Field label="Descrição"><input style={inputStyle} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Field>
              <Button onClick={() => {
                if (!f.valor || !f.socioId) return;
                saveAporte({ ...f, valor: parseFloat(f.valor), data: `${competenciaAtual}-15` });
                setF({ socioId: socios[0].id, valor: "", descricao: "", categoria: "Aporte" });
              }}>Adicionar aporte</Button>
            </div>
          </Card>
          <Card style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>Participação financeira</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 14 }}>Total aportado (ativos): {fmtBRL(total)}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {porSocio.map((s) => (
                <div key={s.nome}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                    <span>{s.nome}</span>
                    <span>{fmtBRL(s.valor)} · {total ? ((s.valor/total)*100).toFixed(1) : 0}%</span>
                  </div>
                  <div style={{ height: 8, background: "#EEF1F6", borderRadius: 999 }}>
                    <div style={{ height: 8, width: `${total ? (s.valor/total)*100 : 0}%`, background: s.cor, borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card style={{ padding: 20, marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 4 }}>Evolução de Aportes</div>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 12 }}>Quanto cada sócio aportou, mês a mês, em {year}</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={evolucaoAportes}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ borderRadius: 10, border: `1px solid ${LINE}`, fontSize: 12.5 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {socios.map((s) => <Bar key={s.id} dataKey={s.nome} fill={s.cor} radius={[4,4,0,0]} />)}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card style={{ overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: "#F6F8FC" }}>{["Data","Sócio","Descrição","Valor","Status",""].map(h=><th key={h} style={{ padding: "10px 14px", fontSize: 11, textAlign: "left", color: MUTED, textTransform: "uppercase" }}>{h}</th>)}</tr></thead>
              <tbody>
                {aportes.map((a) => (
                  <tr key={a.id} style={{ borderTop: `1px solid ${LINE}`, opacity: a.status === "Cancelado" ? 0.55 : 1 }}>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{a.data ? new Date(a.data).toLocaleDateString("pt-BR") : "—"}</td>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{socioName(a.socioId)}</td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{a.descricao || "—"}</td>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{fmtBRL(a.valor)}</td>
                    <td style={{ padding: "9px 14px" }}><StatusPill status={a.status === "Cancelado" ? "Vencido" : "Pago"} />{a.status === "Cancelado" && <span style={{ marginLeft: 6, fontSize: 11, color: RED, fontWeight: 700 }}>Cancelado</span>}</td>
                    <td style={{ padding: "9px 14px" }}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => { setEditing(a); setShowEdit(true); }} title="Editar" style={{ border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={13} color={MUTED} /></button>
                        <button onClick={() => setHistorico({ entidade: "Aporte", id: a.id, titulo: `Aporte de ${socioName(a.socioId)}` })} title="Ver histórico" style={{ border: "none", background: "#EAF1FF", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><History size={13} color={BLUE} /></button>
                        <button onClick={() => cancelAporte(a.id)} title={a.status === "Cancelado" ? "Reativar" : "Cancelar"} style={{ border: "none", background: a.status === "Cancelado" ? "#E8F6EE" : "#FDECEC", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {a.status === "Cancelado" ? <RotateCcw size={13} color={GREEN} /> : <Ban size={13} color={RED} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {aportes.length === 0 && <tr><td colSpan={6} style={{ padding: 18, textAlign: "center", color: MUTED, fontSize: 12.5 }}>Nenhum aporte cadastrado ainda.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>

        {showEdit && editing && (
          <EditAporteModal
            aporte={editing}
            socios={socios}
            onClose={() => { setShowEdit(false); setEditing(null); }}
            onSave={saveAporte}
          />
        )}
      </>
    );
  }


  function ViewReceitas() {
    const [showModalR, setShowModalR] = useState(false);
    const [editingR, setEditingR] = useState(null);
    const [statusFiltro, setStatusFiltro] = useState("Todos");
    const [catFiltro, setCatFiltro] = useState("Todas");

    const filtradas = receitas.filter((r) =>
      (statusFiltro === "Todos" || r.status === statusFiltro) &&
      (catFiltro === "Todas" || r.categoria === catFiltro) &&
      r.competencia === competenciaAtual
    );

    const RECEITA_STATUS_COLOR = { Recebida: GREEN, Pendente: AMBER, Cancelada: RED };

    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Receitas" action={<div style={{ display: "flex", gap: 10 }}><MonthSelector /><Button onClick={() => { setEditingR(null); setShowModalR(true); }}><Plus size={15} /> Nova Receita</Button></div>} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 14 }}>
          <KpiCard label="Receita do mês" value={fmtBRL(receitasMes)} delta={deltaReceitas} deltaGood icon={DollarSign} accent={GREEN} />
          <KpiCard label="Receita acumulada" value={fmtBRL(totalReceitasGeral)} icon={TrendingUp} accent={BLUE} />
          <KpiCard label="Média mensal" value={fmtBRL(mediaMensalReceita)} icon={Wallet} accent={ORANGE} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 14 }}>
          <KpiCard label="Recebido no mês" value={fmtBRL(receitasStatusMes.Recebido)} icon={CheckCircle2} accent={GREEN} />
          <KpiCard label="Pendente no mês" value={fmtBRL(receitasStatusMes.Pendente)} icon={Clock} accent={AMBER} />
          <KpiCard label="Crescimento vs. mês anterior" value={receitasMesAnterior ? `${deltaReceitas >= 0 ? "+" : ""}${deltaReceitas.toFixed(1)}%` : "—"} icon={ArrowUpRight} accent={BLUE} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14, marginBottom: 14 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 4 }}>Evolução da receita</div>
            <div style={{ fontSize: 12, color: MUTED, marginBottom: 12 }}>Mensal e acumulada em {year}</div>
            <ResponsiveContainer width="100%" height={230}>
              <LineChart data={evolucaoReceitas}>
                <CartesianGrid stroke={LINE} vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v/1000}k`} />
                <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ borderRadius: 10, border: `1px solid ${LINE}`, fontSize: 12.5 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Receita" stroke={GREEN} strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Acumulado" stroke={BLUE} strokeWidth={2.5} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 12 }}>Receita por categoria</div>
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie data={receitasPorCategoria} dataKey="value" nameKey="name" innerRadius={50} outerRadius={76} paddingAngle={3}>
                  {receitasPorCategoria.map((d, i) => <Cell key={i} fill={[BLUE, ORANGE, GREEN, "#7C4DFF", AMBER, MUTED][i % 6]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmtBRL(v)} />
              </PieChart>
            </ResponsiveContainer>
            {receitasPorCategoria.length === 0 && <div style={{ fontSize: 12, color: MUTED, textAlign: "center" }}>Nenhuma receita neste mês.</div>}
          </Card>
        </div>

        <Card style={{ padding: 20, marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 12 }}>Recebido x Pendente x Cancelado — {MONTHS_FULL[monthIdx]}</div>
          <div style={{ display: "flex", gap: 20 }}>
            {Object.entries(receitasStatusMes).map(([k, v]) => (
              <div key={k} style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: MUTED, fontWeight: 700, marginBottom: 6 }}>{k}</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: RECEITA_STATUS_COLOR[k === "Recebido" ? "Recebida" : k === "Pendente" ? "Pendente" : "Cancelada"] }}>{fmtBRL(v)}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card style={{ padding: 16, marginBottom: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <select style={inputStyle} value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value)}>
            {["Todos","Recebida","Pendente","Cancelada"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <select style={inputStyle} value={catFiltro} onChange={(e) => setCatFiltro(e.target.value)}>
            <option>Todas</option>{RECEITA_CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Card>

        <Card style={{ overflow: "hidden", marginBottom: 14 }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: "#F6F8FC" }}>{["Descrição","Cliente","Categoria","Valor","Status","Sócio",""].map(h=><th key={h} style={{ padding: "10px 14px", fontSize: 11, textAlign: "left", color: MUTED, textTransform: "uppercase" }}>{h}</th>)}</tr></thead>
              <tbody>
                {filtradas.map((r) => (
                  <tr key={r.id} style={{ borderTop: `1px solid ${LINE}`, opacity: r.status === "Cancelada" ? 0.55 : 1 }}>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{r.descricao}<div style={{ fontSize: 11, color: MUTED, fontWeight: 500 }}>{r.cliente}</div></td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{r.cliente || "—"}</td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{r.categoria}</td>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{fmtBRL(r.valor)}</td>
                    <td style={{ padding: "9px 14px" }}><span style={{ fontSize: 11.5, fontWeight: 700, color: RECEITA_STATUS_COLOR[r.status], background: `${RECEITA_STATUS_COLOR[r.status]}18`, padding: "3px 9px", borderRadius: 999 }}>{r.status}</span></td>
                    <td style={{ padding: "9px 14px", color: MUTED }}>{socioName(r.socioResponsavel)}</td>
                    <td style={{ padding: "9px 14px" }}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => { setEditingR(r); setShowModalR(true); }} title="Editar" style={{ border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={13} color={MUTED} /></button>
                        <button onClick={() => setHistorico({ entidade: "Receita", id: r.id, titulo: r.descricao })} title="Ver histórico" style={{ border: "none", background: "#EAF1FF", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><History size={13} color={BLUE} /></button>
                        <button onClick={() => cancelReceita(r.id)} title={r.status === "Cancelada" ? "Reativar" : "Cancelar"} style={{ border: "none", background: r.status === "Cancelada" ? "#E8F6EE" : "#FDECEC", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {r.status === "Cancelada" ? <RotateCcw size={13} color={GREEN} /> : <Ban size={13} color={RED} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtradas.length === 0 && <tr><td colSpan={7} style={{ padding: 18, textAlign: "center", color: MUTED, fontSize: 12.5 }}>Nenhuma receita neste período.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>

        <Card style={{ overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", fontWeight: 800, fontSize: 14 }}>Visão mensal — {year}</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: "#F6F8FC" }}>{["Mês","Receitas","Recebidas","Pendentes","Canceladas"].map(h=><th key={h} style={{ padding: "10px 14px", fontSize: 11, textAlign: "left", color: MUTED, textTransform: "uppercase" }}>{h}</th>)}</tr></thead>
              <tbody>
                {receitasTabelaMensal.map((m) => (
                  <tr key={m.mes} style={{ borderTop: `1px solid ${LINE}` }}>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{m.mes}</td>
                    <td style={{ padding: "9px 14px", fontWeight: 700 }}>{fmtBRL(m.total)}</td>
                    <td style={{ padding: "9px 14px", color: GREEN, fontWeight: 700 }}>{fmtBRL(m.recebidas)}</td>
                    <td style={{ padding: "9px 14px", color: AMBER, fontWeight: 700 }}>{fmtBRL(m.pendentes)}</td>
                    <td style={{ padding: "9px 14px", color: RED, fontWeight: 700 }}>{fmtBRL(m.canceladas)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {showModalR && (
          <NovaReceitaModal
            onClose={() => { setShowModalR(false); setEditingR(null); }}
            onSave={saveReceita}
            socios={socios}
            editing={editingR}
          />
        )}
      </>
    );
  }

  function ViewCaixa() {
    return (
      <>
        <SectionHeader eyebrow="Movimentações" title="Fluxo de Caixa" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 14 }}>
          <KpiCard label="Saldo atual" value={fmtBRL(saldoCaixa)} icon={Wallet} accent={saldoCaixa >= 0 ? GREEN : RED} />
          <KpiCard label="Burn rate mensal" value={fmtBRL(burnRate)} icon={TrendingUp} accent={RED} />
          <KpiCard label="Runway estimado" value={runway > 0 ? `${runway.toFixed(1)} meses` : "—"} icon={Clock} accent={AMBER} />
        </div>
        <Card style={{ padding: 20, marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 12 }}>Entradas x Saídas x Saldo acumulado</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={fluxoCaixa}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => fmtBRL(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Entradas" fill={GREEN} radius={[5,5,0,0]} />
              <Bar dataKey="Saidas" fill={RED} radius={[5,5,0,0]} />
              <Line type="monotone" dataKey="Saldo" stroke={BLUE} strokeWidth={2.5} dot={false} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card style={{ overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ background: "#F6F8FC" }}>{["Mês","Entradas","Saídas","Saldo do mês","Saldo acumulado"].map(h=><th key={h} style={{ padding: "10px 14px", fontSize: 11, textAlign: "left", color: MUTED, textTransform: "uppercase" }}>{h}</th>)}</tr></thead>
            <tbody>
              {fluxoCaixa.map((f) => (
                <tr key={f.mes} style={{ borderTop: `1px solid ${LINE}` }}>
                  <td style={{ padding: "9px 14px", fontWeight: 700 }}>{f.mes}</td>
                  <td style={{ padding: "9px 14px", color: GREEN, fontWeight: 700 }}>{fmtBRL(f.Entradas)}</td>
                  <td style={{ padding: "9px 14px", color: RED, fontWeight: 700 }}>{fmtBRL(f.Saidas)}</td>
                  <td style={{ padding: "9px 14px", fontWeight: 700 }}>{fmtBRL(f.Entradas - f.Saidas)}</td>
                  <td style={{ padding: "9px 14px", fontWeight: 700, color: f.Saldo >= 0 ? GREEN : RED }}>{fmtBRL(f.Saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </>
    );
  }

  function ViewSocios() {
    return (
      <>
        <SectionHeader eyebrow="Sócios" title="Resumo por Sócio" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
          {acertos.map((s) => {
            const pago = forCompetencia(competenciaAtual).filter((l) => l.tipo === "Despesa" && l.socioPagador === s.id).reduce((sum, l) => sum + l.valor, 0);
            const participacao = despesasMes / numSocios;
            return (
              <Card key={s.id} style={{ padding: 20, position: "relative" }}>
                <button onClick={() => { setEditingSocio(s); setShowSocioModal(true); }} title="Editar sócio" style={{ position: "absolute", top: 16, right: 16, border: "none", background: "#F1F4F9", borderRadius: 7, width: 28, height: 28, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Pencil size={13} color={MUTED} />
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 12, background: s.cor, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontFamily: "'Sora', Inter, sans-serif" }}>{(s.nome || "?").trim().charAt(0).toUpperCase()}</div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14.5, color: INK }}>{s.nome}</div>
                    <div style={{ fontSize: 11.5, color: MUTED }}>{s.email}</div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    ["Participação no mês", fmtBRL(participacao)],
                    ["Pago pelo sócio", fmtBRL(pago)],
                    ["Saldo", s.saldo >= 0 ? `+${fmtBRL(s.saldo)}` : `-${fmtBRL(Math.abs(s.saldo))}`],
                  ].map(([l, v]) => (
                    <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                      <span style={{ color: MUTED, fontWeight: 600 }}>{l}</span>
                      <span style={{ fontWeight: 700, color: INK }}>{v}</span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
        <Card style={{ padding: 20, marginTop: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 12 }}>Comparativo de custo por sócio</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={acertos.map((s) => ({ nome: s.nome, Deveria: despesasMes / numSocios, Pago: forCompetencia(competenciaAtual).filter((l) => l.tipo === "Despesa" && l.socioPagador === s.id).reduce((sum, l) => sum + l.valor, 0) }))}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="nome" tick={{ fontSize: 11.5, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => fmtBRL(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Deveria" fill={BLUE} radius={[5,5,0,0]} />
              <Bar dataKey="Pago" fill={ORANGE} radius={[5,5,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </>
    );
  }

  function ViewAcertos() {
    const credores = acertos.filter((s) => s.saldo > 0.005);
    const devedores = acertos.filter((s) => s.saldo < -0.005);
    return (
      <>
        <SectionHeader eyebrow="Sócios" title="Acerto entre Sócios" action={<MonthSelector />} />
        <Card style={{ padding: 20, marginBottom: 14 }}>
          <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 14 }}>Com base em quem efetivamente pagou cada lançamento em {MONTHS_FULL[monthIdx]}, comparado à divisão igualitária entre os {numSocios} sócios.</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {acertos.map((s) => (
              <div key={s.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", borderRadius: 12, background: s.saldo >= 0 ? "#E8F6EE" : "#FDECEC" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 999, background: s.cor }} />
                  <span style={{ fontWeight: 800, color: INK }}>{s.nome}</span>
                </div>
                <span style={{ fontWeight: 800, color: s.saldo >= 0 ? GREEN : RED }}>
                  {s.saldo >= 0 ? `Tem ${fmtBRL(s.saldo)} a receber` : `Deve ${fmtBRL(Math.abs(s.saldo))}`}
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card style={{ padding: 20 }}>
          <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>Sugestão de transferências</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {devedores.length === 0 || credores.length === 0 ? (
              <div style={{ fontSize: 12.5, color: MUTED }}>Nenhum acerto pendente neste mês.</div>
            ) : devedores.map((d) => (
              <div key={d.id} style={{ fontSize: 13, color: INK, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 700 }}>{d.nome}</span> deve transferir <span style={{ fontWeight: 700, color: ORANGE }}>{fmtBRL(Math.abs(d.saldo))}</span> para <span style={{ fontWeight: 700 }}>{credores[0]?.nome}</span>
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  }

  function ViewAnalises() {
    const insights = [
      despesasMesAnterior ? `As despesas ${deltaDespesas >= 0 ? "aumentaram" : "reduziram"} ${Math.abs(deltaDespesas).toFixed(1)}% em relação ao mês anterior.` : "Ainda não há dados do mês anterior para comparação.",
      `Google Ads representa ${googleAdsShare.toFixed(2)}% das despesas totais do mês.`,
      `O custo médio mensal recorrente atual da empresa é de ${fmtBRL(despesasMes)}.`,
      `Cada sócio representa atualmente um custo médio de ${fmtBRL(custoPorSocio)} por mês.`,
      `Marketing representa ${marketingShare.toFixed(1)}% dos custos totais do mês.`,
      runway > 0 ? `Com o saldo de caixa atual, a estimativa de runway é de ${runway.toFixed(1)} meses.` : `O saldo de caixa atual não sustenta o burn rate mensal — priorize aportes ou receita.`,
    ];
    return (
      <>
        <SectionHeader eyebrow="Inteligência financeira" title="Análise Financeira" action={<MonthSelector />} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 14, marginBottom: 14 }}>
          {insights.map((t, i) => (
            <Card key={i} style={{ padding: 16, display: "flex", gap: 10, alignItems: "flex-start" }}>
              <div style={{ width: 26, height: 26, borderRadius: 8, background: "#EAF1FF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <LineChartIcon size={13} color={BLUE} />
              </div>
              <span style={{ fontSize: 13, color: INK, lineHeight: 1.5, fontWeight: 500 }}>{t}</span>
            </Card>
          ))}
        </div>
        <Card style={{ padding: 20 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 12 }}>Custos por fornecedor — {MONTHS_FULL[monthIdx]}</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={porFornecedor} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid stroke={LINE} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: INK, fontWeight: 700 }} axisLine={false} tickLine={false} width={110} />
              <Tooltip formatter={(v) => fmtBRL(v)} />
              <Bar dataKey="valor" fill={BLUE} radius={[0,6,6,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </>
    );
  }

  function ViewRelatorios() {
    const exportCSV = () => {
      const header = "Data,Descricao,Categoria,Tipo,Fornecedor,Valor,Socio,Status\n";
      const rows = lancamentos.map((l) => [l.data, l.descricao, l.categoria, l.tipo, l.fornecedor, l.valor.toFixed(2), socioName(l.socioPagador), l.status].join(",")).join("\n");
      const blob = new Blob([header + rows], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "mudevapt_lancamentos.csv"; a.click();
    };
    return (
      <>
        <SectionHeader eyebrow="Gestão" title="Relatórios" action={<Button onClick={exportCSV}><Download size={14}/> Exportar CSV</Button>} />
        <Card style={{ padding: 20 }}>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 16 }}>Relatório financeiro — {MONTHS_FULL[monthIdx]} {year}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14, fontSize: 13 }}>
            {[
              ["1. Resumo executivo", `Resultado do mês: ${fmtBRL(resultadoMes)}`],
              ["2. Receitas", fmtBRL(receitasMes)],
              ["3. Despesas", fmtBRL(despesasMes)],
              ["4. Investimentos", fmtBRL(investimentosMes)],
              ["5. Aportes", fmtBRL(aportesMes)],
              ["6. Custo por sócio", fmtBRL(custoPorSocio)],
              ["7. Fornecedor com maior custo", porFornecedor[0]?.name || "—"],
              ["8. Comparação com mês anterior", `${deltaDespesas >= 0 ? "+" : ""}${deltaDespesas.toFixed(1)}%`],
            ].map(([t, v]) => (
              <div key={t} style={{ padding: 14, borderRadius: 12, background: "#F6F8FC" }}>
                <div style={{ fontSize: 11.5, color: MUTED, fontWeight: 700, marginBottom: 4 }}>{t}</div>
                <div style={{ fontWeight: 800, color: INK }}>{v}</div>
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  }

  function ViewAuditoria() {
    const [filtro, setFiltro] = useState("Todas");
    const acoes = ["Todas", "Criação", "Edição", "Alteração de status", "Exclusão"];
    const rows = auditoria.filter((a) => filtro === "Todas" || a.acao === filtro);
    const acaoColor = { "Criação": GREEN, "Edição": BLUE, "Alteração de status": AMBER, "Exclusão": RED };
    return (
      <>
        <SectionHeader eyebrow="Gestão" title="Auditoria" action={
          <select style={inputStyle} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            {acoes.map((a) => <option key={a}>{a}</option>)}
          </select>
        } />
        <Card style={{ padding: 16, marginBottom: 14 }}>
          <div style={{ fontSize: 12.5, color: MUTED, lineHeight: 1.5 }}>
            Todo lançamento criado, editado, marcado como pago/pendente ou excluído fica registrado aqui — com data, campo alterado, valor anterior e valor novo. Nada é sobrescrito silenciosamente no sistema.
          </div>
        </Card>
        <Card style={{ overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F6F8FC", textAlign: "left" }}>
                  {["Data/Hora","Ação","Lançamento","Campo","Valor anterior","Valor novo"].map((h) => (
                    <th key={h} style={{ padding: "10px 14px", fontSize: 11, fontWeight: 700, color: MUTED, textTransform: "uppercase", letterSpacing: 0.3 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} style={{ borderTop: `1px solid ${LINE}` }}>
                    <td style={{ padding: "10px 14px", color: MUTED, whiteSpace: "nowrap" }}>{new Date(a.timestamp).toLocaleString("pt-BR")}</td>
                    <td style={{ padding: "10px 14px" }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: acaoColor[a.acao] || MUTED, background: `${acaoColor[a.acao] || MUTED}18`, padding: "3px 9px", borderRadius: 999 }}>{a.acao}</span>
                    </td>
                    <td style={{ padding: "10px 14px", fontWeight: 700, color: INK }}>{a.descricao}</td>
                    <td style={{ padding: "10px 14px", color: MUTED }}>{a.campo}</td>
                    <td style={{ padding: "10px 14px", color: MUTED, textDecoration: a.valorAnterior !== "—" && a.acao !== "Criação" ? "line-through" : "none" }}>{a.valorAnterior}</td>
                    <td style={{ padding: "10px 14px", fontWeight: 700, color: INK }}>{a.valorNovo}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={6} style={{ padding: 20, textAlign: "center", color: MUTED, fontSize: 12.5 }}>Nenhum registro de auditoria ainda.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  }

  function ViewConfig() {
    return (
      <>
        <SectionHeader eyebrow="Gestão" title="Configurações" />
        <Card style={{ padding: "14px 18px", marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 9, height: 9, borderRadius: 999, background: !SUPABASE_CONFIGURED ? AMBER : storageOk ? GREEN : RED }} />
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: INK }}>
                {!SUPABASE_CONFIGURED ? "Supabase não configurado" : storageOk ? "Conectado ao Supabase — dados salvos automaticamente" : "Falha ao salvar no Supabase"}
              </div>
              <div style={{ fontSize: 11.5, color: MUTED }}>
                {!SUPABASE_CONFIGURED
                  ? "Preencha SUPABASE_URL e SUPABASE_ANON_KEY no topo do arquivo para ativar a persistência real. Por enquanto os dados só existem nesta sessão."
                  : storageOk
                  ? "Toda alteração é gravada no banco Postgres do projeto e fica visível para todos os sócios que abrirem este painel."
                  : "Verifique se as tabelas foram criadas e se a anon key está correta — as alterações estão apenas nesta sessão."}
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => { if (window.confirm("Isso vai apagar todos os lançamentos, investimentos, aportes, receitas e auditoria salvos no banco, restaurando os dados iniciais da MudeVapt. Continuar?")) resetToSeed(); }}>
            Restaurar dados iniciais
          </Button>
        </Card>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 14 }}>Empresa</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Field label="Nome"><input style={inputStyle} defaultValue="MudeVapt" /></Field>
              <Field label="CNPJ"><input style={inputStyle} placeholder="00.000.000/0001-00" /></Field>
              <Field label="Data de início"><input style={inputStyle} type="date" defaultValue={`${YEAR}-01-01`} /></Field>
            </div>
          </Card>
          <Card style={{ padding: 20 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 14 }}>Regras financeiras</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Field label="Quantidade de sócios"><input style={inputStyle} type="number" defaultValue={numSocios} /></Field>
              <Field label="Divisão padrão"><select style={inputStyle} defaultValue="igual"><option value="igual">Igual entre sócios</option></select></Field>
              <Field label="Moeda"><select style={inputStyle} defaultValue="BRL"><option value="BRL">Real (R$)</option></select></Field>
              <Field label="Fechamento mensal"><input style={inputStyle} type="number" min="1" max="31" defaultValue="1" /></Field>
            </div>
          </Card>
          <Card style={{ padding: 20, gridColumn: "1 / -1" }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 14 }}>Sócios cadastrados</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
              {socios.map((s) => (
                <div key={s.id} style={{ border: `1px solid ${LINE}`, borderRadius: 12, padding: 14, position: "relative" }}>
                  <button onClick={() => { setEditingSocio(s); setShowSocioModal(true); }} title="Editar sócio" style={{ position: "absolute", top: 10, right: 10, border: "none", background: "#F1F4F9", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Pencil size={12} color={MUTED} />
                  </button>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: s.cor }} />
                    <span style={{ fontWeight: 700 }}>{s.nome}</span>
                  </div>
                  <div style={{ fontSize: 12, color: MUTED }}>{s.email}</div>
                  <div style={{ fontSize: 12, color: MUTED }}>Participação: {s.participacao}%</div>
                  <div style={{ fontSize: 12, color: MUTED }}>Status: {s.status}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card style={{ padding: 20, gridColumn: "1 / -1" }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 14 }}>Categorias</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {CATEGORIAS.map((c) => (
                <span key={c} style={{ fontSize: 12, fontWeight: 700, padding: "6px 12px", borderRadius: 999, background: `${CAT_COLORS[c]}18`, color: CAT_COLORS[c] }}>{c}</span>
              ))}
            </div>
          </Card>
        </div>
      </>
    );
  }

  const views = {
    dashboard: ViewDashboard, lancamentos: ViewLancamentos, receitas: ViewReceitas, contas: ViewContas,
    investimentos: ViewInvestimentos, aportes: ViewAportes, caixa: ViewCaixa,
    socios: ViewSocios, acertos: ViewAcertos, analises: ViewAnalises,
    relatorios: ViewRelatorios, auditoria: ViewAuditoria, config: ViewConfig,
  };
  const CurrentView = views[view] || ViewDashboard;

  if (!dataLoaded) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: BG, fontFamily: "Inter, -apple-system, sans-serif" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 34, height: 34, border: `3px solid ${LINE}`, borderTopColor: BLUE, borderRadius: "50%", margin: "0 auto 14px", animation: "spin 0.8s linear infinite" }} />
          <div style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>Carregando dados financeiros da MudeVapt…</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: BG, fontFamily: "Inter, -apple-system, sans-serif", color: INK }}>
      <style>{`
        * { box-sizing: border-box; }
        select { appearance: none; }
        table { font-variant-numeric: tabular-nums; }
      `}</style>
      <Sidebar view={view} setView={setView} contasVencendo={vencendoBadge} />
      <div style={{ flex: 1, padding: "28px 32px", maxWidth: 1240, margin: "0 auto", width: "100%" }}>
        <CurrentView />
      </div>
      {showModal && (
        <NovoLancamentoModal
          onClose={() => { setShowModal(false); setEditingLancamento(null); }}
          onSave={saveLancamento}
          socios={socios}
          editing={editingLancamento}
        />
      )}
      {showSocioModal && editingSocio && (
        <EditSocioModal
          socio={editingSocio}
          onClose={() => { setShowSocioModal(false); setEditingSocio(null); }}
          onSave={updateSocio}
        />
      )}
      {historico && (
        <HistoricoModal
          entidade={historico.entidade}
          id={historico.id}
          titulo={historico.titulo}
          auditoria={auditoria}
          onClose={() => setHistorico(null)}
        />
      )}
    </div>
  );
}
