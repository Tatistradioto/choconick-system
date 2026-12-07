import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; paymentId: string }> }
) {
  const { id, paymentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, user_id, payment_rest")
    .eq("id", id)
    .single();

  if (eventError || !event || event.user_id !== user.id) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  const { error: deleteError } = await supabase
    .from("event_payments")
    .delete()
    .eq("id", paymentId)
    .eq("event_id", id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  const { data: payments, error: paymentsError } = await supabase
    .from("event_payments")
    .select("value, payment_date")
    .eq("event_id", id);

  if (paymentsError) {
    return NextResponse.json({ error: paymentsError.message }, { status: 500 });
  }

  const partialTotal = (payments ?? []).reduce((acc, p) => acc + Number(p.value ?? 0), 0);
  const paymentRest = Number(event.payment_rest ?? 0);
  const isFullyPaid = paymentRest > 0 && partialTotal >= paymentRest;
  const latestPaymentDate = (payments ?? [])
    .map((p) => p.payment_date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1) ?? null;

  const { error: updateError } = await supabase
    .from("events")
    .update({
      rest_paid_partial: partialTotal,
      rest_paid: isFullyPaid,
      rest_paid_date: isFullyPaid ? latestPaymentDate : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    rest_paid_partial: partialTotal,
    fully_paid: isFullyPaid,
    rest_paid_date: isFullyPaid ? latestPaymentDate : null,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; paymentId: string }> }
) {
  const { id, paymentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, user_id, payment_rest")
    .eq("id", id)
    .single();

  if (eventError || !event || event.user_id !== user.id) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  let body: { value?: number; payment_date?: string | null; payment_method?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const value = Number(body.value);
  if (!Number.isFinite(value) || value < 0) {
    return NextResponse.json({ error: "Valor inválido" }, { status: 400 });
  }

  const { data: updated, error: updateError } = await supabase
    .from("event_payments")
    .update({
      value,
      payment_date: body.payment_date ?? null,
      payment_method: body.payment_method ?? "PIX",
    })
    .eq("id", paymentId)
    .eq("event_id", id)
    .select("id")
    .single();

  if (updateError || !updated) {
    return NextResponse.json({ error: updateError?.message || "Pagamento não encontrado" }, { status: 404 });
  }

  const { data: payments, error: paymentsError } = await supabase
    .from("event_payments")
    .select("value, payment_date")
    .eq("event_id", id);

  if (paymentsError) {
    return NextResponse.json({ error: paymentsError.message }, { status: 500 });
  }

  const partialTotal = (payments ?? []).reduce((acc, p) => acc + Number(p.value ?? 0), 0);
  const paymentRest = Number(event.payment_rest ?? 0);
  const isFullyPaid = paymentRest > 0 && partialTotal >= paymentRest;
  const latestPaymentDate = (payments ?? [])
    .map((p) => p.payment_date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1) ?? null;

  const { error: eventUpdateError } = await supabase
    .from("events")
    .update({
      rest_paid_partial: partialTotal,
      rest_paid: isFullyPaid,
      rest_paid_date: isFullyPaid ? latestPaymentDate : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (eventUpdateError) {
    return NextResponse.json({ error: eventUpdateError.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    rest_paid_partial: partialTotal,
    fully_paid: isFullyPaid,
    rest_paid_date: isFullyPaid ? latestPaymentDate : null,
  });
}
