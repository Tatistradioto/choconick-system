"use client";
import { useEffect, useMemo, useState } from "react";
import { ShoppingCart, Printer } from "lucide-react";

type ItemCompra = {
  id: string;
  categoria: string;
  nome: string;
  quantidade: number;
  unidade: string;
  checked: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  clientName: string;
  eventDate: string | null;
  guestsCount: number;
  gramasFrutas: number;
  frutas: { id: string; name: string; calculatedKg: number; percentageMix: number }[];
  gramasChocolate: number;
  chocolateKg: number;
  descartaveis: { id: string; label: string; quantity: number; unit?: string; enabled: boolean }[];
  outros: { id: string; label: string; quantity: number; unit?: string; enabled: boolean }[];
};

export function ListaComprasModal({
  open, onClose, clientName, eventDate, guestsCount,
  gramasFrutas, frutas, gramasChocolate, chocolateKg,
  descartaveis, outros,
}: Props) {
  const [localGuests, setLocalGuests] = useState(guestsCount);
  const [localGramasFrutas, setLocalGramasFrutas] = useState(gramasFrutas);

  const formatDate = (d: string | null) => {
    if (!d) return "—";
    const [y, m, day] = d.slice(0, 10).split("-");
    return `${day}/${m}/${y}`;
  };

  const computedItems = useMemo((): ItemCompra[] => {
    const items: ItemCompra[] = [];
    const totalKgFrutas = (localGramasFrutas * localGuests) / 1000;

    frutas.filter(f => f.percentageMix > 0).forEach(f => {
      const kg = (f.percentageMix / 100) * totalKgFrutas;
      items.push({
        id: f.id, categoria: "🍓 Frutas",
        nome: f.name,
        quantidade: Math.ceil(kg * 10) / 10,
        unidade: "kg", checked: false,
      });
    });

    const localChocolateKg = (gramasChocolate * localGuests) / 1000;
    items.push({
      id: "chocolate", categoria: "🍫 Chocolate",
      nome: "Chocolate Preto",
      quantidade: Math.ceil(localChocolateKg * 10) / 10,
      unidade: "kg", checked: false,
    });

    descartaveis.filter(d => d.enabled && d.quantity > 0).forEach(d => {
      items.push({
        id: d.id, categoria: "🥄 Descartáveis",
        nome: d.label,
        quantidade: d.quantity,
        unidade: d.unit || "un", checked: false,
      });
    });
    outros.filter(o => o.enabled && o.quantity > 0).forEach(o => {
      items.push({
        id: o.id, categoria: "🛒 Outros",
        nome: o.label,
        quantidade: o.quantity,
        unidade: outros.find(x => x.id === o.id)?.unit || "un", checked: false,
      });
    });

    return items;
  }, [localGuests, localGramasFrutas, frutas, gramasChocolate, descartaveis, outros]);

  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [editedQtys, setEditedQtys] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) {
      setCheckedIds(new Set());
      setEditedQtys({});
      setLocalGuests(guestsCount);
      setLocalGramasFrutas(gramasFrutas);
    }
  }, [open, guestsCount, gramasFrutas]);

  if (!open) return null;

  function getQty(item: ItemCompra) {
    return editedQtys[item.id] ?? item.quantidade;
  }
  function toggleCheck(id: string) {
    setCheckedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  function updateQty(id: string, qty: number) {
    setEditedQtys(prev => ({ ...prev, [id]: qty }));
  }

  const categorias = [...new Set(computedItems.map(i => i.categoria))];
  const totalChecked = computedItems.filter(i => checkedIds.has(i.id)).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}>
      <div className="bg-surface border border-border rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" style={{ color: "#ff6b2b" }} />
            <h3 className="text-lg font-semibold text-foreground">Lista de Compras</h3>
          </div>
          <button onClick={onClose}
            className="text-foreground/60 hover:text-foreground text-xl p-1">×</button>
        </div>

        <div className="px-4 py-3 border-b border-border bg-background/50">
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-foreground/60">👤</span>
              <strong className="text-foreground">{clientName || "—"}</strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-foreground/60">📅</span>
              <strong className="text-foreground">{formatDate(eventDate)}</strong>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 mt-2">
            <div className="flex items-center gap-2">
              <label className="text-xs text-foreground/60">👥 Convidados:</label>
              <input
                type="number" min={1} value={localGuests}
                onChange={e => setLocalGuests(parseInt(e.target.value) || 1)}
                className="w-20 px-2 py-1 rounded border border-border bg-surface 
                text-foreground text-center text-sm font-mono"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-foreground/60">🍓 g frutas/pessoa:</label>
              <input
                type="number" min={1} value={localGramasFrutas}
                onChange={e => setLocalGramasFrutas(parseInt(e.target.value) || 200)}
                className="w-20 px-2 py-1 rounded border border-border bg-surface 
                text-foreground text-center text-sm font-mono"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-foreground/60">🍫 g choc/pessoa:</label>
              <strong className="text-sm text-foreground">{gramasChocolate}g</strong>
            </div>
          </div>
          <div className="mt-2 text-xs text-foreground/50">
            ⚠️ Alterações aqui não afetam o orçamento
          </div>
        </div>

        {/* Progresso */}
        <div className="px-4 py-2 border-b border-border">
          <div className="flex items-center justify-between text-xs text-foreground/60 mb-1">
            <span>{totalChecked} de {computedItems.length} itens comprados</span>
            <span>{Math.round((totalChecked / computedItems.length) * 100) || 0}%</span>
          </div>
          <div className="w-full bg-border rounded-full h-1.5">
            <div className="h-1.5 rounded-full transition-all"
              style={{
                width: `${Math.round((totalChecked / computedItems.length) * 100) || 0}%`,
                backgroundColor: "#ff6b2b"
              }} />
          </div>
        </div>

        {/* Lista */}
        <div className="overflow-y-auto flex-1 p-4 space-y-4">
          {categorias.map(cat => (
            <div key={cat}>
              <h4 className="text-xs font-semibold text-foreground/50 uppercase tracking-wider mb-2">
                {cat}
              </h4>
              <div className="space-y-1">
                {computedItems.filter(i => i.categoria === cat).map(item => (
                  <div key={item.id}
                    className={`flex items-center gap-3 p-2 rounded-lg border transition-colors ${
                      checkedIds.has(item.id)
                        ? "bg-green-500/10 border-green-500/30"
                        : "bg-background border-border"
                    }`}>
                    <input type="checkbox" checked={checkedIds.has(item.id)}
                      onChange={() => toggleCheck(item.id)}
                      className="rounded" style={{ accentColor: "#ff6b2b" }} />
                    <span className={`flex-1 text-sm ${checkedIds.has(item.id) ? "line-through text-foreground/40" : "text-foreground"}`}>
                      {item.nome}
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={getQty(item)}
                        onChange={e => updateQty(item.id, parseFloat(e.target.value) || 0)}
                        className="w-16 px-2 py-1 rounded border border-border bg-surface text-foreground text-right text-sm font-mono"
                      />
                      <span className="text-xs text-foreground/50 w-8">{item.unidade}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border flex gap-2">
          <button type="button"
            onClick={async () => {
              const categorias = [...new Set(computedItems.map(i => i.categoria))];

              const texto = [
                "🛒 LISTA DE COMPRAS — CHOCONICK FONDUE",
                `👤 ${clientName} | 📅 ${formatDate(eventDate)} | 👥 ${localGuests} pessoas`,
                "",
                ...categorias.flatMap(cat => {
                  const itensDaCategoria = computedItems
                    .filter(i => i.categoria === cat && !checkedIds.has(i.id));
                  if (itensDaCategoria.length === 0) return [];
                  return [
                    cat,
                    ...itensDaCategoria.map(i => `⬜ ${i.nome}: ${getQty(i)} ${i.unidade}`),
                    "",
                  ];
                }),
              ].join("\n");

              await navigator.clipboard.writeText(texto);
              const { toast } = await import("sonner");
              toast.success("Lista copiada!");
            }}
            className="flex-1 py-2.5 rounded-lg font-medium text-sm hover:opacity-90"
            style={{ backgroundColor: "#5C3317", color: "#F5E6D3" }}>
            📋 Copiar Lista
          </button>
          <button type="button" onClick={onClose}
            className="px-4 py-2.5 rounded-lg font-medium text-sm hover:opacity-90"
            style={{ backgroundColor: "#C4A882", color: "#1a1a1a" }}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

