"use client";
import { stageLabel } from "../lib/order-stages";
import TopScrollArea from "./top-scroll-area";
import { useEffect, useState } from "react";
import { ArrowRight, Download, Plus, Printer, Pencil } from "lucide-react";
import { cents, money, totals, withOrderExpenses } from "../lib/finance";
import { csvText, financeCategories, inPeriod, orderBalances, recordDate, type ReportRecord } from "../lib/finance-reports";
import { AlertMessage } from "./site-alert";
import PomaaForm from "./pomaa-form";
import { ProfitHeadline, OrderProfitPanel } from "./profit-panel";
import { RecordMonthFilter } from "./record-month";
type Budget = { month: string; currency: string; revenue_target: string; expense_limit: string };
type Props = { items: ReportRecord[]; vendors: {id: string; name: string}[]; loading: boolean; busyId: string; onDelete: (item: ReportRecord) => void; onEdit: (item: ReportRecord) => void; onStatus: (item: ReportRecord, status: string) => void; onRecord: (direction: "Income" | "Expense", order?: ReportRecord, category?: "Salary" | "Allowance" | "Printing & production", currency?: string) => void; onOpenOrder: (id: string) => void };
function download(name: string, rows: unknown[][]) { const url = URL.createObjectURL(new Blob([csvText(rows)], {type:"text/csv;charset=utf-8;"})); const link = document.createElement("a"); link.href=url; link.download=name; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); }
const decimal = (value: number) => (value/100).toFixed(2);
function calendarMonthRange(value: string) {
  const end = new Date(`${value}-01T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth()+1,0);
  return {start:`${value}-01`,end:end.toISOString().slice(0,10)};
}
const tabs = ["Summary","Transactions","Order balances","Order profit","Reports","Budgets"] as const;
const monthRanges = [1,2,3,6,12,24] as const;
type MonthRange = typeof monthRanges[number];
export default function FinanceWorkspace({items:rawItems,vendors,loading,busyId,onDelete,onEdit,onStatus,onRecord,onOpenOrder}: Props) {
  const items=withOrderExpenses(rawItems);
  const [tab,setTab] = useState<typeof tabs[number]>("Summary");
  useEffect(() => {
    const nav = document.querySelector(".fin-tabs");
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({block:"start"});
  }, [tab]);
  const [currency,setCurrency] = useState("GHS");
  const [monthRange,setMonthRange] = useState<MonthRange>(6);
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateRange, setDateRange] = useState<{ start: string; end: string } | null>(null);
  useEffect(() => {
    function refreshDate() { setToday(new Date().toISOString().slice(0, 10)); }
    const timer = window.setInterval(refreshDate, 60_000);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);
  const [year, month] = today.split("-").map(Number);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const { start, end } = dateRange ?? { start: monthStart, end: monthEnd };
  const selectedMonth = start && start.endsWith("-01") && end === calendarMonthRange(start.slice(0,7)).end ? start.slice(0,7) : "";
  const [orderFilter,setOrderFilter]=useState("");
  const [balanceSearch,setBalanceSearch] = useState("");
  const [balanceView,setBalanceView]=useState<"owing" | "all">("owing");
  const [query,setQuery] = useState(""); const [direction,setDirection] = useState(""); const [status,setStatus] = useState(""); const [category,setCategory] = useState("");
  const currencies = [...new Set(["GHS",...items.filter(i=>["finance","project","booking"].includes(i.kind)).map(i=>i.currency || "GHS")])].sort();
  const relevant = items.filter(i=>(i.currency || "GHS") === currency);
  const period = relevant.filter(i=>inPeriod(i,start,end));
  const entries = period.filter(i=>i.kind === "finance");
  const cash = totals(entries);
  const profit = cash.revenue - cash.expenses;
  const balances = orderBalances(items,currency).filter(b=>inPeriod(b.order,start,end));
  const visibleBalances = balances.filter(b => (balanceView === "all" || b.balance > 0) &&
    [b.order.title,b.order.client].join(" ").toLowerCase().includes(balanceSearch.trim().toLowerCase()));
  const owingCount = balances.filter(b=>b.balance>0).length;
  const outstanding = balances.reduce((a,b)=>a+b.balance,0), credit = balances.reduce((a,b)=>a+b.credit,0);
  const ledger = entries.filter(i=>(!orderFilter || i.project_id===orderFilter) && (!direction || i.direction===direction) && (!status || i.status===status) && (!category || (i.category || "Other")===category) && (!query || [i.title,i.client,i.notes,i.reference,items.find(o=>o.id===i.project_id)?.title].join(" ").toLowerCase().includes(query.toLowerCase())));
  const ledgerTotals = totals(ledger);
  const pending = entries.filter(i=>i.status === "Pending");
  const due = pending.filter(i=>i.due_date && i.due_date <= today);
  const periodLabel = selectedMonth
    ? new Date(selectedMonth + "-01T12:00:00Z").toLocaleDateString("en-GB",{month:"long",year:"numeric"})
    : start || end ? `${start || "Beginning"} – ${end || "No end date"}` : "All time";
  const reportEnd = end ? new Date(`${end}T12:00:00Z`) : new Date();
  const months = Array.from({length:monthRange},(_,n)=>{ const d=new Date(Date.UTC(reportEnd.getUTCFullYear(),reportEnd.getUTCMonth()-monthRange+1+n,1)); const key=d.toISOString().slice(0,7); const records=entries.filter(i=>recordDate(i).startsWith(key)); const flows=totals(records); return {key,...flows,profit:flows.revenue-flows.expenses}; }).filter(m=>!start || m.key>=start.slice(0,7));
  const scale = Math.max(1,...months.flatMap(m=>[m.revenue,m.expenses]));
  function selectDateRange(range: typeof dateRange) {
    setDateRange(range);
    setOrderFilter("");
  }
  function showTransactions(type="",state="",id="") {
    setOrderFilter(id);
    setQuery("");
    setCategory("");
    setDirection(type);
    setStatus(state);
    setTab("Transactions");
  }
  function showProfitRecords(id="") { showTransactions("", "Completed", id); }
  function showBalances() {
    setBalanceSearch("");
    setBalanceView("owing");
    setTab("Order balances");
  }
  const filtered = Boolean(query || orderFilter || category || direction || status);
  const metrics = [
    {label:"Money received", value:cash.revenue, tone:"income", open:()=>showTransactions("Income","Completed")},
    {label:"Expenses", value:cash.expenses, tone:"expense", open:()=>showTransactions("Expense","Completed")},
    {label:profit<0?"Net loss":"Net profit", value:profit, tone:profit<0?"loss":"profit", open:()=>showProfitRecords()},
    {label:"Customers owe", value:outstanding, tone:"owed", open:showBalances},
  ];
  function exportLedger() { download(`mainstream-transactions-${currency}.csv`,[["Reporting date","Transaction date","Title","Customer / payee","Order","Type","Category","Status","Amount","Currency","Payment method","Reference","Notes"],...ledger.map(i=>[recordDate(i),i.due_date || new Date(i.created_at).toISOString().slice(0,10),i.title,i.client,items.find(o=>o.id===i.project_id)?.title || "General",i.direction,i.category || "Other",i.status,i.amount,currency,i.payment_method || "",i.reference || "",i.notes])]); }
  function exportBalances() { download(`mainstream-order-balances-${currency}.csv`,[["Order","Customer","Vendor","Status","Price","Expenses","Received","Customer balance","Customer credit","Profit so far","Currency"],...visibleBalances.map(b=>[b.order.title,b.order.client,vendors.find(v=>v.id===b.order.vendor_id)?.name || "",stageLabel(b.order.status),...[b.price,b.paid,b.received,b.balance,b.credit,b.received-b.paid].map(decimal),currency])]); }
  function exportReport() { download(`mainstream-monthly-report-${currency}-${months.length}m.csv`,[["Month","Revenue (cash received)","Expenses","Profit","Currency"],...months.map(m=>[m.key,...[m.revenue,m.expenses,m.profit].map(decimal),currency])]); }
  return <section className="finance-workspace" aria-label="Finance management">
    <div className="fin-toolbar">
      <h1>Finances</h1>
      <div className="fin-actions">
        <button className="primary-button" onClick={()=>onRecord("Income",undefined,undefined,currency)}><Plus size={16}/>Add income</button>
        <button className="outline-button" onClick={()=>onRecord("Expense",undefined,undefined,currency)}><Plus size={16}/>Add expense</button>
      </div>
    </div>
    <nav className="fin-tabs" aria-label="Finance views">
      {tabs.map(t=><button aria-current={tab===t?"page":undefined} key={t} onClick={()=>{
        if(t==="Transactions") showTransactions();
        else if(t==="Order balances") showBalances();
        else setTab(t);
      }}>{t}</button>)}
    </nav>
    <div className="finance-period">
      {tab!=="Budgets" && <details key={tab}>
        <summary>{periodLabel} <span>Change dates</span></summary>
        <RecordMonthFilter month={selectedMonth} currentMonth={today.slice(0,7)} customPeriod={Boolean((start || end) && !selectedMonth)} onChange={value=>{
          selectDateRange(value===null ? null : value ? calendarMonthRange(value) : {start:"",end:""});
        }}/>
        <div className="fin-filters">
          <label>From<input type="date" value={start} max={end || undefined} onChange={e=>selectDateRange({start:e.target.value,end})}/></label>
          <label>To<input type="date" value={end} min={start || undefined} onChange={e=>selectDateRange({start,end:e.target.value})}/></label>
        </div>
      </details>}
      <select aria-label="Currency" value={currency} onChange={e=>{setCurrency(e.target.value);setOrderFilter("")}}>{currencies.map(c=><option key={c}>{c}</option>)}</select>
    </div>
    {loading ? <p>Loading financial records…</p> : <>
    {tab === "Summary" && <>
      <div className="money-summary">
        {metrics.map(m=><button key={m.tone} className={`money-tile money-${m.tone}`} onClick={m.open}>
          <span>{m.label}<ArrowRight size={15}/></span>
          <strong>{money(m.value,currency)}</strong>
        </button>)}
      </div>
      <p className="fin-caption">Profit is money received minus expenses, including saved order costs. Unpaid balances are excluded.</p>
      <div className="fin-two">
        <section className="fin-card">
          <h3>Customer payments</h3>
          <p>{owingCount ? `${owingCount} ${owingCount===1?"order has":"orders have"} an unpaid balance.` : "No unpaid orders in this period."}</p>
          {credit>0 && <p>Customer credit · {money(credit,currency)}</p>}
          <button className="fin-link" onClick={showBalances}>View balances and record payments <ArrowRight size={16}/></button>
        </section>
        <section className="fin-card">
          <h3>Pending transactions ({pending.length})</h3>
          {pending.length ? <>
            <p>To receive · {money(cash.pendingIncome,currency)}<br/>To pay · {money(cash.pendingExpenses,currency)}</p>
            <button className="fin-link" onClick={()=>showTransactions("","Pending")}>Review pending{due.length ? ` (${due.length} due now)` : ""} <ArrowRight size={16}/></button>
          </> : <p>No pending payments for this period.</p>}
        </section>
      </div>
      <details className="fin-more"><summary>How profit and dates work</summary>
        <p>Order costs and payments use the month the order was created. Other transactions use their transaction date. A reporting month overrides either date.</p>
        <ProfitHeadline records={items} currency={currency} start={start} end={end} onDetails={()=>showProfitRecords()}/>
      </details>
    </>}
    {tab === "Transactions" && <><div className="fin-card-head"><div><h3>{status==="Completed" ? direction==="Income" ? "Money received" : direction==="Expense" ? "Expenses" : "Completed transactions" : status==="Pending" ? "Pending transactions" : "Transactions"}</h3><p className="fin-caption">{status==="Pending" ? "Pending transactions are excluded from profit." : "Use the filters to find a payment or expense."}</p></div><button className="fin-link" onClick={()=>setTab("Summary")}>Back to summary <ArrowRight size={16}/></button></div><div className="fin-ledger-filters"><label>Order<select value={orderFilter} onChange={e=>setOrderFilter(e.target.value)}><option value="">All entries</option>{balances.map(b=><option key={b.order.id} value={b.order.id}>{b.order.title}</option>)}</select></label><label>Search<input aria-label="Search financial records" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name or reference"/></label><label>Type<select value={direction} onChange={e=>setDirection(e.target.value)}><option value="">All types</option><option>Income</option><option>Expense</option></select></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option><option>Completed</option><option>Pending</option></select></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{financeCategories.map(c=><option key={c}>{c}</option>)}</select></label>{filtered && <button className="outline-button" onClick={()=>showTransactions()}>Clear filters</button>}<button className="outline-button" onClick={exportLedger}><Download size={16}/> Export transactions</button></div><p className="fin-caption" role="status">{ledger.length} matching {ledger.length===1?"record":"records"} {status==="Pending"
      ? `· To receive ${money(ledgerTotals.pendingIncome,currency)} · To pay ${money(ledgerTotals.pendingExpenses,currency)}`
      : `· Received ${money(ledgerTotals.revenue,currency)} · Expenses ${money(ledgerTotals.expenses,currency)}`}</p><TopScrollArea className="table-wrap"><table><thead><tr>{["Reporting date","Transaction","Type / category","Amount","Status","Actions"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{ledger.map(i=><tr key={i.id}><td data-field="Date">{recordDate(i)}{i.due_date && i.due_date!==recordDate(i) && <div className="item-kind">Transaction: {i.due_date}</div>}</td><td><strong>{i.title}</strong><div className="item-kind">{i.client || (i.direction === "Expense" ? "No payee" : "No customer")} · {items.find(o=>o.id===i.project_id)?.title || (i.project_id ? "Order unavailable" : "General")}</div>{(i.payment_method || i.reference) && <div className="item-kind">{[i.payment_method,i.reference].filter(Boolean).join(" · ")}</div>}</td><td data-field="Type">{i.direction}<div className="item-kind">{i.category || "Other"}</div></td><td data-field="Amount">{money(cents(i.amount),currency)}</td><td data-field="Status">{i.auto_order_cost ? <span className="fin-settled">From order costs</span> : <select aria-label={`Payment status for ${i.title}`} value={i.status} disabled={busyId===i.id} onChange={e=>onStatus(i,e.target.value)}><option>Pending</option><option>Completed</option></select>}</td><td><div className="fin-row-actions"><button className="outline-button" onClick={()=>onEdit(i)}><Pencil size={14}/> {i.auto_order_cost?"Edit order expenses":"Edit"}</button>{i.status==="Pending" && <button className="fin-link" disabled={busyId===i.id} onClick={()=>onStatus(i,"Completed")}>{i.direction==="Income"?"Mark received":"Mark paid"}</button>}{!i.auto_order_cost&&<button className="fin-link" disabled={busyId===i.id} onClick={()=>onDelete(i)}>Delete</button>}</div></td></tr>)}</tbody></table></TopScrollArea>{!ledger.length && <p className="fin-empty">No transactions match these filters.</p>}</>}
    {tab === "Order profit" && <OrderProfitPanel records={items} currency={currency} start={start} end={end} onOpenOrder={onOpenOrder} onTransactions={showProfitRecords}/> }
    {tab === "Order balances" && <><div className="fin-card-head"><div><h3>Customer balances</h3><p className="fin-caption">Balance is the order price minus payments received. Order expenses do not reduce what customers owe.</p></div><div className="fin-row-actions"><input type="search" aria-label="Find order or customer" placeholder="Order or customer" value={balanceSearch} onChange={e=>setBalanceSearch(e.target.value)}/><label>Show <select aria-label="Filter order balances" value={balanceView} onChange={e=>setBalanceView(e.target.value as "owing" | "all")}><option value="owing">Customers owing</option><option value="all">All orders</option></select></label><button className="outline-button" onClick={exportBalances}><Download size={16}/> Export balances</button></div></div><TopScrollArea className="table-wrap"><table><thead><tr>{["Order / customer","Order price","Money received","Expenses","Customer balance","Actions"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{visibleBalances.map(b=><tr key={b.order.id}><td><strong>{b.order.title}</strong><div className="item-kind">{b.order.client || "No customer"} · {stageLabel(b.order.status)}</div><div className="item-kind">{vendors.find(v=>v.id===b.order.vendor_id)?.name || "No vendor"}</div></td><td data-field="Price">{money(b.price,currency)}</td><td data-field="Received">{money(b.received,currency)}</td><td data-field="Expenses">{money(b.paid,currency)}</td><td data-field="Balance">{money(b.balance,currency)}{b.credit>0 && <div className="fin-warning">Credit {money(b.credit,currency)}</div>}</td><td><div className="fin-row-actions">{!b.pendingPaymentCount && (!b.paymentCount || b.balance>0) && <button className="outline-button" onClick={()=>onRecord("Income",b.order)}>{b.paymentCount?"Add installment":"Record payment"}</button>}{b.pendingPaymentCount>0 && <button className="fin-link" onClick={()=>{showTransactions("Income","Pending",b.order.id);}}>Review pending</button>}{b.paymentCount>0 && b.balance===0 && b.pendingPaymentCount===0 && <span className="fin-settled">Paid in full</span>}<button className="outline-button" onClick={()=>onRecord("Expense",b.order)}>Edit order expenses</button><button className="fin-link" onClick={()=>onOpenOrder(b.order.id)}>View order</button></div></td></tr>)}</tbody></table></TopScrollArea>{!visibleBalances.length && <p className="fin-empty">{balanceSearch ? "No matching orders." : balanceView === "owing" ? "No customers owe a balance for this currency and period." : "No orders match this currency and period."}</p>}</>}
    {tab === "Budgets" && <BudgetPanel records={relevant} currency={currency}/>}
    {tab === "Reports" && <><div className="fin-card-head"><div><h3>Income, expenses, and profit report</h3><p className="fin-caption">Showing {months.length} {months.length===1?"month":"months"} within the selected dates. Choose a range below to compare full months.</p></div><button className="outline-button" onClick={exportReport}><Download size={16}/> Export report</button></div><CashChart months={months} scale={scale} currency={currency} onRange={value=>{setMonthRange(value);const first=new Date(reportEnd);first.setUTCDate(1);first.setUTCMonth(first.getUTCMonth()-value+1);selectDateRange({start:first.toISOString().slice(0,10),end:calendarMonthRange(reportEnd.toISOString().slice(0,7)).end});}}/><TopScrollArea className="table-wrap"><table><thead><tr>{["Month","Revenue (received)","Expenses","Profit"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{months.map(m=><tr key={m.key}><td>{m.key}</td>{[m.revenue,m.expenses,m.profit].map((v,n)=><td key={n} data-field={["Received","Expenses","Profit"][n]}>{money(v,currency)}</td>)}</tr>)}</tbody></table></TopScrollArea><section className="fin-card"><h3>Expense categories in period</h3>{financeCategories.map(c=>({category:c,total:entries.filter(i=>i.direction==="Expense" && i.status==="Completed" && (i.category || "Other")===c).reduce((a,i)=>a+cents(i.amount),0)})).filter(c=>c.total>0).map(c=><div className="fin-breakdown" key={c.category}><span>{c.category}</span><strong>{money(c.total,currency)}</strong></div>)}{!cash.expenses && <p>No completed expenses in this period.</p>}</section></>}
    <div className="fin-secondary">
      <button className="outline-button" onClick={()=>onRecord("Expense",undefined,"Salary",currency)}>Add salary</button>
      <button className="outline-button" onClick={()=>onRecord("Expense",undefined,"Allowance",currency)}>Add allowance</button>
      <button className="outline-button" onClick={()=>window.print()}><Printer size={16}/>Print view</button>
    </div>
    </>}
  </section>;
}
function CashChart({months,scale,currency,onRange}: {months:{key:string;revenue:number;expenses:number}[];scale:number;currency:string;onRange:(range:MonthRange)=>void}) {
  return <section className="fin-card"><div className="fin-chart-head"><h3>Income and expenses by month</h3><div className="fin-range" role="group" aria-label="Income and expense chart range">{monthRanges.map(count=><button key={count} type="button" aria-pressed={months.length===count} onClick={()=>onRange(count)}>{count} {count===1?"month":"months"}</button>)}</div></div><TopScrollArea className="fin-chart-scroll"><div className="fin-chart" style={{minWidth:`${Math.max(300,months.length*64)}px`}} role="img" aria-label={months.map(m=>`${m.key}: received ${money(m.revenue,currency)}, expenses ${money(m.expenses,currency)}`).join("; ")}>{months.map(m=><div key={m.key}><div className="fin-chart-bars"><i className="fin-income" style={{height:`${m.revenue/scale*100}%`}} title={`Received ${money(m.revenue,currency)}`}/><i className="fin-expense" style={{height:`${m.expenses/scale*100}%`}} title={`Expenses ${money(m.expenses,currency)}`}/></div><span>{m.key}</span></div>)}</div></TopScrollArea><p className="fin-caption"><span className="fin-dot fin-income"/> Money received · <span className="fin-dot fin-expense"/> Expenses</p></section>;
}
function BudgetPanel({records,currency}: {records:ReportRecord[];currency:string}) {
  const [budgets,setBudgets]=useState<Budget[]>([]),[month,setMonth]=useState(new Date().toISOString().slice(0,7)),[target,setTarget]=useState("0"),[limit,setLimit]=useState("0"),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{let active=true;void fetch("/api/finance/budgets",{cache:"no-store"}).then(async r=>{const data=await r.json() as {budgets?:Budget[];error?:string};if(!r.ok)throw new Error(data.error);if(active)setBudgets(data.budgets || []);}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load budgets.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  useEffect(()=>{const b=budgets.find(b=>b.month===month && b.currency===currency);setTarget(b?.revenue_target || "0");setLimit(b?.expense_limit || "0");},[budgets,month,currency]);
  const figures=totals(records.filter(i=>recordDate(i).startsWith(month))), allowance=cents(limit),goal=cents(target);
  async function save(event:React.FormEvent) {event.preventDefault();setSaving(true);setError("");try {const r=await fetch("/api/finance/budgets",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({month,currency,revenueTarget:target,expenseLimit:limit})});const data=await r.json() as {error?:string};if(!r.ok)throw new Error(data.error);setBudgets(current=>[...current.filter(b=>b.month!==month || b.currency!==currency),{month,currency,revenue_target:target,expense_limit:limit}]);setNotice("Budget saved for your team.");}catch(e){setError(e instanceof Error?e.message:"Could not save budget.");}finally{setSaving(false);}}
  return <section className="fin-card"><h3>Monthly income and expense budget</h3><p className="fin-caption">Set shared collection targets and spending limits for each month and currency. Actuals include order expenses and completed transactions for the selected budget month, independent of the date filters above. Zero means no target set.</p><form onSubmit={event=>void save(event)}><PomaaForm kind="budget" disabled={loading || saving} context={{month,currency,revenueTarget:target,expenseLimit:limit}} fields={{month:setMonth,revenueTarget:setTarget,expenseLimit:setLimit}}/><div className="fin-budget-fields"><label>Budget month<input type="month" required value={month} onChange={e=>setMonth(e.target.value)}/></label><label>Cash collection target ({currency})<input required type="number" min="0" step="0.01" value={target} onChange={e=>setTarget(e.target.value)}/></label><label>Expense limit ({currency})<input required type="number" min="0" step="0.01" value={limit} onChange={e=>setLimit(e.target.value)}/></label><button className="primary-button" disabled={saving || loading || Boolean(error && loading)}>{saving?"Saving…":"Save budget"}</button></div></form>{error && <AlertMessage message={error}/>}<p role="status">{notice}</p><div className="fin-two"><div><h4>Collections</h4><strong>{money(figures.revenue,currency)}</strong><p>{goal>0?`${Math.round(figures.revenue/goal*100)}% of target · ${money(Math.max(0,goal-figures.revenue),currency)} to go`:"No collection target set."}</p></div><div><h4>Spending</h4><strong>{money(figures.expenses,currency)}</strong><p className={allowance>0 && figures.expenses>allowance?"fin-warning":""}>{allowance>0?`${Math.round(figures.expenses/allowance*100)}% used · ${money(Math.abs(allowance-figures.expenses),currency)} ${figures.expenses>allowance?"over limit":"remaining"}`:"No spending limit set."}</p></div></div></section>;
}
