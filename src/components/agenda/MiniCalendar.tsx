"use client";
import { useState, useEffect } from "react";
import { format, eachDayOfInterval, startOfMonth, endOfMonth,
         startOfWeek, endOfWeek, isToday, isSameMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useRouter } from "next/navigation";

export function MiniCalendar({ currentPeriod }: { currentPeriod: string }) {
  const router = useRouter();
  const [y, m] = currentPeriod.split("-").map(Number);
  const [miniYear, setMiniYear] = useState(y);
  const [miniMonth, setMiniMonth] = useState(m);

  useEffect(() => {
    const [ny, nm] = currentPeriod.split("-").map(Number);
    setMiniYear(ny);
    setMiniMonth(nm);
  }, [currentPeriod]);

  const firstDay = startOfMonth(new Date(miniYear, miniMonth - 1));
  const lastDay = endOfMonth(firstDay);
  const start = startOfWeek(firstDay, { weekStartsOn: 1 });
  const end = endOfWeek(lastDay, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start, end });

  const monthLabel = format(firstDay, "MMMM yyyy", { locale: ptBR });

  function prevMonth() {
    if (miniMonth === 1) { setMiniMonth(12); setMiniYear(y => y - 1); }
    else setMiniMonth(m => m - 1);
  }
  function nextMonth() {
    if (miniMonth === 12) { setMiniMonth(1); setMiniYear(y => y + 1); }
    else setMiniMonth(m => m + 1);
  }
  function goToMonth(date: Date) {
    const period = format(date, "yyyy-MM");
    router.push(`/agenda?month=${period}`);
  }

  return (
    <div className="w-56 shrink-0">
      <div className="bg-surface border border-border rounded-xl p-3">
        <div className="flex items-center justify-between mb-2">
          <button onClick={prevMonth}
            className="p-1 rounded hover:bg-border text-foreground/60 hover:text-foreground">
            ←
          </button>
          <span className="text-xs font-semibold text-foreground capitalize">
            {monthLabel}
          </span>
          <button onClick={nextMonth}
            className="p-1 rounded hover:bg-border text-foreground/60 hover:text-foreground">
            →
          </button>
        </div>
        <div className="grid grid-cols-7 text-center mb-1">
          {["S","T","Q","Q","S","S","D"].map((d, i) => (
            <div key={i} className="text-[10px] text-foreground/40 font-medium py-0.5">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 text-center gap-y-0.5">
          {days.map((day) => {
            const isCurrentMonth = isSameMonth(day, firstDay);
            return (
              <button
                key={day.toISOString()}
                onClick={() => goToMonth(day)}
                className={`
                  text-[11px] w-6 h-6 mx-auto rounded-full flex items-center
                  justify-center transition-colors cursor-pointer
                  ${!isCurrentMonth ? "text-foreground/20" : "text-foreground hover:bg-[#ff6b2b20]"}
                  ${isToday(day) ? "font-bold" : ""}
                `}
                style={isToday(day) ? { backgroundColor: "#ff6b2b", color: "#fff" } : undefined}
              >
                {format(day, "d")}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
