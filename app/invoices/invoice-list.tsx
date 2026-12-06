"use client";

import { RecordMonthFilter, useCurrentMonth } from "../record-month";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { invoiceNumber, invoiceTotal, parseInvoiceLines, type InvoiceRecord } from "../../lib/invoice";
import { money } from "../../lib/finance";

export default function InvoiceList() {
  const currentMonth = useCurrentMonth();
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const recordMonth = selectedMonth ?? currentMonth;
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/invoices?month=${encodeURIComponent(recordMonth)}`, { cache: "no-store", signal });
      const data = await response.json() as { invoices?: InvoiceRecord[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load invoices.");
      if (!signal?.aborted) setInvoices(data.invoices || []);
    } catch (cause) { if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Could not load invoices."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [recordMonth]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  async function create() {
    setCreating(true); setError("");
    try {
      const response = await fetch("/api/invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await response.json() as { id?: number; error?: string };
      if (!response.ok || !data.id) throw new Error(data.error || "Could not create invoice.");
      window.location.assign(`/invoices/${data.id}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create invoice."); setCreating(false); }
  }
  const visible = invoices.filter(invoice => !recordMonth || invoice.issue_date.startsWith(recordMonth));
  return <main className="invoice-page">
    <header className="invoice-toolbar"><a href="/"><ArrowLeft size={17}/> Back to workspace</a><button type="button" className="invoice-print-button" disabled={creating} onClick={() => void create()}><Plus size={16}/>{creating ? "Creating…" : "New invoice"}</button></header>
    <section className="invoice-library">
      <p className="invoice-library-eyebrow">MAINSTREAM HOUSE / BILLING</p><h1>Invoices</h1><p>Create an invoice directly, or open one created from an order.</p>
      <RecordMonthFilter month={recordMonth} currentMonth={currentMonth} onChange={setSelectedMonth}/>
      {error && <div role="alert" className="invoice-error">{error} <button onClick={() => void load()}>Retry</button></div>}
      {loading ? <p role="status">Loading invoices…</p> : visible.length === 0 ? <div className="invoice-library-empty"><h2>No invoices in this period</h2><p>You can create your first invoice without attaching an order.</p><button className="invoice-print-button" disabled={creating} onClick={() => void create()}><Plus size={16}/> New invoice</button></div> : <>
        <div className="invoice-library-rows">{visible.map(invoice => <a className="invoice-library-row" href={`/invoices/${invoice.id}`} key={invoice.id}>
          <div><strong>{invoice.bill_to_name || "Untitled invoice"}</strong><span>{invoiceNumber(invoice)} · {invoice.order_id ? "Order attached" : "Standalone"}{!invoice.bill_to_name || !parseInvoiceLines(invoice.line_items) ? " · Draft" : ""}</span></div>
          <div><strong>{money(invoiceTotal(invoice.line_items), invoice.currency)}</strong><span>Due {invoice.due_date}</span></div><ArrowRight size={18}/>
        </a>)}</div><p className="invoice-library-note">Showing {visible.length} invoices for this period, up to 200.</p>
      </>}
    </section>
  </main>;
}
