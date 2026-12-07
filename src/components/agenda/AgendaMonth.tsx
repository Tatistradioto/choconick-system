"use client";

import { useState, type CSSProperties } from "react";
import { format, eachDayOfInterval, isSameMonth, isToday, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";
import { CalendarEventEditModal } from "./CalendarEventEditModal";
import { CalendarEventModal } from "./CalendarEventModal";

type EventRow = {
  id: string;
  event_date: string | null;
  event_time: string | null;
  event_address?: string | null;
  guests_count: number;
  status: string;
  sale_price: number | null;
  budget_number?: string | null;
  clients: { name: string } | null;
};

type CalendarEventRow = {
  id: string;
  title: string;
  description?: string | null;
  event_date: string;
  event_time: string | null;
  color: string;
  event_type?: string | null;
  bloqueia_data?: boolean | null;
};

export function AgendaMonth({
  start,
  end,
  events,
  calendarEvents,
  feriados,
}: {
  start: Date;
  end: Date;
  events: EventRow[];
  calendarEvents: CalendarEventRow[];
  feriados?: { titulo: string; data: string; tipo: string }[];
}) {
  const [editEvent, setEditEvent] = useState<CalendarEventRow | null>(null);
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [newEventDate, setNewEventDate] = useState<string | null>(null);
  const days = eachDayOfInterval({ start, end });
  const firstDay = days[0].getDay();
  const padding = firstDay;
  const today = new Date();
  const monthContainsToday = isWithinInterval(today, { start, end });
  const todayWeekdayCol = today.getDay();

  function getEventsForDay(date: Date) {
    const d = format(date, "yyyy-MM-dd");
    return events.filter((e) => e.event_date === d);
  }

  function getCalendarEventsForDay(date: Date) {
    const d = format(date, "yyyy-MM-dd");
    return calendarEvents.filter(e => e.event_date === d);
  }

  function budgetEventStyle(status: string): CSSProperties {
    switch (status) {
      case "confirmado":
        return { backgroundColor: "#16a34a", color: "#fff" };
      case "contrato_enviado":
      case "contrato_gerado":
        return { backgroundColor: "#C4A882", color: "#1a1a1a" };
      case "orcamento":
        return {
          backgroundColor: "#ff6b2b22",
          color: "#ff6b2b",
          border: "1px solid #ff6b2b",
        };
      case "realizado":
        return { backgroundColor: "#7c3aed", color: "#fff" };
      case "cancelado":
        return { backgroundColor: "#fee2e2", color: "#991b1b" };
      case "aguardando_entrada":
        return { backgroundColor: "#ff6b2b33", color: "#5C3317", border: "1px solid #C4A882" };
      default:
        return { backgroundColor: "#f5f5f5", color: "#1a1a1a", border: "1px solid #e5e5e5" };
    }
  }

  return (
    <>
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="grid grid-cols-7 text-center text-sm text-foreground/70 border-b border-border">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d, i) => (
            <div
              key={d}
              className={`p-2 font-medium ${
                monthContainsToday && i === todayWeekdayCol ? "text-[#ff6b2b] font-semibold" : ""
              }`}
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 min-h-[400px]">
          {Array.from({ length: padding }, (_, i) => (
            <div key={`pad-${i}`} className="p-2 border-b border-r border-border min-h-[100px]" />
          ))}
          {days.map((day) => {
            const dayEvents = getEventsForDay(day);
            return (
              <div
                key={day.toISOString()}
                role="button"
                tabIndex={0}
                onClick={() => setNewEventDate(format(day, "yyyy-MM-dd"))}
                style={{ cursor: "pointer" }}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    setNewEventDate(format(day, "yyyy-MM-dd"));
                  }
                }}
                className={`p-2 border-b border-r border-border min-h-[100px] hover:bg-accent/5 cursor-pointer transition-colors ${
                  isSameMonth(day, start) ? "" : "bg-background/30"
                }`}
              >
                <span
                  className={`
                    inline-block w-7 h-7 rounded-full text-center leading-7 text-sm
                    ${isToday(day) ? "text-white font-semibold" : "text-foreground"}
                  `}
                  style={isToday(day) ? { backgroundColor: "#ff6b2b" } : undefined}
                >
                  {format(day, "d")}
                </span>
                <div className="mt-1 space-y-1">
                  {dayEvents.map((evt) => (
                    <Link
                      key={evt.id}
                      href={`/budget/${evt.id}/edit`}
                      onClick={(e) => e.stopPropagation()}
                      className="block text-xs rounded px-2 py-1.5 hover:opacity-90"
                      style={budgetEventStyle(evt.status)}
                      title={[
                        evt.budget_number || (evt.clients as { name: string } | null)?.name,
                        evt.event_time ? String(evt.event_time).slice(0, 5) : "",
                        evt.guests_count ? `${evt.guests_count} convidados` : "",
                        evt.event_address || "",
                        evt.sale_price ? `R$ ${Number(evt.sale_price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "",
                      ].filter(Boolean).join(" · ")}
                    >
                      <div className="font-medium truncate leading-tight">
                        {evt.event_time ? `${String(evt.event_time).slice(0, 5)} · ` : ""}
                        {(evt.clients as { name: string } | null)?.name || evt.budget_number || "Sem cliente"}
                      </div>
                      {evt.guests_count ? (
                        <div className="opacity-80 text-[10px] mt-0.5 truncate">{evt.guests_count} conv.</div>
                      ) : null}
                    </Link>
                  ))}
                  {(feriados ?? []).filter(f => f.data === format(day, "yyyy-MM-dd")).map(f => (
                    <div key={f.data + f.titulo}
                      className="text-xs rounded px-2 py-0.5 truncate mt-0.5 cursor-default"
                      style={{ backgroundColor: "#7c3aed22", color: "#7c3aed",
                        border: "1px solid #7c3aed50" }}
                      title={f.titulo}>
                      {f.titulo}
                    </div>
                  ))}
                  {getCalendarEventsForDay(day).map(evt => (
                    <div key={evt.id} className="relative group" onClick={(e) => e.stopPropagation()}>
                      <div
                        className="block text-xs rounded px-2 py-1 truncate mt-0.5 cursor-pointer hover:opacity-90"
                        style={evt.event_type === "lembrete"
                          ? {
                              backgroundColor: `${evt.color}22`,
                              color: evt.color,
                              border: `1px solid ${evt.color}`,
                            }
                          : { backgroundColor: evt.color, color: "#fff" }}
                        title={`${evt.title}${evt.event_time ? " · " + String(evt.event_time).slice(0,5) : ""}`}
                      >
                        {evt.event_type === "lembrete" ? "🔔 " : "📅 "}
                        {evt.title}{evt.event_time ? ` · ${String(evt.event_time).slice(0,5)}` : ""}
                      </div>
                      <div className="absolute top-0 right-0 hidden group-hover:flex gap-0.5 bg-black/70 rounded p-0.5">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setEditEvent(evt); }}
                          className="text-white text-xs px-1 hover:text-yellow-300" title="Editar">
                          ✏️
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setDeleteEventId(evt.id); }}
                          className="text-white text-xs px-1 hover:text-red-300" title="Excluir">
                          🗑
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal excluir */}
      {deleteEventId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => !deleting && setDeleteEventId(null)}>
          <div className="bg-surface border border-border rounded-xl shadow-xl max-w-sm w-full p-5"
            onClick={e => e.stopPropagation()}>
            <p className="text-foreground mb-4">Tem certeza que deseja excluir este evento?</p>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setDeleteEventId(null)}
                className="px-4 py-2 rounded-lg border border-border text-foreground">Cancelar</button>
              <button type="button" disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  const { createClient } = await import("@/lib/supabase/client");
                  const supabase = createClient();
                  await supabase.from("calendar_events").delete().eq("id", deleteEventId);
                  const { toast } = await import("sonner");
                  toast.success("Evento excluído!");
                  setDeleteEventId(null);
                  setDeleting(false);
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:opacity-90 disabled:opacity-50">
                {deleting ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar */}
      <CalendarEventEditModal event={editEvent} onClose={() => setEditEvent(null)} />

      <CalendarEventModal
        open={!!newEventDate}
        onClose={() => setNewEventDate(null)}
        defaultDate={newEventDate ?? undefined}
      />
    </>
  );
}
