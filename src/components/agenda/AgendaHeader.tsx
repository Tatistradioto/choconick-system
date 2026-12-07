"use client";
import { useState } from "react";
import { CalendarEventModal } from "./CalendarEventModal";

export function AgendaAddButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full py-3 rounded-2xl font-semibold text-sm shadow-md hover:shadow-lg flex items-center justify-center gap-2"
        style={{ backgroundColor: "#ff6b2b", color: "#fff" }}
      >
        + Criar
      </button>
      <CalendarEventModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
