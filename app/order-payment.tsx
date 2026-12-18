"use client";

import { useEffect, useRef, useState } from "react";
import { cents, money, validMoney } from "../lib/finance";

export type PaymentOrder = {
  id: string; title: string; currency: string;
  price: number; received: number; balance: number;
};

export default function OrderPayment({ order, onClose, onRefresh, onSaved }: {
  order: PaymentOrder;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const format = (value: number) => money(value, order.currency);
  const paid = cents(amount);
  const valid = validMoney(amount) && paid > 0 && paid <= order.balance;
  const remaining = order.balance - paid;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || submitting.current || error) return;
    submitting.current = true;
    setSaving(true);
    try {
      const response = await fetch(`/api/orders/${order.id}/payment`, {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({expectedAmount:(order.balance/100).toFixed(2), amount}),
      });
      const result = await response.json() as {error?: string; alreadyPaid?: boolean; amount?: string; remaining?: string};
      if (!response.ok) throw new Error(result.error || "Could not record payment.");
      await onRefresh();
      const left = cents(result.remaining);
      onSaved(result.alreadyPaid ? "This order is already paid in full." :
        `${format(cents(result.amount))} received for ${order.title}. ${left ? format(left) + " remaining." : "Paid in full."}`);
    } catch (cause) {
      await onRefresh();
      setError(cause instanceof Error ? cause.message : "Check the latest balance before trying again.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return <dialog className="order-payment" ref={dialog} aria-labelledby="payment-heading"
    onCancel={event=>{event.preventDefault(); if (!submitting.current) onClose();}}>
    <form onSubmit={save}>
      <h2 id="payment-heading">Record payment</h2>
      <p>{order.title}</p>
      <dl>
        <div><dt>Order total</dt><dd>{format(order.price)}</dd></div>
        <div><dt>Already received</dt><dd>{format(order.received)}</dd></div>
        <div><dt>Balance due</dt><dd>{format(order.balance)}</dd></div>
      </dl>
      {error ? <p role="alert">{error} Close this window and check the latest balance.</p> : <>
        <label htmlFor="order-receipt">Amount received ({order.currency})</label>
        <div className="receipt-input">
          <input id="order-receipt" inputMode="decimal" required autoFocus disabled={saving}
            placeholder="0.00" value={amount} aria-describedby="receipt-preview"
            aria-invalid={Boolean(amount && !valid)} onChange={e=>setAmount(e.target.value)}/>
          <button type="button" className="outline-button" disabled={saving}
            onClick={()=>setAmount((order.balance/100).toFixed(2))}>Full balance</button>
        </div>
        <p id="receipt-preview" role="status">{!amount ? "Enter a part payment or choose the full balance." :
          !valid ? `Enter an amount between 0.01 and ${format(order.balance)} with up to two decimal places.` :
          remaining ? `Balance after payment · ${format(remaining)}` : "This payment settles the order in full."}</p>
      </>}
      <div className="receipt-actions">
        <button type="button" className="outline-button" disabled={saving} onClick={onClose}>{error?"Close":"Cancel"}</button>
        {!error && <button className="primary-button" disabled={!valid || saving}>{saving?"Saving…":valid && remaining?"Save part payment":"Save payment"}</button>}
      </div>
    </form>
  </dialog>;
}
