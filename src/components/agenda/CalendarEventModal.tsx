"use client";
import { useState } from "react";
import { addDays, addWeeks, addMonths, addYears, format } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type Props = {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
};

export function CalendarEventModal({ open, onClose, defaultDate }: Props) {
  const router = useRouter();
  const [eventType, setEventType] = useState<"evento" | "lembrete">("evento");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(defaultDate || new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const [saving, setSaving] = useState(false);
  const [recorrencia, setRecorrencia] = useState<"nunca" | "dia" | "semana" | "mes" | "ano">("nunca");
  const [terminaEm, setTerminaEm] = useState<"nunca" | "em" | "apos">("nunca");
  const [terminaData, setTerminaData] = useState("");
  const [terminaApos, setTerminaApos] = useState(30);
  const [repetirCada, setRepetirCada] = useState(1);
  const [showRecorrencia, setShowRecorrencia] = useState(false);
  const [bloqueiaData, setBloqueiaData] = useState(false);

  if (!open) return null;

  const colors = [
    { value: "#3b82f6", label: "Azul" },
    { value: "#ff6b2b", label: "Laranja" },
    { value: "#f59e0b", label: "Amarelo" },
    { value: "#10b981", label: "Verde" },
    { value: "#C4A882", label: "Bege" },
    { value: "#9ca3af", label: "Cinza" },
    { value: "#5C3317", label: "Marrom" },
  ];

  function calcDatas(): string[] {
    const datas: string[] = [eventDate];
    let atual = new Date(eventDate + "T12:00:00");
    const max = terminaEm === "apos" ? terminaApos : 52;

    for (let i = 1; i < max; i++) {
      if (recorrencia === "dia") atual = addDays(atual, repetirCada);
      else if (recorrencia === "semana") atual = addWeeks(atual, repetirCada);
      else if (recorrencia === "mes") atual = addMonths(atual, repetirCada);
      else if (recorrencia === "ano") atual = addYears(atual, repetirCada);

      const dataStr = format(atual, "yyyy-MM-dd");

      if (terminaEm === "em" && terminaData && dataStr > terminaData) break;
      datas.push(dataStr);
    }
    return datas;
  }

  async function handleSave() {
    if (!title.trim()) { toast.error("Informe o título do evento"); return; }
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Não autorizado"); setSaving(false); return; }

    if (recorrencia !== "nunca") {
      const grupoId = crypto.randomUUID();
      const datas = calcDatas();
      const inserts = datas.map((d) => ({
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        event_date: d,
        event_time: eventTime || null,
        color,
        event_type: eventType,
        recorrencia,
        recorrencia_grupo: grupoId,
        bloqueia_data: bloqueiaData,
      }));
      const { error } = await supabase.from("calendar_events").insert(inserts);
      if (error) { toast.error(error.message); setSaving(false); return; }
    } else {
      const { error } = await supabase.from("calendar_events").insert({
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        event_date: eventDate,
        event_time: eventTime || null,
        color,
        event_type: eventType,
        recorrencia: "nunca",
        recorrencia_grupo: null,
        bloqueia_data: bloqueiaData,
      });
      if (error) { toast.error(error.message); setSaving(false); return; }
    }

    toast.success("Evento adicionado na agenda!");
    setTitle(""); setDescription(""); setEventTime("");
    setRecorrencia("nunca"); setShowRecorrencia(false);
    onClose();
    router.refresh();
    setSaving(false);
  }

  function openRecorrenciaPanel() {
    if (recorrencia === "nunca") setRecorrencia("dia");
    setShowRecorrencia(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-surface border border-border rounded-xl shadow-xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
        {showRecorrencia ? (
          <div style={{ border: "0.5px solid var(--color-border-tertiary, #e5e5e5)",
            borderRadius: "var(--border-radius-lg, 12px)", padding: "1rem",
            background: "var(--color-background-secondary, var(--background))" }}>

            <p style={{ fontSize: "14px", fontWeight: 500, marginBottom: "1rem" }}>
              Recorrência personalizada
            </p>

            <div style={{ display: "flex", alignItems: "center",
              gap: "10px", marginBottom: "1rem" }}>
              <span style={{ fontSize: "13px", color: "var(--color-text-secondary, #666)",
                whiteSpace: "nowrap" }}>Repetir a cada:</span>
              <input type="number" min={1} value={repetirCada}
                onChange={e => setRepetirCada(parseInt(e.target.value, 10) || 1)}
                style={{ width: "56px", textAlign: "center" }} />
              <select value={recorrencia === "nunca" ? "dia" : recorrencia}
                onChange={e => setRecorrencia(e.target.value as "dia" | "semana" | "mes" | "ano")}
                style={{ flex: 1 }}>
                <option value="dia">dia</option>
                <option value="semana">semana</option>
                <option value="mes">mês</option>
                <option value="ano">ano</option>
              </select>
            </div>

            <p style={{ fontSize: "13px", color: "var(--color-text-secondary, #666)",
              marginBottom: "0.75rem" }}>Termina em</p>

            <div style={{ display: "flex", flexDirection: "column",
              gap: "10px", marginBottom: "1rem" }}>
              {[
                { value: "nunca", label: "Nunca" },
                { value: "em", label: "Em" },
                { value: "apos", label: "Após" },
              ].map(opt => (
                <label key={opt.value} style={{ display: "flex",
                  alignItems: "center", gap: "10px", cursor: "pointer" }}>
                  <input type="radio" name="termina"
                    checked={terminaEm === opt.value}
                    onChange={() => setTerminaEm(opt.value as "nunca" | "em" | "apos")}
                    style={{ accentColor: "#ff6b2b" }} />
                  <span style={{ fontSize: "14px" }}>{opt.label}</span>
                  {opt.value === "em" && terminaEm === "em" && (
                    <input type="date" value={terminaData}
                      onChange={e => setTerminaData(e.target.value)}
                      style={{ flex: 1, fontSize: "13px" }} />
                  )}
                  {opt.value === "apos" && terminaEm === "apos" && (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input type="number" min={1} value={terminaApos}
                        onChange={e => setTerminaApos(parseInt(e.target.value, 10) || 1)}
                        style={{ width: "56px", textAlign: "center", fontSize: "13px" }} />
                      <span style={{ fontSize: "13px",
                        color: "var(--color-text-secondary, #666)" }}>ocorrências</span>
                    </div>
                  )}
                </label>
              ))}
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button type="button"
                onClick={() => { setRecorrencia("nunca"); setShowRecorrencia(false); }}>
                Cancelar
              </button>
              <button type="button"
                onClick={() => setShowRecorrencia(false)}
                style={{ background: "#ff6b2b", color: "#fff", border: "none",
                  borderRadius: "var(--border-radius-md, 8px)", padding: "8px 20px",
                  fontSize: "13px", fontWeight: 500, cursor: "pointer" }}>
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => setEventType("evento")}
                className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={eventType === "evento"
                  ? { backgroundColor: "#ff6b2b", color: "#fff", borderColor: "#ff6b2b" }
                  : { borderColor: "#e5e5e5", color: "#666" }}
              >
                📅 Evento
              </button>
              <button
                type="button"
                onClick={() => setEventType("lembrete")}
                className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={eventType === "lembrete"
                  ? { backgroundColor: "#f59e0b", color: "#fff", borderColor: "#f59e0b" }
                  : { borderColor: "#e5e5e5", color: "#666" }}
              >
                🔔 Lembrete
              </button>
            </div>
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">
                <span style={{ color: "#ff6b2b" }}>+</span> Novo Evento Avulso
              </h3>
              <button onClick={onClose} className="text-foreground/40 hover:text-foreground text-xl">×</button>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground/80 mb-1">Título *</label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                placeholder="Ex: Reunião com fornecedor, Entrega de mercadoria..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">Data</label>
                <input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1">Horário</label>
                <input type="time" value={eventTime} onChange={e => setEventTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground" />
              </div>
            </div>
            <button
              type="button"
              onClick={openRecorrenciaPanel}
              style={{ background: "none", border: "none", fontSize: "13px",
                color: recorrencia === "nunca" ? "var(--color-text-secondary, #888)" : "#ff6b2b",
                cursor: "pointer", padding: "4px 0", display: "flex",
                alignItems: "center", gap: "6px" }}
            >
              <span style={{ fontSize: "14px" }}>🔁</span>
              <span>
                {recorrencia === "nunca"
                  ? "Não se repete"
                  : `Repete a cada ${repetirCada} ${recorrencia}`}
              </span>
              <span style={{ fontSize: "11px" }}>▾</span>
            </button>
            <div>
              <label className="block text-sm font-medium text-foreground/80 mb-1">Descrição (opcional)</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground resize-none"
                placeholder="Detalhes do evento..." />
            </div>
            <div className="flex items-center gap-3 py-1">
              <input
                type="checkbox"
                id="bloqueia-data"
                checked={bloqueiaData}
                onChange={e => setBloqueiaData(e.target.checked)}
                style={{ accentColor: "#ff6b2b", width: "16px", height: "16px" }}
              />
              <label htmlFor="bloqueia-data" className="text-sm text-foreground cursor-pointer">
                🚫 Bloquear esta data para novos orçamentos
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground/80 mb-2">Cor</label>
              <div className="flex gap-2">
                {colors.map(c => (
                  <button key={c.value} type="button" onClick={() => setColor(c.value)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform ${
                      color === c.value ? "border-foreground scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label} />
                ))}
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={onClose}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-background">Cancelar</button>
              <button type="button" onClick={handleSave} disabled={saving || !title.trim()}
                className="px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 text-white"
                style={{ backgroundColor: "#5C3317" }}>
                {saving ? "Salvando..." : "Salvar evento"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
