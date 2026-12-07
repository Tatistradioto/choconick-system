"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Plus } from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type EventRow = {
  id: string;
  event_date: string | null;
  sale_price: number | null;
  total_cost: number | null;
  status: string;
  entry_paid?: boolean;
  rest_paid?: boolean;
  payment_entry?: number | null;
  payment_rest?: number | null;
  entry_paid_date?: string | null;
  rest_paid_date?: string | null;
  budget_number?: string | null;
  event_time?: string | null;
  event_address?: string | null;
  guests_count?: number | null;
  clients?: { id: string; name: string; phone: string | null } | null;
};
type ExpenseRow = {
  id: string;
  description: string | null;
  amount: number | null;
  category: string | null;
  date: string | null;
};

export function FinancialView({
  period,
  prevPeriod,
  revenue,
  costs,
  expensesTotal,
  profit,
  margin,
  events,
  pendingEvents,
  expenses,
}: {
  period: string;
  prevPeriod: string;
  revenue: number;
  costs: number;
  expensesTotal: number;
  profit: number;
  margin: number;
  events: EventRow[];
  pendingEvents: EventRow[];
  expenses: ExpenseRow[];
}) {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(period + "-01");
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null);
  const [paymentValue, setPaymentValue] = useState("");
  const [paymentType, setPaymentType] = useState<"entry" | "rest">("entry");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [registering, setRegistering] = useState(false);
  const supabase = createClient();

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Não autorizado");
      setSaving(false);
      return;
    }
    const { error } = await supabase.from("expenses").insert({
      user_id: user.id,
      description: desc || null,
      amount: parseFloat(amount) || 0,
      category: category || null,
      date: date || null,
    });
    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }
    toast.success("Despesa registrada");
    setShowAddExpense(false);
    setDesc("");
    setAmount("");
    setCategory("");
    setDate(period + "-01");
    setSaving(false);
    window.location.reload();
  }

  const [y, m] = period.split("-").map(Number);
  const monthLabel = format(new Date(y, m - 1), "MMMM yyyy", { locale: ptBR });
  const nextDate = new Date(y, m, 1);
  const nextPeriod = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      {/* 1. NAVEGAÇÃO DE MÊS */}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/financial?period=${prevPeriod}`} className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-surface">← Mês anterior</Link>
        <span className="font-mono text-foreground capitalize text-lg">{monthLabel}</span>
        <Link href={`/financial?period=${nextPeriod}`} className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-surface">Próximo mês →</Link>
      </div>

      {/* 2. CARDS RESUMO */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-sm text-foreground/70">Faturamento</p>
          <p className="font-mono text-lg text-foreground">
            R$ {revenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-sm text-foreground/70">Custo matéria-prima</p>
          <p className="font-mono text-lg text-foreground">
            R$ {costs.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-sm text-foreground/70">Despesas</p>
          <p className="font-mono text-lg text-foreground">
            R$ {expensesTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-sm text-foreground/70">Lucro líquido</p>
          <p className="font-mono text-lg text-green-400">
            R$ {profit.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-sm text-foreground/70">Margem real</p>
          <p className="font-mono text-lg text-accent">{margin.toFixed(1)}%</p>
        </div>
      </div>

      {/* 3. REGISTRAR PAGAMENTO - seção de busca */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <h2 className="p-4 text-lg font-semibold text-foreground border-b border-border">
          💰 Registrar Pagamento
        </h2>
        <div className="p-4 space-y-4">
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setSelectedEvent(null); }}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
              onKeyDown={(e) => { if (e.key === "Enter") setSearchFocused(true); }}
              placeholder="Clique ou pressione Enter para ver todos, ou busque por nome/orçamento..."
              className="w-full px-4 py-3 pl-10 rounded-lg border border-border bg-background text-foreground"
            />
            <span className="absolute left-3 top-3.5 text-foreground/40">🔍</span>
          </div>

          {(searchFocused || searchTerm.length >= 2) && !selectedEvent && (() => {
            const results = pendingEvents.filter((e) => {
              if (!searchTerm) return true;
              const name = (e.clients as {name: string} | null)?.name?.toLowerCase() ?? "";
              const budget = (e.budget_number ?? "").toLowerCase();
              const term = searchTerm.toLowerCase();
              return name.includes(term) || budget.includes(term);
            });
            return results.length === 0 ? (
              <p className="text-foreground/60 text-sm px-1">Nenhum orçamento pendente encontrado.</p>
            ) : (
              <ul className="border border-border rounded-lg divide-y divide-border">
                {results.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEvent(e);
                        setSearchTerm((e.clients as {name: string} | null)?.name ?? "");
                        setPaymentValue(e.entry_paid ? String(e.payment_rest ?? "") : String(e.payment_entry ?? ""));
                        setPaymentType(e.entry_paid ? "rest" : "entry");
                        setPaymentDate(new Date().toISOString().slice(0, 10));
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-surface/50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium text-foreground">
                            {(e.clients as {name: string} | null)?.name || "Cliente"}
                          </span>
                          {e.budget_number && (
                            <span className="ml-2 text-xs text-foreground/50 border border-border px-1.5 py-0.5 rounded">
                              {e.budget_number}
                            </span>
                          )}
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          e.entry_paid ? "bg-orange-500/20 text-orange-600" : "bg-blue-500/20 text-blue-600"
                        }`}>
                          {e.entry_paid ? "⏳ Restante pendente" : "🔵 Entrada pendente"}
                        </span>
                      </div>
                      <div className="text-sm text-foreground/60 mt-1 flex gap-3">
                        {e.event_date && <span>📅 {format(e.event_date, "dd/MM/yyyy", { locale: ptBR })}</span>}
                        {e.guests_count && <span>👥 {e.guests_count} convidados</span>}
                        <span>💰 Total: R$ {(e.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            );
          })()}

          {selectedEvent && (
            <div className="border border-border rounded-xl p-4 space-y-4 bg-background">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-foreground text-lg">
                    {(selectedEvent.clients as {name: string} | null)?.name}
                  </h3>
                  <div className="text-sm text-foreground/60 flex gap-3 mt-1">
                    {selectedEvent.event_date && <span>📅 {format(selectedEvent.event_date, "dd/MM/yyyy", { locale: ptBR })}</span>}
                    {selectedEvent.event_time && <span>🕐 {selectedEvent.event_time.slice(0,5)}</span>}
                    {selectedEvent.guests_count && <span>👥 {selectedEvent.guests_count} convidados</span>}
                  </div>
                </div>
                <button onClick={() => { setSelectedEvent(null); setSearchTerm(""); }}
                  className="text-foreground/40 hover:text-foreground text-xl">×</button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-surface rounded-lg p-3">
                  <p className="text-xs text-foreground/60">Total contrato</p>
                  <p className="font-mono font-bold text-foreground">
                    R$ {(selectedEvent.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-surface rounded-lg p-3">
                  <p className="text-xs text-foreground/60">Entrada prevista</p>
                  <p className="font-mono font-bold text-orange-500">
                    R$ {(selectedEvent.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-surface rounded-lg p-3">
                  <p className="text-xs text-foreground/60">Restante previsto</p>
                  <p className="font-mono font-bold text-blue-500">
                    R$ {(selectedEvent.payment_rest ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">
                  {paymentType === "entry" ? "Valor da entrada recebida" : "Valor do restante recebido"}
                </label>
                <input
                  type="number" min={0} step={0.01}
                  value={paymentValue}
                  onChange={(e) => setPaymentValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground font-mono text-lg"
                  placeholder="0,00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">
                  Data do pagamento
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                />
              </div>

              <button
                type="button"
                disabled={registering || !paymentValue}
                onClick={async () => {
                  setRegistering(true);
                  const body = paymentType === "entry"
                    ? { entry_paid: true, payment_entry: parseFloat(paymentValue), entry_paid_date: paymentDate }
                    : { rest_paid: true, payment_rest: parseFloat(paymentValue), rest_paid_date: paymentDate };
                  const res = await fetch(`/api/events/${selectedEvent.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                  });
                  if (!res.ok) { toast.error("Erro ao registrar pagamento."); setRegistering(false); return; }
                  toast.success(paymentType === "entry" ? "✅ Entrada registrada! Evento confirmado." : "✅ Pagamento final registrado!");
                  setSelectedEvent(null); setSearchTerm(""); setPaymentValue(""); setRegistering(false);
                  window.location.reload();
                }}
                className="w-full py-3 rounded-lg bg-green-600 text-white font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {registering ? "Registrando..." : (paymentType === "entry" ? "✅ Confirmar recebimento da entrada" : "💰 Confirmar pagamento final")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. AGUARDANDO ENTRADA */}
      {pendingEvents.filter((e) => !e.entry_paid).length > 0 && (
        <div className="bg-surface border border-blue-500/30 rounded-xl overflow-hidden">
          <h2 className="p-4 text-base font-semibold text-blue-600 border-b border-blue-500/20 flex items-center gap-2">
            🔵 Aguardando Entrada
            <span className="text-xs bg-blue-500/20 px-2 py-0.5 rounded-full">
              {pendingEvents.filter((e) => !e.entry_paid).length}
            </span>
          </h2>
          <ul className="divide-y divide-border">
            {pendingEvents.filter((e) => !e.entry_paid).map((e) => (
              <li key={e.id} className="p-4 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{(e.clients as {name: string} | null)?.name}</span>
                    {e.budget_number && <span className="text-xs border border-border px-1.5 py-0.5 rounded text-foreground/50">{e.budget_number}</span>}
                  </div>
                  <div className="text-sm text-foreground/60 flex gap-3 mt-0.5">
                    {e.event_date && <span>📅 {format(e.event_date, "dd/MM/yyyy", { locale: ptBR })}</span>}
                    {e.guests_count && <span>👥 {e.guests_count} convidados</span>}
                  </div>
                </div>
                <span className="font-mono text-blue-600 font-bold">
                  Entrada: R$ {(e.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 5. AGUARDANDO PAGAMENTO FINAL */}
      {pendingEvents.filter((e) => e.entry_paid && !e.rest_paid).length > 0 && (
        <div className="bg-surface border border-orange-500/30 rounded-xl overflow-hidden">
          <h2 className="p-4 text-base font-semibold text-orange-600 border-b border-orange-500/20 flex items-center gap-2">
            🟠 Aguardando Pagamento Final
            <span className="text-xs bg-orange-500/20 px-2 py-0.5 rounded-full">
              {pendingEvents.filter((e) => e.entry_paid && !e.rest_paid).length}
            </span>
          </h2>
          <ul className="divide-y divide-border">
            {pendingEvents.filter((e) => e.entry_paid && !e.rest_paid).map((e) => (
              <li key={e.id} className="p-4 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{(e.clients as {name: string} | null)?.name}</span>
                    {e.budget_number && <span className="text-xs border border-border px-1.5 py-0.5 rounded text-foreground/50">{e.budget_number}</span>}
                  </div>
                  <div className="text-sm text-foreground/60 flex gap-3 mt-0.5">
                    {e.event_date && <span>📅 {format(e.event_date, "dd/MM/yyyy", { locale: ptBR })}</span>}
                    <span className="text-green-600">✅ Entrada: R$ {(e.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
                <span className="font-mono text-orange-600 font-bold">
                  Restante: R$ {(e.payment_rest ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 6. RECEBIDO - histórico */}
      {pendingEvents.filter((e) => e.entry_paid).length > 0 && (
        <div className="bg-surface border border-green-500/30 rounded-xl overflow-hidden">
          <h2 className="p-4 text-base font-semibold text-green-600 border-b border-green-500/20 flex items-center gap-2">
            ✅ Recebido
            <span className="text-xs bg-green-500/20 px-2 py-0.5 rounded-full">
              {pendingEvents.filter((e) => e.entry_paid).length}
            </span>
          </h2>
          <ul className="divide-y divide-border">
            {pendingEvents.filter((e) => e.entry_paid).map((e) => (
              <li key={e.id} className="p-4 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{(e.clients as {name: string} | null)?.name}</span>
                    {e.budget_number && <span className="text-xs border border-border px-1.5 py-0.5 rounded text-foreground/50">{e.budget_number}</span>}
                  </div>
                  <div className="text-sm flex gap-3 mt-0.5">
                    {e.event_date && <span className="text-foreground/60">📅 {format(e.event_date, "dd/MM/yyyy", { locale: ptBR })}</span>}
                    <span className="text-green-600">
                      ✅ {(e.entry_paid_date ? format(e.entry_paid_date, "dd/MM/yyyy", { locale: ptBR }) : "—")} Entrada: R$ {(e.payment_entry ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                    {e.rest_paid
                      ? <span className="text-green-600">✅ {(e.rest_paid_date ? format(e.rest_paid_date, "dd/MM/yyyy", { locale: ptBR }) : "—")} Final: R$ {(e.payment_rest ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                      : <span className="text-orange-500">⏳ Final pendente: R$ {(e.payment_rest ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                    }
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-foreground">Total: R$ {(e.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Estornar pagamento de ${(e.clients as {name: string} | null)?.name}?`)) return;
                      const res = await fetch(`/api/events/${e.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(e.rest_paid ? { rest_paid: false } : { entry_paid: false, status: "contrato_enviado" }),
                      });
                      if (!res.ok) { toast.error("Erro ao estornar."); return; }
                      toast.success("Estornado com sucesso.");
                      window.location.reload();
                    }}
                    className="px-3 py-1 rounded-lg border border-red-400/50 text-red-500 text-xs hover:bg-red-500/10"
                  >
                    Estornar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 7. RECEITAS E DESPESAS - grid 2 colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <h2 className="p-4 text-lg font-semibold text-foreground border-b border-border">
            Receitas (eventos realizados)
          </h2>
          {events.filter((e) => e.status === "realizado").length === 0 ? (
            <p className="p-4 text-foreground/70 text-sm">Nenhum evento realizado no período.</p>
          ) : (
            <ul className="divide-y divide-border">
              {events
                .filter((e) => e.status === "realizado")
                .map((e) => (
                  <li key={e.id} className="p-4 flex justify-between items-center">
                    <Link href={`/budget/${e.id}`} className="text-accent hover:underline">
                      {e.event_date ? format(e.event_date, "dd/MM/yyyy", { locale: ptBR }) : ""}
                    </Link>
                    <span className="font-mono text-foreground">
                      R$ {(e.sale_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h2 className="text-lg font-semibold text-foreground">Despesas</h2>
            <button
              type="button"
              onClick={() => setShowAddExpense(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent text-white text-sm font-medium hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Nova despesa
            </button>
          </div>
          {expenses.length === 0 ? (
            <p className="p-4 text-foreground/70 text-sm">Nenhuma despesa no período.</p>
          ) : (
            <ul className="divide-y divide-border">
              {expenses.map((e) => (
                <li key={e.id} className="p-4 flex justify-between items-center">
                  <div>
                    <p className="text-foreground">{e.description || "Sem descrição"}</p>
                    <p className="text-sm text-foreground/70">
                      {e.date ? format(e.date, "dd/MM/yyyy", { locale: ptBR }) : ""}
                      {e.category ? ` · ${e.category}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-red-400">
                    - R$ {(e.amount ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 8. MODAL NOVA DESPESA */}
      {showAddExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface border border-border rounded-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Nova despesa</h3>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground/90 mb-1">Descrição</label>
                <input
                  type="text"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground/90 mb-1">Valor</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/90 mb-1">Data</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/90 mb-1">Categoria</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Combustível, material..."
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddExpense(false)} className="px-4 py-2 rounded-lg border border-border text-foreground">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="px-6 py-2 rounded-lg bg-accent text-white font-medium disabled:opacity-50">
                  {saving ? "Salvando…" : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
