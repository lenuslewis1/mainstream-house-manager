"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "radix-ui";

const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, index, 1))),
);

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

export function RecordMonthFilter({ month, currentMonth, onChange, customPeriod = false }: {
  month: string;
  currentMonth: string;
  onChange: (month: string | null) => void;
  customPeriod?: boolean;
}) {
  const [draftYear, setDraftYear] = useState<string | null>(null);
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
      <div className="record-period-field">
        <span>Record month</span>
        <div className="record-month-controls">
          <Select.Root value={month ? month.slice(5) : ""} onValueChange={value => onChange(`${(month || currentMonth).slice(0,4)}-${value}`)}>
            <Select.Trigger className="record-month-trigger" aria-label="Record month">
              <Select.Value placeholder={customPeriod ? "Custom dates" : "All months"}/>
              <Select.Icon><ChevronDown size={15}/></Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="record-month-menu" position="popper" sideOffset={8} align="start">
                <Select.Viewport className="record-month-options">
                  {monthNames.map((name,index)=><Select.Item className="record-month-option" key={name} value={String(index+1).padStart(2,"0")}><Select.ItemText>{name}</Select.ItemText></Select.Item>)}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
          <input className="record-month-year" aria-label="Record year" type="number" min="1" max="9999" value={draftYear ?? (month || currentMonth).slice(0,4)}
            onBlur={() => setDraftYear(null)}
            onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
            onChange={event => {
            const year=event.target.value;
            setDraftYear(year);
            if (/^\d{4}$/.test(year) && event.target.validity.valid) onChange(`${year}-${(month || currentMonth).slice(5)}`);
          }}/>
        </div>
      </div>
      <div className="record-period-arrows">
        <button type="button" aria-label="Previous month" disabled={!month || month === "0001-01"} onClick={() => moveMonth(-1)}><ChevronLeft size={17}/></button>
        <button type="button" aria-label="Next month" disabled={!month || month === "9999-12"} onClick={() => moveMonth(1)}><ChevronRight size={17}/></button>
      </div>
    </div>
    <div className="record-period-shortcuts">
      <button type="button" aria-pressed={month === currentMonth} onClick={() => onChange(null)}>This month</button>
      <button type="button" aria-pressed={!month && !customPeriod} onClick={() => onChange("")}>All time</button>
    </div>
  </div>;
}
