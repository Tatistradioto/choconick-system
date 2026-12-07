import { createClient } from "@/lib/supabase/server";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";
import { DollarSign, Users, FileText, Calendar, TrendingUp, Clock } from "lucide-react";
import { SeedOnFirstLoad } from "@/components/SeedOnFirstLoad";
import { RevenueChart } from "@/components/dashboard/RevenueChart";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const in30Days = new Date(now);
  in30Days.setDate(in30Days.getDate() + 30);
  const in30DaysStr = in30Days.toISOString().slice(0, 10);

  const { data: events } = await supabase
    .from("events")
    .select("id, sale_price, guests_count, event_date, event_time, event_address, status, budget_number, payment_entry, payment_rest, entry_paid, entry_paid_date, rest_paid, clients(name, phone)")
    .order("event_date", { ascending: true });

  const allEvents = events || [];

  // Entradas recebidas no mês
  const entradasMes = allEvents.filter(e =>
    e.entry_paid &&
    (e as any).entry_paid_date >= startOfMonth &&
    (e as any).entry_paid_date <= endOfMonth
  );
  const totalEntradasMes = entradasMes.reduce((s, e) => s + (e.payment_entry || 0), 0);

  // Eventos confirmados nos próximos 30 dias
  const confirmedNext30 = allEvents.filter(e =>
    e.status === "confirmado" &&
    e.event_date && e.event_date >= todayStr && e.event_date <= in30DaysStr
  );

  // Total a receber (entradas pendentes + restantes pendentes)
  const totalAReceber = allEvents
    .filter(e => e.status === "confirmado" || e.status === "contrato_enviado")
    .reduce((s, e) => {
      let val = 0;
      if (!e.entry_paid) val += e.payment_entry || 0;
      if (!e.rest_paid) val += e.payment_rest || 0;
      return s + val;
    }, 0);

  // Contratos aguardando entrada
  const aguardandoEntrada = allEvents.filter(e =>
    (e.status === "contrato_enviado") && !e.entry_paid
  );

  // Próximos eventos confirmados
  const proximosConfirmados = allEvents
    .filter(e => e.status === "confirmado" && e.event_date && e.event_date >= todayStr)
    .slice(0, 5);

  // Restantes vencendo em breve (5 dias antes do evento)
  const restantesUrgentes = allEvents.filter(e => {
    if (e.status !== "confirmado" || e.rest_paid || !e.event_date) return false;
    const venc = new Date(e.event_date + "T12:00:00");
    venc.setDate(venc.getDate() - 5);
    const vencStr = venc.toISOString().slice(0, 10);
    const alertStr = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
    return vencStr <= alertStr && vencStr >= todayStr;
  });

  // Gráfico 6 meses
  const last6Months: { month: string; faturamento: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
    const monthEvents = allEvents.filter(e =>
      e.status === "realizado" && e.event_date && e.event_date >= start && e.event_date <= end
    );
    last6Months.push({
      month: format(d, "MMM", { locale: ptBR }),
      faturamento: monthEvents.reduce((s, e) => s + (e.sale_price || 0), 0),
    });
  }

  const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <SeedOnFirstLoad />
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-foreground/70 text-sm mt-0.5">Visão geral do negócio</p>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-foreground/70">Entradas recebidas (mês)</span>
            <DollarSign className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-xl font-mono font-bold text-green-600">{fmt(totalEntradasMes)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-foreground/70">Eventos confirmados (30 dias)</span>
            <Calendar className="w-5 h-5 text-emerald-500" />
          </div>
          <p className="text-xl font-mono font-bold text-emerald-600">{confirmedNext30.length}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-foreground/70">Total a receber</span>
            <TrendingUp className="w-5 h-5 text-orange-500" />
          </div>
          <p className="text-xl font-mono font-bold text-orange-600">{fmt(totalAReceber)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-foreground/70">Aguardando entrada</span>
            <Clock className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-xl font-mono font-bold text-blue-600">{aguardandoEntrada.length}</p>
        </div>
      </div>

      {/* Alertas urgentes */}
      {restantesUrgentes.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <h2 className="text-sm font-bold text-red-700 mb-3">⚠️ Pagamentos vencendo em breve</h2>
          <ul className="space-y-2">
            {restantesUrgentes.map((e) => {
              const venc = new Date(e.event_date! + "T12:00:00");
              venc.setDate(venc.getDate() - 5);
              return (
                <li key={e.id} className="flex justify-between items-center text-sm">
                  <div>
                    <span className="font-medium text-red-800">
                      {(e.clients as {name:string}|null)?.name || "Cliente"}
                    </span>
                    <span className="text-red-600 ml-2">vence {venc.toLocaleDateString("pt-BR")}</span>
                  </div>
                  <span className="font-mono font-bold text-red-700">{fmt(e.payment_rest || 0)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Gráfico */}
      <div className="bg-surface border border-border rounded-xl p-4 md:p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Faturamento últimos 6 meses</h2>
        <RevenueChart data={last6Months} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Próximos eventos confirmados */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h2 className="text-base font-semibold text-foreground">🟢 Próximos eventos confirmados</h2>
            <Link href="/agenda" className="text-xs text-accent hover:underline">Ver agenda</Link>
          </div>
          {proximosConfirmados.length === 0 ? (
            <p className="p-4 text-foreground/60 text-sm">Nenhum evento confirmado</p>
          ) : (
            <ul className="divide-y divide-border">
              {proximosConfirmados.map((e) => (
                <li key={e.id} className="p-3 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-medium text-sm text-foreground">
                      {(e.clients as {name:string}|null)?.name || "Sem cliente"}
                    </p>
                    <p className="text-xs text-foreground/60">
                      📅 {e.event_date ? format(e.event_date + "T12:00:00", "dd/MM/yyyy") : "—"}
                      {e.event_time ? ` 🕐 ${String(e.event_time).slice(0,5)}` : ""}
                      {" "}· {e.guests_count} conv.
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-600">{fmt(e.sale_price || 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Aguardando entrada */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h2 className="text-base font-semibold text-foreground">🔵 Aguardando entrada</h2>
            <Link href="/budget?status=contrato_enviado" className="text-xs text-accent hover:underline">Ver todos</Link>
          </div>
          {aguardandoEntrada.length === 0 ? (
            <p className="p-4 text-foreground/60 text-sm">Nenhum contrato aguardando entrada</p>
          ) : (
            <ul className="divide-y divide-border">
              {aguardandoEntrada.slice(0, 5).map((e) => (
                <li key={e.id} className="p-3 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-medium text-sm text-foreground">
                      {(e.clients as {name:string}|null)?.name || "Sem cliente"}
                    </p>
                    <p className="text-xs text-foreground/60">
                      {e.budget_number} · {e.event_date ? format(e.event_date + "T12:00:00", "dd/MM/yyyy") : "Sem data"}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-blue-600">{fmt(e.payment_entry || 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
