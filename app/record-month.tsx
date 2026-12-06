"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

export function createdMonth(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 7);
}

export function useCurrentMonth() {
  const [month, setMonth] = useState(() => createdMonth(Date.now()));
  useEffect(() => {
    const refresh = () => setMonth(createdMonth(Date.now()));
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return month;
}

export function RecordMonthFilter({ month, currentMonth, onChange }: {
  month: string;
  currentMonth: string;
  onChange: (month: string | null) => void;
}) {
  function moveMonth(offset: number) {
    if (!month) return;
    const date = new Date(`${month}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    const nextMonth = createdMonth(date.getTime());
    if (/^(?!0000)\d{4}-\d{2}$/.test(nextMonth)) onChange(nextMonth);
  }

  return <div className="record-period" aria-label="Record period" role="group">
    <div className="record-period-picker">
      <span className="record-period-icon" aria-hidden="true"><CalendarDays size={20}/></span>
      <label className="record-period-field">
        <span>Record month</span>
        <input type="month" min="0001-01" max="9999-12" value={month} onChange={event => {
          if (event.target.validity.valid) onChange(event.target.value || null);
        }}/>
      </label>
      <div className="record-period-arrows">
        <button type="button" aria-label="Previous month" disabled={!month || month === "0001-01"} onClick={() => moveMonth(-1)}><ChevronLeft size={17}/></button>
        <button type="button" aria-label="Next month" disabled={!month || month === "9999-12"} onClick={() => moveMonth(1)}><ChevronRight size={17}/></button>
      </div>
    </div>
    <div className="record-period-shortcuts">
      <button type="button" aria-pressed={month === currentMonth} onClick={() => onChange(null)}>This month</button>
      <button type="button" aria-pressed={!month} onClick={() => onChange("")}>All time</button>
    </div>
  </div>;
}
