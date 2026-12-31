import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '../api/settings.ts';
import { getErrorMessage } from '../lib/getErrorMessage.ts';
import { adminQueryKeys } from '../lib/queryKeys.ts';
import type { StoreSettings } from '../types/api.ts';
import BusyOverlay, { BusyLabel } from './BusyOverlay.tsx';

const inputClass =
  'h-10 w-full min-w-0 rounded-[6px] border border-line bg-white px-3 font-body text-[14px] text-ink outline-none focus:border-navy';
const headingClass = 'font-display text-[14px] font-extrabold text-navy';
const hintClass = 'font-body text-[12px] text-muted';
const linkBtnClass = 'cursor-pointer font-display text-[12px] font-bold text-navy hover:underline';

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid min-w-0 gap-1">
    <span className="font-display text-[11px] font-bold uppercase tracking-wide text-navy">{label}</span>
    {children}
  </label>
);

const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-center gap-2 font-body text-[14px] text-ink">
    <input type="checkbox" className="size-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

/** Number box that can be emptied while typing; `required` stops an empty one from being saved as 0. */
const Num = ({ value, onChange, optional, max, step = '0.01' }: {
  value: number | null;
  onChange: (v: number | null) => void;
  optional?: boolean;
  max?: number;
  step?: string;
}) => (
  <input
    className={inputClass}
    type="number"
    min={0}
    max={max}
    step={step}
    required={!optional}
    placeholder={optional ? 'Never' : undefined}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
  />
);

const replaceAt = <T,>(rows: T[], index: number, patch: Partial<T>): T[] =>
  rows.map((row, i) => (i === index ? { ...row, ...patch } : row));

/** Tax, login discount, delivery, charges, ways to order and returns. The shop reads these live. */
export default function StoreSettingsCard() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: adminQueryKeys.storeSettings, queryFn: async () => (await settingsApi.get()).data.settings });
  const save = useMutation({
    mutationFn: settingsApi.save,
    onSuccess: (res) => queryClient.setQueryData(adminQueryKeys.storeSettings, res.data.settings),
  });
  const [form, setForm] = useState<StoreSettings | null>(null);

  useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const set = (patch: Partial<StoreSettings>) => {
    save.reset();
    setForm((prev) => prev && { ...prev, ...patch });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (form) save.mutate(form);
  };

  // An emptied box holds null until it is filled; `required` blocks saving it.
  const num = (v: number | null) => v as number;

  return (
    <div className="relative rounded-lg border border-line bg-white p-4 sm:p-5">
      <h2 className="font-display text-[16px] font-extrabold text-navy">Store Settings</h2>
      <p className={`mt-1 ${hintClass}`}>Changes apply to new orders right away. Past orders keep their totals.</p>
      {query.isLoading ? <BusyOverlay label="Loading settings…" /> : null}
      {query.isError ? (
        <p className="mt-4 font-body text-[13px] text-canam-red" role="alert">
          {getErrorMessage(query.error, 'Could not load store settings.')}
        </p>
      ) : null}
      {form ? (
        <form onSubmit={onSubmit} className="mt-5 grid gap-6">
          <section className="grid gap-3">
            <h3 className={headingClass}>Tax and login discount</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Tax name">
                <input className={inputClass} required maxLength={60} value={form.taxLabel} onChange={(e) => set({ taxLabel: e.target.value })} />
              </Field>
              <Field label="Tax rate (%)">
                <Num value={form.taxRate} max={100} step="0.001" onChange={(v) => set({ taxRate: num(v) })} />
              </Field>
              <Field label="Login discount (%)">
                <Num value={form.loginDiscountPercent} max={100} onChange={(v) => set({ loginDiscountPercent: num(v) })} />
              </Field>
            </div>
            <p className={hintClass}>Signed-in customers get the login discount on every order. Set it to 0 to switch it off.</p>
          </section>

          <section className="grid gap-3 border-t border-line pt-5">
            <h3 className={headingClass}>Delivery options</h3>
            <p className={hintClass}>The customer picks one. The first is selected by default.</p>
            {form.deliveryOptions.map((row, i) => {
              const edit = (patch: Partial<typeof row>) => set({ deliveryOptions: replaceAt(form.deliveryOptions, i, patch) });
              return (
                <div key={i} className="grid items-end gap-3 rounded-[6px] border border-line p-3 sm:grid-cols-[1.3fr_1.5fr_0.8fr_0.9fr_auto]">
                  <Field label="Name">
                    <input className={inputClass} required maxLength={60} value={row.label} onChange={(e) => edit({ label: e.target.value })} />
                  </Field>
                  <Field label="Note">
                    <input className={inputClass} maxLength={120} placeholder="2–4 business days" value={row.note} onChange={(e) => edit({ note: e.target.value })} />
                  </Field>
                  <Field label="Price ($)">
                    <Num value={row.amount} onChange={(v) => edit({ amount: num(v) })} />
                  </Field>
                  <Field label="Free above ($)">
                    <Num value={row.freeAbove} optional onChange={(v) => edit({ freeAbove: v })} />
                  </Field>
                  <button
                    type="button"
                    className={`${linkBtnClass} h-10 disabled:cursor-not-allowed disabled:opacity-40`}
                    aria-label={`Remove ${row.label || 'delivery option'}`}
                    disabled={form.deliveryOptions.length === 1}
                    onClick={() => set({ deliveryOptions: form.deliveryOptions.filter((_, x) => x !== i) })}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className={`${linkBtnClass} justify-self-start`}
              onClick={() => set({ deliveryOptions: [...form.deliveryOptions, { label: '', note: '', amount: 0, freeAbove: null }] })}
            >
              + Add delivery option
            </button>
          </section>

          <section className="grid gap-3 border-t border-line pt-5">
            <h3 className={headingClass}>Extra charges</h3>
            <p className={hintClass}>Added to every order, for example a handling or fuel charge.</p>
            {form.charges.map((row, i) => {
              const edit = (patch: Partial<typeof row>) => set({ charges: replaceAt(form.charges, i, patch) });
              return (
                <div key={i} className="grid items-end gap-3 rounded-[6px] border border-line p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
                  <Field label="Name">
                    <input className={inputClass} required maxLength={60} value={row.label} onChange={(e) => edit({ label: e.target.value })} />
                  </Field>
                  <Field label="Type">
                    <select className={inputClass} value={row.type} onChange={(e) => edit({ type: e.target.value as 'fixed' | 'percent' })}>
                      <option value="fixed">Fixed ($)</option>
                      <option value="percent">Percent (%)</option>
                    </select>
                  </Field>
                  <Field label={row.type === 'percent' ? 'Percent' : 'Amount ($)'}>
                    <Num value={row.value} max={row.type === 'percent' ? 100 : undefined} onChange={(v) => edit({ value: num(v) })} />
                  </Field>
                  <button
                    type="button"
                    className={`${linkBtnClass} h-10`}
                    aria-label={`Remove ${row.label || 'charge'}`}
                    onClick={() => set({ charges: form.charges.filter((_, x) => x !== i) })}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className={`${linkBtnClass} justify-self-start`}
              onClick={() => set({ charges: [...form.charges, { label: '', type: 'fixed', value: 0 }] })}
            >
              + Add charge
            </button>
          </section>

          <section className="grid gap-3 border-t border-line pt-5">
            <h3 className={headingClass}>Ways to order</h3>
            <Check label="Cash on delivery" checked={form.codEnabled} onChange={(v) => set({ codEnabled: v })} />
            <Check label="Order on request (your team confirms the price first)" checked={form.requestEnabled} onChange={(v) => set({ requestEnabled: v })} />
            <p className={hintClass}>Custom printed products and products without a price can only be ordered on request.</p>
          </section>

          <section className="grid gap-3 border-t border-line pt-5">
            <h3 className={headingClass}>Returns</h3>
            <Check label="Show the return policy to customers" checked={form.returnsEnabled} onChange={(v) => set({ returnsEnabled: v })} />
            {form.returnsEnabled ? (
              <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                <Field label="Return within (days)">
                  <Num value={form.returnDays} max={365} step="1" onChange={(v) => set({ returnDays: num(v) })} />
                </Field>
                <Field label="Return policy">
                  <textarea
                    className={`${inputClass} h-auto min-h-24 py-2`}
                    maxLength={3000}
                    value={form.returnPolicy}
                    onChange={(e) => set({ returnPolicy: e.target.value })}
                  />
                </Field>
              </div>
            ) : null}
          </section>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button
              type="submit"
              disabled={save.isPending}
              className="h-10 cursor-pointer rounded-[6px] bg-navy px-5 font-display text-[13px] font-bold text-white disabled:opacity-70"
            >
              <BusyLabel pending={save.isPending} pendingLabel="Saving…" idle="Save settings" />
            </button>
            {save.isSuccess ? <p className="font-body text-[13px] text-navy" role="status">Settings saved.</p> : null}
            {save.isError ? (
              <p className="font-body text-[13px] text-canam-red" role="alert">
                {getErrorMessage(save.error, 'Could not save settings.')}
              </p>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
