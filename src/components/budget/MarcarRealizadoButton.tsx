"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export function MarcarRealizadoButton({ eventId }: { eventId: string }) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={async () => {
        const supabase = createClient();
        const { error } = await supabase
          .from("events")
          .update({ status: "realizado", updated_at: new Date().toISOString() })
          .eq("id", eventId);
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Evento marcado como realizado!");
        router.refresh();
      }}
      className="px-4 py-2 rounded-lg text-white font-medium"
      style={{ backgroundColor: "#7c3aed" }}
    >
      ⭐ Marcar como Realizado
    </button>
  );
}
