"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveItem, type FormState } from "@/actions/items";
import { ORDER_STATUSES, TEST_STATUSES } from "@/lib/constants";
import { centavosToInput, formatPeso, parsePeso } from "@/lib/format";
import type { Item } from "@/lib/types";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export function ItemForm({
  projectId,
  item,
  members,
  categories,
  suppliers,
  editable,
}: {
  projectId: number;
  item?: Item;
  members: { id: number; name: string; active: boolean }[];
  categories: string[];
  suppliers: string[];
  editable: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveItem, {});
  const [qty, setQty] = useState(String(item?.quantity ?? 1));
  const [price, setPrice] = useState(item ? centavosToInput(item.unitPrice) : "");
  const [shipping, setShipping] = useState(item?.shippingFee ? centavosToInput(item.shippingFee) : "");
  const total = (Number(qty) || 0) * (parsePeso(price) ?? 0) + (parsePeso(shipping) ?? 0);
  const people = members.filter((m) => m.active || m.id === item?.paidBy || m.id === item?.assignedTo);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="projectId" value={projectId} />
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <fieldset disabled={!editable} className="space-y-5">
        <section className="card space-y-4 p-4 sm:p-5">
          <div>
            <label className="label" htmlFor="name">
              Component name *
            </label>
            <input id="name" name="name" className="input" defaultValue={item?.name} placeholder="e.g. MT3608 boost module" required autoFocus={!item} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="category">
                Category
              </label>
              <input id="category" name="category" className="input" list="category-list" defaultValue={item?.category} placeholder="Power, Radio…" />
              <datalist id="category-list">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="supplier">
                Supplier
              </label>
              <input id="supplier" name="supplier" className="input" list="supplier-list" defaultValue={item?.supplier} placeholder="Shopee, Lazada, store…" />
              <datalist id="supplier-list">
                {suppliers.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="link">
              Product link
            </label>
            <input id="link" name="link" type="text" inputMode="url" className="input" defaultValue={item?.link} placeholder="https://shopee.ph/…" />
          </div>
          <div>
            <label className="label" htmlFor="notes">
              Notes / purpose
            </label>
            <textarea id="notes" name="notes" rows={2} className="input" defaultValue={item?.notes} placeholder="What it's for, specs to check…" />
          </div>
        </section>

        <section className="card space-y-4 p-4 sm:p-5">
          <h2 className="text-sm font-bold">Quantity & cost</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="label" htmlFor="quantity">
                Qty buying *
              </label>
              <input id="quantity" name="quantity" type="number" min={0} step={1} inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="quantityNeeded">
                Qty needed
              </label>
              <input id="quantityNeeded" name="quantityNeeded" type="number" min={0} step={1} inputMode="numeric" className="input" defaultValue={item?.quantityNeeded ?? ""} placeholder="optional" />
            </div>
            <div>
              <label className="label" htmlFor="unitPrice">
                Unit price (₱)
              </label>
              <input id="unitPrice" name="unitPrice" inputMode="decimal" className="input" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <label className="label" htmlFor="shippingFee">
                Shipping (₱)
              </label>
              <input id="shippingFee" name="shippingFee" inputMode="decimal" className="input" value={shipping} onChange={(e) => setShipping(e.target.value)} placeholder="0.00" />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-sm">
            <span className="text-muted">Total cost</span>
            <span className="tabular text-base font-bold">{formatPeso(total)}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="status">
                Order status
              </label>
              <select id="status" name="status" className="input" defaultValue={item?.status ?? "to_order"}>
                {ORDER_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="paidBy">
                Paid by
              </label>
              <select id="paidBy" name="paidBy" className="input" defaultValue={item?.paidBy ?? ""}>
                <option value="">Common fund</option>
                {people.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (own pocket)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="assignedTo">
              In charge
            </label>
            <select id="assignedTo" name="assignedTo" className="input" defaultValue={item?.assignedTo ?? ""}>
              <option value="">Nobody yet</option>
              {people.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">They&apos;ll get an email that it&apos;s theirs to buy or test.</p>
          </div>
        </section>

        <section className="card space-y-4 p-4 sm:p-5">
          <h2 className="text-sm font-bold">Testing</h2>
          <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
            <div>
              <label className="label" htmlFor="testStatus">
                Result
              </label>
              <select id="testStatus" name="testStatus" className="input" defaultValue={item?.testStatus ?? "untested"}>
                {TEST_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="testNotes">
                Test notes
              </label>
              <input id="testNotes" name="testNotes" className="input" defaultValue={item?.testNotes} placeholder="e.g. 2/3 modules get a GPS fix indoors" />
            </div>
          </div>
        </section>
      </fieldset>

      <FormMessage state={state} />
      {editable ? (
        <div className="flex gap-2">
          <SubmitButton className="btn btn-primary flex-1 sm:flex-none">{item ? "Save changes" : "Add component"}</SubmitButton>
          <Link href={item ? `/p/${projectId}/items/${item.id}` : `/p/${projectId}/items`} className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      ) : null}
    </form>
  );
}
