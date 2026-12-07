import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { EventStatus } from "@/types/database";

const VALID_STATUSES: EventStatus[] = ["orcamento", "contrato_enviado", "contrato_gerado", "aguardando_entrada", "confirmado", "realizado", "cancelado"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { data: event } = await supabase.from("events").select("id, user_id").eq("id", id).single();
  if (!event || event.user_id !== user.id) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  let body: {
    status?: string;
    entry_paid?: boolean;
    rest_paid?: boolean;
    payment_entry?: number;
    payment_rest?: number;
    entry_paid_date?: string;
    rest_paid_date?: string;
    payment_date?: string;
    payment_method?: string;
    rest_paid_partial?: number; // novo
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }
  const status = body.status;
  const entryPaid = body.entry_paid;
  const restPaid = body.rest_paid;

  if (entryPaid === true) {
    // Buscar dados completos do evento
    const { data: eventData } = await supabase
      .from("events")
      .select("event_date, event_time, event_address, guests_count, sale_price, budget_number, client_id")
      .eq("id", id)
      .single();

    const { error } = await supabase
      .from("events")
      .update({
        entry_paid: true,
        status: "confirmado",
        payment_entry: body.payment_entry ?? undefined,
        entry_paid_date: body.entry_paid_date ?? new Date().toISOString().slice(0, 10),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log para debug
    console.log("Evento confirmado e visível na agenda:", eventData);

    return NextResponse.json({ ok: true, confirmed: true, event: eventData });
  }

  if (body.rest_paid_partial !== undefined) {
    // Busca o valor atual já pago parcialmente
    const { data: currentEvent } = await supabase
      .from("events")
      .select("rest_paid_partial, payment_rest")
      .eq("id", id)
      .single();

    const currentPartial = Number(currentEvent?.rest_paid_partial ?? 0);
    const newPartial = currentPartial + Number(body.rest_paid_partial);
    const paymentRest = Number(currentEvent?.payment_rest ?? 0);

    // Se o total parcial >= restante total, marca como pago
    const isFullyPaid = newPartial >= paymentRest;

    const paymentDate = body.payment_date ?? body.rest_paid_date ?? new Date().toISOString().slice(0, 10);

    const { error } = await supabase
      .from("events")
      .update({
        rest_paid_partial: newPartial,
        rest_paid: isFullyPaid,
        rest_paid_date: isFullyPaid
          ? paymentDate
          : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { error: paymentError } = await supabase.from("event_payments").insert({
      event_id: id,
      value: Number(body.rest_paid_partial),
      payment_date: paymentDate,
      payment_method: body.payment_method ?? "PIX",
      type: "adiantamento",
    });
    if (paymentError) {
      return NextResponse.json({ error: paymentError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      fully_paid: isFullyPaid,
      rest_paid_partial: newPartial,
      rest_paid_date: isFullyPaid ? paymentDate : null,
    });
  }

  if (restPaid === true) {
    const { error } = await supabase
      .from("events")
      .update({
        rest_paid: true,
        payment_rest: body.payment_rest ?? undefined,
        rest_paid_date: body.rest_paid_date ?? new Date().toISOString().slice(0, 10),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (!status || !VALID_STATUSES.includes(status as EventStatus)) {
    return NextResponse.json({ error: "Status inválido" }, { status: 400 });
  }

  const { error } = await supabase
    .from("events")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { data: event } = await supabase.from("events").select("id, user_id").eq("id", id).single();
  if (!event || event.user_id !== user.id) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  await supabase.from("event_items").delete().eq("event_id", id);
  await supabase.from("contracts").delete().eq("event_id", id);
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
