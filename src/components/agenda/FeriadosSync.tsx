"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

function calcularPascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

function addDias(data: Date, dias: number): Date {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function gerarFeriados(ano: number) {
  const pascoa = calcularPascoa(ano);
  return [
    { titulo: "🎉 Ano Novo", data: `${ano}-01-01`, tipo: "nacional" },
    { titulo: "🥁 Carnaval (Segunda)", data: toISO(addDias(pascoa, -48)), tipo: "nacional" },
    { titulo: "🥁 Carnaval (Terça)", data: toISO(addDias(pascoa, -47)), tipo: "nacional" },
    { titulo: "✝️ Quarta de Cinzas", data: toISO(addDias(pascoa, -46)), tipo: "nacional" },
    { titulo: "✝️ Sexta-Feira Santa", data: toISO(addDias(pascoa, -2)), tipo: "nacional" },
    { titulo: "✝️ Páscoa", data: toISO(pascoa), tipo: "nacional" },
    { titulo: "👷 Dia do Trabalho", data: `${ano}-05-01`, tipo: "nacional" },
    { titulo: "✝️ Corpus Christi", data: toISO(addDias(pascoa, 60)), tipo: "nacional" },
    { titulo: "🇧🇷 Independência do Brasil", data: `${ano}-09-07`, tipo: "nacional" },
    { titulo: "👼 Nossa Sra. Aparecida", data: `${ano}-10-12`, tipo: "nacional" },
    { titulo: "🕯️ Finados", data: `${ano}-11-02`, tipo: "nacional" },
    { titulo: "🇧🇷 Proclamação da República", data: `${ano}-11-15`, tipo: "nacional" },
    { titulo: "🎄 Natal", data: `${ano}-12-25`, tipo: "nacional" },
    { titulo: "🏛️ Aniversário de Goiânia", data: `${ano}-10-24`, tipo: "goias" },
    { titulo: "🏛️ Aniversário de Goiás", data: `${ano}-07-26`, tipo: "goias" },
  ];
}

export function FeriadosSync() {
  const [loading, setLoading] = useState(false);
  const [ano, setAno] = useState(new Date().getFullYear());

  async function sincronizar() {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error("Faça login"); setLoading(false); return; }
      await supabase.from("feriados").delete().eq("user_id", user.id).eq("ano", ano);
      const feriados = gerarFeriados(ano);
      const inserts = feriados.map(f => ({
        user_id: user.id,
        titulo: f.titulo,
        data: f.data,
        tipo: f.tipo,
        ano,
      }));
      const { error } = await supabase.from("feriados").insert(inserts);
      if (error) throw error;
      toast.success(`${feriados.length} feriados de ${ano} sincronizados!`);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao sincronizar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2 mt-3 px-1">
      <select
        value={ano}
        onChange={e => setAno(parseInt(e.target.value))}
        className="text-xs px-2 py-1 rounded border border-border bg-background text-foreground"
      >
        {[2025, 2026, 2027, 2028].map(a => (
          <option key={a} value={a}>{a}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={sincronizar}
        disabled={loading}
        className="text-xs px-3 py-1 rounded-lg font-medium hover:opacity-90 disabled:opacity-50"
        style={{ backgroundColor: "#ff6b2b22", color: "#ff6b2b", border: "1px solid #ff6b2b" }}
      >
        {loading ? "Sincronizando..." : "🗓️ Sincronizar feriados"}
      </button>
    </div>
  );
}

