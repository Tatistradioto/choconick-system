import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { data: event } = await supabase
    .from("events")
    .select("id, user_id")
    .eq("id", id)
    .single();

  if (!event || event.user_id !== user.id) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("event_payments")
    .select("id, value, payment_date, payment_method, created_at")
    .eq("event_id", id)
    .order("payment_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ payments: data ?? [] });
}
