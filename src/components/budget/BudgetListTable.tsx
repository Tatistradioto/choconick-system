"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

type EventRow = {
  id: string;
  budget_number: string | null;
  clients: { name: string } | null;
  event_date: string | null;
  created_at: string | null;
  guests_count: number;
  sale_price: number | null;
  payment_entry?: number | null;
  payment_rest?: number | null;
  rest_paid_partial?: number | null;
  entry_paid?: boolean;
  rest_paid?: boolean;
  entry_paid_date?: string | null;
  entry_payment_method?: string | null;
  rest_paid_date?: string | null;
  payment_date?: string | null;
  status: string;
};

type PartialPaymentRow = {
  id: string;
  value: number | null;
  payment_date: string | null;
  payment_method: string | null;
  created_at: string | null;
};

function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<string, { label: string; className: string }> = {
    orcamento: { label: "🟡 Orçamento", className: "bg-yellow-400/20 text-yellow-700 border border-yellow-400/50" },
    contrato_enviado: { label: "🔵 Contrato enviado", className: "bg-blue-500/20 text-blue-700 border border-blue-500/50" },
    contrato_gerado: { label: "🔵 Contrato enviado", className: "bg-blue-500/20 text-blue-700 border border-blue-500/50" },
    aguardando_entrada: { label: "🟠 Aguardando entrada", className: "bg-orange-500/20 text-orange-700 border border-orange-500/50" },
    confirmado: { label: "🟢 Confirmado", className: "bg-green-500/20 text-green-700 border border-green-500/50" },
    realizado: { label: "⭐ Realizado", className: "bg-purple-500/20 text-purple-700 border border-purple-500/50" },
    cancelado: { label: "🔴 Cancelado", className: "bg-red-500/20 text-red-700 border border-red-500/50" },
  };
  const s = statusConfig[status] ?? { label: status, className: "bg-gray-400/20 text-gray-600 border border-gray-400/50" };
  return (
    <span className={`text-xs px-2 py-1 rounded-full font-medium ${s.className}`}>
      {s.label}
    </span>
  );
}

const NEXT_STATUS_LABEL: Record<string, string> = {
  contrato_gerado: "Contrato Gerado 📋",
  contrato_enviado: "Contrato Enviado 🔵",
  realizado: "Realizado ⭐",
};

function SortHeader({
  label,
  field,
  sortField,
  sortDir,
  onClick,
}: {
  label: string;
  field: string;
  sortField: string;
  sortDir: "asc" | "desc";
  onClick: () => void;
}) {
  const active = sortField === field;
  return (
    <th
      className="p-3 font-medium cursor-pointer select-none hover:text-foreground group"
      onClick={onClick}
    >
      <span className="flex items-center gap-1">
        {label}
        <span
          className={`text-xs transition-colors ${
            active ? "text-accent" : "text-foreground/30 group-hover:text-foreground/50"
          }`}
        >
          {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </span>
    </th>
  );
}

export function BudgetListTable({ events }: { events: EventRow[] }) {
  const router = useRouter();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [statusChange, setStatusChange] = useState<{ id: string; nextStatus: string } | null>(null);
  const [statusChanging, setStatusChanging] = useState(false);
  const [sortField, setSortField] = useState<
    "created_at" | "event_date" | "sale_price" | "guests_count" | "status"
  >("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  function toggleSort(field: "created_at" | "event_date" | "sale_price" | "guests_count" | "status") {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  const STATUS_ORDER: Record<string, number> = {
    confirmado: 0,
    contrato_enviado: 1,
    contrato_gerado: 1,
    aguardando_entrada: 2,
    orcamento: 3,
    realizado: 4,
    cancelado: 5,
  };

  const sortedEvents = [...events].sort((a, b) => {
    if (sortField === "status") {
      const aO = STATUS_ORDER[a.status] ?? 9;
      const bO = STATUS_ORDER[b.status] ?? 9;
      const cmp = aO - bO;
      return sortDir === "asc" ? cmp : -cmp;
    }
    const aVal = a[sortField as keyof typeof a];
    const bVal = b[sortField as keyof typeof b];
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    const cmp = String(aVal).localeCompare(String(bVal), "pt-BR", { numeric: true });
    return sortDir === "asc" ? cmp : -cmp;
  });


  const [confirmEntryEvent, setConfirmEntryEvent] = useState<EventRow | null>(null);
  const [entryValue, setEntryValue] = useState("");
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryPaymentMethod, setEntryPaymentMethod] = useState("PIX");
  const [confirmingEntry, setConfirmingEntry] = useState(false);

  const [financialEvent, setFinancialEvent] = useState<EventRow | null>(null);
  const [partialPayments, setPartialPayments] = useState<PartialPaymentRow[]>([]);
  const [loadingPartialPayments, setLoadingPartialPayments] = useState(false);
  const [editingEntry, setEditingEntry] = useState(false);
  const [editEntryValue, setEditEntryValue] = useState("");
  const [editEntryDate, setEditEntryDate] = useState("");
  const [editEntryMethod, setEditEntryMethod] = useState("PIX");
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [editPaymentValue, setEditPaymentValue] = useState("");
  const [editPaymentDate, setEditPaymentDate] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] = useState("PIX");
  const [gerenciandoRecebimentos, setGerenciandoRecebimentos] = useState(false);

  const [showRestForm, setShowRestForm] = useState(false);
  const [restValue, setRestValue] = useState("");
  const [restDate, setRestDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [savingRest, setSavingRest] = useState(false);

  function getFinancialSummaryText(e: EventRow): string {
    const fmt = (v: number) =>
      `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

    const totalRecebido =
      (financialEvent?.payment_entry ?? 0) +
      partialPayments.reduce((s, p) => s + (p.value ?? 0), 0);

    const restante =
      (financialEvent?.sale_price ?? 0) - totalRecebido;

    const calcDataLimite = () => {
      if (!e.event_date) return "—";
      const d = new Date(e.event_date + "T12:00:00");
      d.setDate(d.getDate() - 5);
      return d.toLocaleDateString("pt-BR");
    };

    const lines = [
      `💰 RESUMO FINANCEIRO - CHOCONICK FONDUE`,
      ``,
      `👤 Cliente: ${e.clients?.name || "—"}`,
      `📋 Orçamento: ${e.budget_number || "—"}`,
      e.event_date
        ? `📅 Data do evento: ${new Date(e.event_date + "T12:00:00").toLocaleDateString("pt-BR")}`
        : "",
      `💰 Valor total: ${fmt(e.sale_price ?? 0)}`,
      ``,
      `✅ RECEBIMENTOS: ${fmt(totalRecebido)}`,
    ];

    if (e.entry_paid) {
      const dataEntrada = e.entry_paid_date
        ? new Date(e.entry_paid_date + "T12:00:00").toLocaleDateString("pt-BR")
        : "—";
      const metodo = (e as any).entry_payment_method || "PIX";
      const pct = Math.round(((e.payment_entry ?? 0) / (e.sale_price ?? 1)) * 100);
      lines.push(`• ${dataEntrada} — Entrada (${pct}%) — ${metodo} — ${fmt(e.payment_entry ?? 0)}`);
    }

    for (const p of partialPayments) {
      const dataPagto = p.payment_date
        ? new Date(p.payment_date + "T12:00:00").toLocaleDateString("pt-BR")
        : "—";
      const metodo = (p as any).payment_method || "PIX";
      lines.push(`• ${dataPagto} — Pagto Parcial — ${metodo} — ${fmt(p.value ?? 0)}`);
    }
    lines.push(``);

    if (restante > 0) {
      lines.push(`⏳ RESTANTE A RECEBER: ${fmt(restante)}`);
      lines.push(`🗓️ Pagar até: ${calcDataLimite()} (5 dias antes do evento)`);
    } else {
      lines.push(`✅ Contrato quitado!`);
    }

    lines.push(``);
    lines.push(`🍫 ChocoNick Fondue`);

    return lines.join("\n");
  }

  async function loadPartialPayments(eventId: string) {
    setLoadingPartialPayments(true);
    try {
      const res = await fetch(`/api/events/${eventId}/payments`);
      if (!res.ok) throw new Error("Erro ao carregar pagamentos");
      const data = (await res.json()) as { payments?: PartialPaymentRow[] };
      setPartialPayments(data.payments ?? []);
    } catch {
      setPartialPayments([]);
    } finally {
      setLoadingPartialPayments(false);
    }
  }

  useEffect(() => {
    if (!financialEvent) {
      setPartialPayments([]);
      return;
    }
    loadPartialPayments(financialEvent.id);
  }, [financialEvent]);

  async function handleConfirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/events/${deleteId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao excluir");
      }
      setDeleteId(null);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Falha ao excluir");
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmStatusChange() {
    if (!statusChange) return;
    setStatusChanging(true);
    try {
      const res = await fetch(`/api/events/${statusChange.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: statusChange.nextStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao atualizar status");
      }
      setStatusChange(null);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Falha ao atualizar status");
    } finally {
      setStatusChanging(false);
    }
  }

  const eventToDelete = deleteId ? events.find((e) => e.id === deleteId) : null;
  const numeroToDelete = eventToDelete?.budget_number ?? deleteId;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-foreground/70">
              <th className="p-3 font-medium">Nº / Cliente</th>
              <SortHeader
                label="Data orçamento"
                field="created_at"
                sortField={sortField}
                sortDir={sortDir}
                onClick={() => toggleSort("created_at")}
              />
              <SortHeader
                label="Data evento"
                field="event_date"
                sortField={sortField}
                sortDir={sortDir}
                onClick={() => toggleSort("event_date")}
              />
              <SortHeader
                label="Convidados"
                field="guests_count"
                sortField={sortField}
                sortDir={sortDir}
                onClick={() => toggleSort("guests_count")}
              />
              <SortHeader
                label="Valor"
                field="sale_price"
                sortField={sortField}
                sortDir={sortDir}
                onClick={() => toggleSort("sale_price")}
              />
              <SortHeader
                label="Status"
                field="status"
                sortField={sortField}
                sortDir={sortDir}
                onClick={() => toggleSort("status")}
              />
              <th className="p-3 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {sortedEvents.map((evt) => (
              <tr key={evt.id} className="border-b border-border hover:bg-background/50">
                <td className="p-3">
                  <span className="font-mono text-foreground/70">{evt.budget_number || "—"}</span>
                  <br />
                  <span className={evt.clients?.name ? "text-foreground" : "text-foreground/50"}>
                    {evt.clients?.name || "Sem cliente"}
                  </span>
                </td>
                <td className="p-3 text-foreground/70 text-sm">
                  {evt.created_at ? (() => {
                    try {
                      return format(new Date(evt.created_at), "dd/MM/yyyy", { locale: ptBR });
                    } catch { return "—"; }
                  })() : "—"}
                </td>
                <td className="p-3 text-foreground/90">
                  {evt.event_date ? (() => {
                    try {
                      const d = new Date(evt.event_date + "T12:00:00");
                      return format(d, "dd/MM/yyyy", { locale: ptBR });
                    } catch { return "—"; }
                  })() : <span className="text-foreground/40 text-xs">Sem data</span>}
                </td>
                <td className="p-3 font-mono">{evt.guests_count}</td>
                <td className="p-3 font-mono">
                  R$ {(evt.sale_price || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={evt.status} />
                    {(evt.status === "contrato_enviado" || evt.status === "contrato_gerado") && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmEntryEvent(evt);
                          setEntryValue(
                            String(evt.payment_entry ?? Math.round((evt.sale_price ?? 0) * 0.3))
                          );
                          setEntryDate(new Date().toISOString().slice(0, 10));
                        }}
                        className="text-xs px-2 py-1 rounded border border-green-500/50 text-green-600 hover:bg-green-500/10"
                      >
                        ✅ Confirmar entrada
                      </button>
                    )}
                    {(evt.status === "contrato_enviado" || evt.status === "confirmado" || evt.status === "contrato_gerado") &&
                      evt.event_date &&
                      new Date(evt.event_date + "T23:59:59") < new Date() && (
                        <button
                          type="button"
                          onClick={() => setStatusChange({ id: evt.id, nextStatus: "realizado" })}
                          className="text-xs px-2 py-1 rounded border border-purple-500/50 text-purple-600 hover:bg-purple-500/10"
                        >
                          ⭐ Marcar Realizado
                        </button>
                      )}
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {(evt.status === "confirmado") && (
                      <button
                        type="button"
                        onClick={() => setFinancialEvent(evt)}
                        className="p-1.5 rounded text-green-600 hover:bg-green-500/10"
                        title="Resumo financeiro"
                      >
                        💰
                      </button>
                    )}
                    <Link
                      href={`/budget/${evt.id}/edit`}
                      className="p-1.5 rounded text-accent hover:bg-accent/10"
                      title="Ver"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/budget/${evt.id}/edit`}
                      className="p-1.5 rounded text-foreground hover:bg-foreground/10"
                      title="Editar"
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteId(evt.id)}
                      className="p-1.5 rounded text-red-600 hover:bg-red-500/10"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => !deleting && setDeleteId(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl shadow-xl max-w-sm w-full p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-foreground mb-4">
              Tem certeza que deseja excluir o orçamento <strong>{numeroToDelete}</strong>? Esta ação não pode ser desfeita.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => !deleting && setDeleteId(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-background disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Excluindo…" : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {statusChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => !statusChanging && setStatusChange(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl shadow-xl max-w-sm w-full p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-foreground mb-4">
              Confirmar mudança de status para <strong>{NEXT_STATUS_LABEL[statusChange.nextStatus] ?? statusChange.nextStatus}</strong>?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => !statusChanging && setStatusChange(null)}
                disabled={statusChanging}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-background disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmStatusChange}
                disabled={statusChanging}
                className="px-4 py-2 rounded-lg bg-accent text-white hover:opacity-90 disabled:opacity-50"
              >
                {statusChanging ? "Salvando…" : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmEntryEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => !confirmingEntry && setConfirmEntryEvent(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl shadow-xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-lg font-semibold text-foreground">✅ Confirmar Entrada</h3>
              <p className="text-sm text-foreground/60 mt-1">Registrar pagamento da entrada e confirmar o evento.</p>
            </div>

            <div className="bg-background rounded-lg p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-foreground/60">Cliente</span>
                <span className="font-medium">{confirmEntryEvent.clients?.name || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground/60">Orçamento</span>
                <span className="font-mono">{confirmEntryEvent.budget_number}</span>
              </div>
              {confirmEntryEvent.event_date && (
                <div className="flex justify-between">
                  <span className="text-foreground/60">Data do evento</span>
                  <span>{new Date(confirmEntryEvent.event_date + "T12:00:00").toLocaleDateString("pt-BR")}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-foreground/60">Valor total</span>
                <span className="font-mono">
                  R$ {(confirmEntryEvent.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">Valor da entrada recebida (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={entryValue}
                  onChange={(e) => setEntryValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground font-mono text-lg"
                  placeholder="0,00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">Data do pagamento</label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">Forma de pagamento</label>
                <select
                  value={entryPaymentMethod}
                  onChange={(e) => setEntryPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                >
                  <option value="PIX">PIX</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Transferência">Transferência</option>
                  <option value="Cartão">Cartão</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => !confirmingEntry && setConfirmEntryEvent(null)}
                disabled={confirmingEntry}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-background disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={confirmingEntry || !entryValue}
                onClick={async () => {
                  setConfirmingEntry(true);
                  try {
                    const res = await fetch(`/api/events/${confirmEntryEvent.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        entry_paid: true,
                        payment_entry: parseFloat(entryValue),
                        entry_paid_date: entryDate,
                        entry_payment_method: entryPaymentMethod,
                      }),
                    });
                    if (!res.ok) throw new Error("Erro ao confirmar entrada");
                    toast.success("✅ Entrada confirmada! Evento confirmado na agenda.");
                    setConfirmEntryEvent(null);
                    router.refresh();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Erro ao confirmar");
                  } finally {
                    setConfirmingEntry(false);
                  }
                }}
                className="px-6 py-2 rounded-lg bg-green-600 text-white font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {confirmingEntry ? "Confirmando..." : "✅ Confirmar entrada"}
              </button>
            </div>
          </div>
        </div>
      )}

      {financialEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => {
            setFinancialEvent(null);
            setShowRestForm(false);
            setRestValue("");
          }}
        >
          <div
            className="bg-surface border border-border rounded-xl shadow-xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">💰 Resumo Financeiro</h3>
              <button
                onClick={() => {
                  setFinancialEvent(null);
                  setShowRestForm(false);
                  setRestValue("");
                }}
                className="text-foreground/40 hover:text-foreground text-xl"
              >
                ×
              </button>
            </div>

            {/* Info do cliente */}
            <div className="bg-background rounded-lg p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-foreground/60">Cliente</span>
                <span className="font-semibold">{financialEvent.clients?.name || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground/60">Orçamento</span>
                <span className="font-mono">{financialEvent.budget_number}</span>
              </div>
              {financialEvent.event_date && (
                <div className="flex justify-between">
                  <span className="text-foreground/60">Data do evento</span>
                  <span>
                    {new Date(financialEvent.event_date + "T12:00:00").toLocaleDateString("pt-BR")}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-1 mt-1">
                <span className="text-foreground/60 font-medium">Valor total</span>
                <span className="font-mono font-bold text-foreground">
                  R$ {(financialEvent.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Histórico de recebimentos */}
            <div className="rounded-lg border border-green-200 overflow-hidden">
              <div className="bg-green-50 px-3 py-2 flex justify-between items-center">
                <span className="text-sm font-bold text-green-800">✅ Recebimentos</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setGerenciandoRecebimentos(true)}
                    className="p-1 rounded text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                    title="Gerenciar recebimentos"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-mono font-bold text-green-700">
                    R${" "}
                    {(
                      (financialEvent.payment_entry ?? 0) +
                      partialPayments.reduce((s, p) => s + (p.value ?? 0), 0)
                    ).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-green-100">
                {!gerenciandoRecebimentos && (
                  <>
                    {/* Entrada */}
                    {financialEvent.entry_paid && (
                      <div className="px-3 py-2 text-sm bg-white">
                        <div className="flex justify-between items-center w-full">
                          <span className="text-xs text-foreground/60">
                            {financialEvent.entry_paid_date
                              ? new Date(financialEvent.entry_paid_date + "T12:00:00").toLocaleDateString("pt-BR")
                              : "—"}
                            {" — Entrada "}
                            ({Math.round(((financialEvent.payment_entry ?? 0) / (financialEvent.sale_price ?? 1)) * 100)}%)
                            {financialEvent.entry_payment_method ? ` — ${financialEvent.entry_payment_method}` : ""}
                          </span>
                          <span className="font-mono font-semibold text-green-700 ml-2">
                            R$ {(financialEvent.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    )}
                    {/* Pagtos parciais */}
                    {(financialEvent.rest_paid_partial ?? 0) > 0 && (
                      loadingPartialPayments ? (
                        <div className="px-3 py-2 text-sm text-foreground/60 bg-white">Carregando pagamentos...</div>
                      ) : partialPayments.length > 0 ? (
                        partialPayments.map((payment) => (
                          <div key={payment.id} className="px-3 py-2 text-sm bg-white">
                            <div className="flex justify-between items-center w-full">
                              <span className="text-xs text-foreground/60">
                                {payment.payment_date
                                  ? `${format(new Date(`${payment.payment_date}T12:00:00`), "dd/MM/yyyy", { locale: ptBR })} — Pagto Parcial${payment.payment_method ? ` — ${payment.payment_method}` : ""}`
                                  : `— Pagto Parcial${payment.payment_method ? ` — ${payment.payment_method}` : ""}`}
                              </span>
                              <span className="font-mono font-semibold text-green-700 ml-2">
                                R$ {(payment.value ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-foreground/60 bg-white">Sem pagamentos parciais registrados.</div>
                      )
                    )}
                  </>
                )}
                {gerenciandoRecebimentos && (
                  <div className="bg-white">
                    {financialEvent.entry_paid && (
                      <div className="px-3 py-2 border-b border-green-100">
                        <div className="flex justify-between items-center w-full text-xs">
                          <span className="text-foreground/70">
                            {financialEvent.entry_paid_date
                              ? new Date(financialEvent.entry_paid_date + "T12:00:00").toLocaleDateString("pt-BR")
                              : "—"}{" "}
                            — Entrada ({Math.round(((financialEvent.payment_entry ?? 0) / (financialEvent.sale_price ?? 1)) * 100)}%) — R$ {(financialEvent.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEntry(true);
                                setEditEntryValue(String(financialEvent.payment_entry ?? ""));
                                setEditEntryDate(financialEvent.entry_paid_date ?? "");
                                setEditEntryMethod(financialEvent.entry_payment_method ?? "PIX");
                              }}
                              className="p-0.5 rounded text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                              title="Editar entrada"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm("Excluir entrada?")) return;
                                try {
                                  const res = await fetch(`/api/events/${financialEvent.id}`, {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      entry_paid: false,
                                      entry_paid_date: null,
                                      payment_entry: null,
                                      entry_payment_method: null,
                                    }),
                                  });
                                  if (!res.ok) throw new Error("Erro ao excluir entrada");
                                  setFinancialEvent((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          entry_paid: false,
                                          entry_paid_date: null,
                                          payment_entry: null,
                                          entry_payment_method: null,
                                        }
                                      : prev
                                  );
                                  router.refresh();
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : "Erro ao excluir");
                                }
                              }}
                              className="p-0.5 rounded text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                              title="Excluir entrada"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        {editingEntry && (
                          <div className="mt-2 grid grid-cols-1 gap-2">
                            <input
                              type="number"
                              min={0}
                              step={0.01}
                              value={editEntryValue}
                              onChange={(e) => setEditEntryValue(e.target.value)}
                              className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                              placeholder="Valor"
                            />
                            <input
                              type="date"
                              value={editEntryDate}
                              onChange={(e) => setEditEntryDate(e.target.value)}
                              className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                            />
                            <select
                              value={editEntryMethod}
                              onChange={(e) => setEditEntryMethod(e.target.value)}
                              className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                            >
                              <option value="PIX">PIX</option>
                              <option value="Dinheiro">Dinheiro</option>
                              <option value="Transferência">Transferência</option>
                              <option value="Cartão">Cartão</option>
                            </select>
                            <div className="flex gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setEditingEntry(false)}
                                className="px-3 py-1.5 rounded border border-border text-foreground text-xs"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const res = await fetch(`/api/events/${financialEvent.id}`, {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        entry_paid: true,
                                        entry_paid_date: editEntryDate || null,
                                        payment_entry: parseFloat(editEntryValue) || 0,
                                        entry_payment_method: editEntryMethod || null,
                                      }),
                                    });
                                    if (!res.ok) throw new Error("Erro ao atualizar entrada");
                                    setFinancialEvent((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            entry_paid_date: editEntryDate || null,
                                            payment_entry: parseFloat(editEntryValue) || 0,
                                            entry_payment_method: editEntryMethod || null,
                                          }
                                        : prev
                                    );
                                    setEditingEntry(false);
                                    router.refresh();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : "Erro ao salvar");
                                  }
                                }}
                                className="px-3 py-1.5 rounded bg-accent text-white text-xs"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {loadingPartialPayments ? (
                      <div className="px-3 py-2 text-sm text-foreground/60">Carregando pagamentos...</div>
                    ) : (
                      partialPayments.map((payment) => (
                        <div key={payment.id} className="px-3 py-2 border-b border-green-100">
                          <div className="flex justify-between items-center w-full text-xs">
                            <span className="text-foreground/70">
                              {payment.payment_date
                                ? format(new Date(`${payment.payment_date}T12:00:00`), "dd/MM/yyyy", { locale: ptBR })
                                : "—"}{" "}
                              — Pagto Parcial{payment.payment_method ? ` — ${payment.payment_method}` : ""} — R$ {(payment.value ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPaymentId(payment.id);
                                  setEditPaymentValue(String(payment.value ?? ""));
                                  setEditPaymentDate(payment.payment_date ?? "");
                                  setEditPaymentMethod(payment.payment_method ?? "PIX");
                                }}
                                className="p-0.5 rounded text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                                title="Editar pagamento"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm("Excluir este pagamento?")) return;
                                  try {
                                    const res = await fetch(`/api/partial-payments/${payment.id}`, {
                                      method: "DELETE",
                                    });
                                    if (!res.ok) {
                                      const { createClient } = await import("@/lib/supabase/client");
                                      const supabase = createClient();
                                      const { error } = await supabase
                                        .from("event_payments")
                                        .delete()
                                        .eq("id", payment.id);
                                      if (error) throw new Error(error.message || "Erro ao excluir lançamento");
                                    }
                                    toast.success("Lançamento excluído.");
                                    await loadPartialPayments(financialEvent.id);
                                    router.refresh();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : "Erro ao excluir");
                                  }
                                }}
                                className="p-0.5 rounded text-foreground/40 hover:text-foreground hover:bg-foreground/10 transition-colors"
                                title="Excluir pagamento"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {editingPaymentId === payment.id && (
                            <div className="mt-2 grid grid-cols-1 gap-2">
                              <input
                                type="number"
                                min={0}
                                step={0.01}
                                value={editPaymentValue}
                                onChange={(e) => setEditPaymentValue(e.target.value)}
                                className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                                placeholder="Valor"
                              />
                              <input
                                type="date"
                                value={editPaymentDate}
                                onChange={(e) => setEditPaymentDate(e.target.value)}
                                className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                              />
                              <select
                                value={editPaymentMethod}
                                onChange={(e) => setEditPaymentMethod(e.target.value)}
                                className="w-full px-2 py-1.5 rounded border border-border bg-surface text-foreground text-sm"
                              >
                                <option value="PIX">PIX</option>
                                <option value="Dinheiro">Dinheiro</option>
                                <option value="Transferência">Transferência</option>
                                <option value="Cartão">Cartão</option>
                              </select>
                              <div className="flex gap-2 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setEditingPaymentId(null)}
                                  className="px-3 py-1.5 rounded border border-border text-foreground text-xs"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch(`/api/partial-payments/${payment.id}`, {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          value: parseFloat(editPaymentValue),
                                          payment_date: editPaymentDate,
                                          payment_method: editPaymentMethod,
                                        }),
                                      });
                                      if (!res.ok) {
                                        const { createClient } = await import("@/lib/supabase/client");
                                        const supabase = createClient();
                                        const { error } = await supabase
                                          .from("event_payments")
                                          .update({
                                            value: parseFloat(editPaymentValue),
                                            payment_date: editPaymentDate,
                                            payment_method: editPaymentMethod,
                                          })
                                          .eq("id", payment.id);
                                        if (error) throw new Error(error.message || "Erro ao editar lançamento");
                                      }
                                      setEditingPaymentId(null);
                                      await loadPartialPayments(financialEvent.id);
                                      router.refresh();
                                    } catch (err) {
                                      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded bg-accent text-white text-xs"
                                >
                                  Salvar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    <div className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setGerenciandoRecebimentos(false)}
                        className="px-3 py-1.5 rounded border border-border text-foreground text-xs"
                      >
                        Fechar edição
                      </button>
                    </div>
                  </div>
                )}
                {/* Restante quitado */}
                {financialEvent.rest_paid && !financialEvent.rest_paid_partial && (
                  <div className="px-3 py-2 flex justify-between items-center text-sm bg-white">
                    <div>
                      <span className="text-foreground/60 text-xs">
                        {financialEvent.rest_paid_date
                          ? new Date(financialEvent.rest_paid_date + "T12:00:00").toLocaleDateString("pt-BR")
                          : "—"}
                      </span>
                      <span className="ml-2 text-foreground">Restante quitado</span>
                    </div>
                    <span className="font-mono font-semibold text-green-700">
                      R$ {(financialEvent.payment_rest ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Restante a receber */}
            {!financialEvent.rest_paid && (
              <div className="rounded-lg border border-blue-200 overflow-hidden">
                <div className="bg-blue-50 px-3 py-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-blue-800">⏳ Restante a receber</span>
                    <span className="text-sm font-mono font-bold text-blue-700">
                      R${" "}
                      {(
                        (financialEvent.sale_price ?? 0) -
                        (
                          (financialEvent.payment_entry ?? 0) +
                          partialPayments.reduce((s, p) => s + (p.value ?? 0), 0)
                        )
                      ).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {financialEvent.event_date && (
                    <p className="text-xs text-red-600 font-medium mt-1">
                      ⏰ Pagar até:{" "}
                      {(() => {
                        const d = new Date(financialEvent.event_date + "T12:00:00");
                        d.setDate(d.getDate() - 5);
                        return d.toLocaleDateString("pt-BR");
                      })()} (5 dias antes do evento)
                    </p>
                  )}
                </div>
                {(financialEvent.rest_paid_partial ?? 0) > 0 && (
                  <div className="px-3 py-2 bg-white">
                    <div className="w-full bg-blue-100 rounded-full h-2.5">
                      <div
                        className="bg-green-500 h-2.5 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            (((financialEvent.payment_entry ?? 0) +
                              partialPayments.reduce((s, p) => s + (p.value ?? 0), 0)) /
                              Math.max((financialEvent.sale_price ?? 0), 0.01)) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs text-foreground/50 mt-1 text-right">
                      {Math.round(
                        (((financialEvent.payment_entry ?? 0) +
                          partialPayments.reduce((s, p) => s + (p.value ?? 0), 0)) /
                          Math.max((financialEvent.sale_price ?? 0), 0.01)) *
                          100
                      )}% pago
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Botão lançar pagamento */}
            {!financialEvent.rest_paid && (
              <div>
                {!showRestForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRestForm(true);
                      const falta =
                        (financialEvent.sale_price ?? 0) -
                        (
                          (financialEvent.payment_entry ?? 0) +
                          partialPayments.reduce((s, p) => s + (p.value ?? 0), 0)
                        );
                      setRestValue(String(falta > 0 ? falta : ""));
                    }}
                    className="w-full py-2.5 rounded-lg text-sm font-semibold hover:opacity-90 text-white"
                    style={{ backgroundColor: "#ff6b2b" }}
                  >
                    💰 Lançar pagamento
                  </button>
                ) : (
                  <div className="space-y-2 border border-border rounded-lg p-3 bg-background">
                    <p className="text-sm font-medium text-foreground">Registrar recebimento</p>
                    <div>
                      <label className="block text-xs text-foreground/60 mb-1">Valor recebido (R$)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={restValue}
                        onChange={(e) => setRestValue(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-foreground/60 mb-1">Data</label>
                      <input
                        type="date"
                        value={restDate}
                        onChange={(e) => setRestDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-foreground/60 mb-1">Forma de pagamento</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground"
                      >
                        <option value="PIX">PIX</option>
                        <option value="Dinheiro">Dinheiro</option>
                        <option value="Transferência">Transferência</option>
                        <option value="Cartão">Cartão</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRestForm(false)}
                        className="flex-1 py-2 rounded-lg border border-border text-foreground text-sm"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={savingRest || !restValue}
                        onClick={async () => {
                          setSavingRest(true);
                          try {
                            const res = await fetch(`/api/events/${financialEvent!.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                rest_paid_partial: parseFloat(restValue),
                                rest_paid_date: restDate,
                                payment_date: restDate,
                                payment_method: paymentMethod,
                              }),
                            });
                            if (!res.ok) throw new Error("Erro");
                            const data = (await res.json()) as {
                              fully_paid?: boolean;
                              rest_paid_partial?: number;
                              rest_paid_date?: string | null;
                            };
                            toast.success(data.fully_paid ? "✅ Restante quitado!" : "✅ Pagamento registrado!");
                            // O lançamento em event_payments é criado pela rota PATCH acima.
                            setFinancialEvent((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    rest_paid_partial: data.rest_paid_partial ?? (prev.rest_paid_partial ?? 0),
                                    rest_paid: Boolean(data.fully_paid),
                                    rest_paid_date: data.rest_paid_date ?? null,
                                  }
                                : prev
                            );
                            await loadPartialPayments(financialEvent!.id);
                            setShowRestForm(false);
                            setRestValue("");
                            setPaymentMethod("PIX");
                            router.refresh();
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Erro");
                          } finally {
                            setSavingRest(false);
                          }
                        }}
                        className="flex-1 py-2 rounded-lg text-white text-sm font-semibold disabled:opacity-50"
                        style={{ backgroundColor: "#5C3317" }}
                      >
                        {savingRest ? "Salvando..." : "✅ Confirmar"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Rodapé */}
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                disabled={loadingPartialPayments}
                onClick={async () => {
                  await navigator.clipboard.writeText(getFinancialSummaryText(financialEvent!));
                  toast.success("Copiado! Cole no WhatsApp do cliente.");
                }}
                className="px-4 py-2 rounded-lg font-medium text-sm hover:opacity-90 text-white flex items-center gap-1 disabled:opacity-50"
                style={{ backgroundColor: "#25D366" }}
              >
                {loadingPartialPayments ? "Carregando..." : "📱 Copiar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinancialEvent(null);
                  setShowRestForm(false);
                  setRestValue("");
                }}
                className="px-6 py-2 rounded-lg font-medium text-white hover:opacity-90"
                style={{ backgroundColor: "#5C3317" }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
