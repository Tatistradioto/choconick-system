import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { BudgetListTable } from "@/components/budget/BudgetListTable";

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const statusFilter = params.status || "todos";

  const supabase = await createClient();

  // Busca todos para contar as abas
  const { data: allEvents } = await supabase
    .from("events")
    .select("id, budget_number, clients(name), event_date, created_at, guests_count, sale_price, payment_entry, payment_rest, entry_paid, rest_paid, entry_paid_date, rest_paid_date, rest_paid_partial, status")
    .order("created_at", { ascending: false })
    ;

  const events = allEvents || [];

  // Contadores por status
  const counts = {
    todos: events.length,
    orcamento: events.filter((e) => e.status === "orcamento").length,
    contrato_enviado: events.filter(
      (e) => e.status === "contrato_enviado" || e.status === "contrato_gerado"
    ).length,
    confirmado: events.filter((e) => e.status === "confirmado").length,
    realizado: events.filter((e) => e.status === "realizado").length,
  };

  // Filtra os eventos para exibição
  const filteredEvents =
    statusFilter === "todos"
      ? events
      : statusFilter === "contrato_enviado"
        ? events.filter((e) => e.status === "contrato_enviado" || e.status === "contrato_gerado")
        : events.filter((e) => e.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Orçamentos</h1>
          <p className="text-foreground/70 text-sm mt-0.5">Gerencie orçamentos e eventos</p>
        </div>
        <Link
          href="/budget/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-white font-medium hover:opacity-90"
        >
          <Plus className="w-5 h-5" />
          Novo orçamento
        </Link>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {/* Abas de filtro */}
        <div className="flex flex-wrap gap-1 border-b border-border px-2 py-2">
          {[
            { key: "todos", label: "Todos", count: counts.todos },
            { key: "orcamento", label: "🟡 Orçamento", count: counts.orcamento },
            { key: "contrato_enviado", label: "🔵 Contrato enviado", count: counts.contrato_enviado },
            { key: "confirmado", label: "🟢 Confirmado", count: counts.confirmado },
            { key: "realizado", label: "⭐ Realizado", count: counts.realizado },
          ].map((tab) => (
            <Link
              key={tab.key}
              href={tab.key === "todos" ? "/budget" : `/budget?status=${tab.key}`}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                statusFilter === tab.key
                  ? "border-accent text-accent"
                  : "border-transparent text-foreground/60 hover:text-foreground"
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${
                    statusFilter === tab.key
                      ? "bg-accent/20 text-accent"
                      : "bg-border text-foreground/60"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </Link>
          ))}
        </div>

        {!filteredEvents || filteredEvents.length === 0 ? (
          <div className="p-8 text-center text-foreground/70">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Nenhum orçamento ainda.</p>
            <Link href="/budget/new" className="mt-2 inline-block text-accent hover:underline">
              Criar primeiro orçamento
            </Link>
          </div>
        ) : (
          <BudgetListTable events={(filteredEvents as any[]) || []} />
        )}
      </div>
    </div>
  );
}
