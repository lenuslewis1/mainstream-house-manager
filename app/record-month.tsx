"use client";

import { useEffect, useState } from "react";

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

export function RecordMonthFilter({ month, onChange }: { month: string; onChange: (month: string | null) => void }) {
  return <div className="fin-filters" aria-label="Record period" role="group">
    <label>Record month<input type="month" value={month} onChange={event => onChange(event.target.value || null)}/></label>
    <button type="button" className="outline-button" onClick={() => onChange(null)}>This month</button>
    <button type="button" className="outline-button" aria-pressed={!month} onClick={() => onChange("")}>All time</button>
  </div>;
}
