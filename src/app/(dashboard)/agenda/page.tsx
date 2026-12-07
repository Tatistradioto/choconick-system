import { createClient } from "@/lib/supabase/server";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";
import { AgendaMonth } from "@/components/agenda/AgendaMonth";
import { AgendaAddButton } from "@/components/agenda/AgendaHeader";
import { MiniCalendar } from "@/components/agenda/MiniCalendar";
import { FeriadosSync } from "@/components/agenda/FeriadosSync";

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const monthParam = params.month;
  const base = monthParam
    ? new Date(monthParam + "-02T00:00:00")
    : new Date();
  const start = startOfMonth(base);
  const end = endOfMonth(base);

  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, event_date, event_time, event_address, guests_count, status, sale_price, budget_number, clients(name)")
    .gte("event_date", format(start, "yyyy-MM-dd"))
    .lte("event_date", format(end, "yyyy-MM-dd"))
    .order("event_date")
    .order("event_time");

  const { data: calendarEvents } = await supabase
    .from("calendar_events")
    .select("id, title, description, event_date, event_time, color, event_type, bloqueia_data")
    .gte("event_date", format(start, "yyyy-MM-dd"))
    .lte("event_date", format(end, "yyyy-MM-dd"));

  const { data: feriados } = await supabase
    .from("feriados")
    .select("titulo, data, tipo")
    .gte("data", format(start, "yyyy-MM-dd"))
    .lte("data", format(end, "yyyy-MM-dd"));

  const today = format(new Date(), "yyyy-MM-dd");
  const { data: upcomingEvents } = await supabase
    .from("events")
    .select("id, event_date, event_time, event_address, guests_count, status, sale_price, budget_number, clients(name)")
    .in("status", ["confirmado", "contrato_enviado", "aguardando_entrada"])
    .gte("event_date", today)
    .order("event_date")
    .order("event_time")
    .limit(10);

  const prevMonth = format(subMonths(start, 1), "yyyy-MM");
  const nextMonth = format(addMonths(start, 1), "yyyy-MM");
  const currentMonth = format(new Date(), "yyyy-MM");
  const activeMonth = format(start, "yyyy-MM");
  const isCurrentMonth = currentMonth === activeMonth;

  const myCalendars = [
    { label: "Orçamentos", color: "#ff6b2b" },
    { label: "Contratos enviados", color: "#C4A882" },
    { label: "Confirmados", color: "#16a34a" },
    { label: "Realizados", color: "#7c3aed" },
    { label: "Cancelados", color: "#ef4444" },
    { label: "Eventos avulsos", color: "#3b82f6" },
  ];

  return (
    <div className="flex gap-0 items-start min-h-screen">
      {/* Sidebar */}
      <div className="w-56 shrink-0 space-y-4 pr-4">
        <AgendaAddButton />
        <MiniCalendar currentPeriod={activeMonth} />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-foreground/50 uppercase tracking-wider px-1 mb-2">
            Minhas agendas
          </p>
          {myCalendars.map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2 px-1 py-1 rounded-lg hover:bg-surface cursor-pointer"
            >
              <span
                className="w-3 h-3 rounded-sm shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-sm text-foreground/80">{item.label}</span>
            </div>
          ))}
          <FeriadosSync />
        </div>
      </div>

      {/* Área principal */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
            <Link
              href={`/agenda?month=${prevMonth}`}
              className="p-2 rounded-full hover:bg-surface text-foreground/60 hover:text-foreground text-lg"
              aria-label="Mês anterior"
            >
              ←
            </Link>
            <div className="text-center min-w-[140px] sm:min-w-[180px]">
              <span
                className="font-bold capitalize text-lg sm:text-xl"
                style={{ color: "#ff6b2b" }}
              >
                {format(start, "MMMM yyyy", { locale: ptBR })}
              </span>
              {isCurrentMonth && (
                <div className="text-xs mt-0.5" style={{ color: "#ff6b2b" }}>
                  Mês atual
                </div>
              )}
            </div>
            <Link
              href={`/agenda?month=${nextMonth}`}
              className="p-2 rounded-full hover:bg-surface text-foreground/60 hover:text-foreground text-lg"
              aria-label="Próximo mês"
            >
              →
            </Link>
            <Link
              href="/agenda"
              className="text-sm font-semibold px-3 py-1.5 rounded-full hover:opacity-90 ml-1"
              style={{ color: "#ff6b2b" }}
            >
              Hoje
            </Link>
          </div>
        </div>

        <AgendaMonth
          start={start}
          end={end}
          events={(events as any[]) || []}
          calendarEvents={(calendarEvents as any[]) || []}
          feriados={(feriados as any[]) || []}
        />

        {(upcomingEvents ?? []).length > 0 && (
          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <h2 className="p-4 text-lg font-semibold text-foreground border-b border-border">
              📅 Próximos Eventos
            </h2>
            <ul className="divide-y divide-border">
              {(upcomingEvents ?? []).map((evt) => {
                const statusColors: Record<string, string> = {
                  confirmado: "text-green-600 bg-green-500/10",
                  contrato_enviado: "text-blue-600 bg-blue-500/10",
                  aguardando_entrada: "text-orange-600 bg-orange-500/10",
                };
                const statusLabels: Record<string, string> = {
                  confirmado: "🟢 Confirmado",
                  contrato_enviado: "🔵 Contrato enviado",
                  aguardando_entrada: "🟠 Aguardando entrada",
                };
                return (
                  <li key={evt.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {(evt.clients as unknown as { name: string } | null)?.name || "Sem nome"}
                        </span>
                        {evt.budget_number && (
                          <span className="text-xs border border-border px-1.5 py-0.5 rounded text-foreground/50">
                            {evt.budget_number}
                          </span>
                        )}
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            statusColors[evt.status] ?? "text-foreground/60 bg-surface"
                          }`}
                        >
                          {statusLabels[evt.status] ?? evt.status}
                        </span>
                      </div>
                      <div className="text-sm text-foreground/60 flex gap-3">
                        {evt.event_date && (
                          <span>
                            📅{" "}
                            {format(new Date(evt.event_date + "T12:00:00"), "dd/MM/yyyy", {
                              locale: ptBR,
                            })}
                          </span>
                        )}
                        {evt.event_time && <span>🕐 {String(evt.event_time).slice(0, 5)}</span>}
                        {evt.guests_count && <span>👥 {evt.guests_count} convidados</span>}
                        {evt.event_address && <span>📍 {evt.event_address}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {evt.sale_price && (
                        <span className="font-mono text-foreground">
                          R$ {Number(evt.sale_price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      )}
                      <Link
                        href={`/budget/${evt.id}/edit`}
                        className="px-3 py-1.5 rounded-lg border border-border text-sm text-foreground hover:bg-surface"
                      >
                        Ver orçamento
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
