export const STATUS_LABEL: Record<string, string> = {
  orcamento: "🟡 Orçamento",
  contrato_enviado: "🔵 Contrato enviado",
  contrato_gerado: "🔵 Contrato enviado",
  aguardando_entrada: "🟠 Aguardando entrada",
  confirmado: "🟢 Confirmado",
  realizado: "⭐ Evento realizado",
  cancelado: "🔴 Cancelado",
};

export const STATUS_COLOR_CLASS: Record<string, string> = {
  orcamento: "bg-yellow-400/20 text-yellow-700 border-yellow-400/50",
  contrato_enviado: "bg-blue-500/20 text-blue-700 border-blue-500/50",
  contrato_gerado: "bg-blue-500/20 text-blue-700 border-blue-500/50",
  aguardando_entrada: "bg-orange-500/20 text-orange-700 border-orange-500/50",
  confirmado: "bg-green-500/20 text-green-700 border-green-500/50",
  realizado: "bg-purple-500/20 text-purple-700 border-purple-500/50",
  cancelado: "bg-red-500/20 text-red-700 border-red-500/50",
};
