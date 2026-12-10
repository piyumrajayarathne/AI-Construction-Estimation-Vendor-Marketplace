import { useEffect, useState } from "react";
import { FileText, X } from "lucide-react";
import { Button } from "./Button";
import { ErrorAlert } from "./ErrorAlert";
import { Field, SelectInput, TextArea, TextInput } from "./Field";
import { LoadingState } from "./LoadingState";
import { StatusBadge } from "./StatusBadge";
import { useMasonryItem, useReviewMasonryItem } from "../hooks/useMasonry";
import type { MasonryItem, ReviewAction, ReviewPayload } from "../types";
import { getErrorMessage } from "../utils/errors";
import { formatDateTime, formatDecimal, issueLabel, titleCase } from "../utils/format";

type Props = {
  projectId: string;
  itemId: string;
  onClose: () => void;
};

type FormState = {
  quantity: string;
  unit: string;
  rate: string;
  rate_source: string;
  note: string;
};

const UNITS = ["m2", "m3", "m", "nr"];

function toForm(item: MasonryItem): FormState {
  return {
    quantity: item.quantity != null ? String(Number(item.quantity)) : "",
    unit: item.unit ?? "",
    rate: item.rate != null ? String(Number(item.rate)) : "",
    rate_source: item.rate_source ?? "",
    note: "",
  };
}

// Only send the values the reviewer actually changed, so the audit trail stays honest.
function changedValues(item: MasonryItem, form: FormState): Partial<ReviewPayload> {
  const before = toForm(item);
  const changes: Partial<ReviewPayload> = {};
  if (form.quantity.trim() && form.quantity !== before.quantity) changes.quantity = form.quantity.trim();
  if (form.unit && form.unit !== before.unit) changes.unit = form.unit;
  if (form.rate.trim() && form.rate !== before.rate) changes.rate = form.rate.trim();
  if (form.rate_source.trim() && form.rate_source !== before.rate_source) {
    changes.rate_source = form.rate_source.trim();
  }
  return changes;
}

export function MasonryReviewPanel({ projectId, itemId, onClose }: Props) {
  const itemQuery = useMasonryItem(projectId, itemId);
  const review = useReviewMasonryItem(projectId);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const item = itemQuery.data;
  const isSpec = item?.source_kind === "specification";

  useEffect(() => {
    if (item) setForm(toForm(item));
  }, [item]);

  const update = (key: keyof FormState) => (value: string) =>
    setForm((current) => (current ? { ...current, [key]: value } : current));

  function submit(action: ReviewAction) {
    if (!item || !form) return;
    setFormError(null);
    const payload: ReviewPayload = { action, note: form.note.trim() || undefined };

    if (action === "correct") {
      const changes = changedValues(item, form);
      if (Object.keys(changes).length === 0) {
        setFormError("Change at least one value before saving a correction.");
        return;
      }
      if (!payload.note) {
        setFormError("Add a note saying why the value was corrected.");
        return;
      }
      if (changes.rate && !form.rate_source.trim()) {
        setFormError("A rate needs its source, e.g. the rate book and item number or a quotation reference.");
        return;
      }
      if (changes.rate) changes.rate_source = form.rate_source.trim();
      Object.assign(payload, changes);
    }
    if (action === "reject" && !payload.note) {
      setFormError("Add a note saying why this item is rejected.");
      return;
    }
    review.mutate({ itemId: item.id, payload });
  }

  return (
    <aside className="rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary">Review item</p>
          <h2 className="mt-1 text-base font-semibold text-ink">{item?.description ?? "Loading…"}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close review panel" className="rounded-lg p-1 text-muted hover:bg-soft hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>

      {itemQuery.isLoading || !form ? (
        itemQuery.isError ? (
          <ErrorAlert
            title="Could not load this item"
            message={getErrorMessage(itemQuery.error, "The item could not be loaded.")}
            onRetry={() => void itemQuery.refetch()}
          />
        ) : (
          <LoadingState label="Loading item" className="py-8" />
        )
      ) : item ? (
        <div className="space-y-5">
          {/* Source first: the reviewer should compare against the document, not trust the extraction. */}
          <section className="rounded-xl border border-line bg-soft p-3 text-sm">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <FileText className="h-4 w-4 text-secondary" />
              {item.document_name ?? "Document"}
              {item.page_number ? ` · page ${item.page_number}` : ""}
              {item.item_code ? ` · item ${item.item_code}` : ""}
            </p>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-5 text-muted">{item.source_text}</pre>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-muted">Quantity as written</dt>
                <dd className="font-medium text-ink">{item.quantity_raw ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Unit as written</dt>
                <dd className="font-medium text-ink">{item.unit_raw ?? "—"}</dd>
              </div>
              {Object.entries(item.attributes ?? {}).map(([key, value]) => (
                <div key={key}>
                  <dt className="text-muted">{titleCase(key)}</dt>
                  <dd className="font-medium text-ink">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="verification" value={item.status} />
            {item.issues.map((issue) => (
              <span key={issue} className="rounded-full border border-[#E9D8A2] bg-[#FFF3CD] px-2 py-0.5 text-xs font-medium text-warning-text">
                {issueLabel(issue)}
              </span>
            ))}
          </div>

          {isSpec ? (
            <p className="text-sm text-muted">
              Specification clauses describe how the work is done. They never carry
              quantities or rates and are not used in the estimate. Confirm or reject them.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Quantity" htmlFor="quantity">
                <TextInput id="quantity" inputMode="decimal" value={form.quantity} onChange={(e) => update("quantity")(e.target.value)} placeholder="e.g. 120" />
              </Field>
              <Field label="Unit" htmlFor="unit">
                <SelectInput id="unit" value={form.unit} onChange={(e) => update("unit")(e.target.value)}>
                  <option value="">Not set</option>
                  {UNITS.map((unit) => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Rate (LKR per unit)" htmlFor="rate" hint="Only a rate you can point to a source for.">
                <TextInput id="rate" inputMode="decimal" value={form.rate} onChange={(e) => update("rate")(e.target.value)} placeholder="e.g. 2500.00" />
              </Field>
              <Field label="Rate source" htmlFor="rate_source" hint="Rate book + item no., or quotation reference.">
                <TextInput id="rate_source" value={form.rate_source} onChange={(e) => update("rate_source")(e.target.value)} />
              </Field>
            </div>
          )}

          <Field label="Reviewer note" htmlFor="note" hint="Required when correcting or rejecting.">
            <TextArea id="note" rows={2} value={form.note} onChange={(e) => update("note")(e.target.value)} />
          </Field>

          {formError ? <ErrorAlert title="Check the review" message={formError} /> : null}
          {review.isError ? (
            <ErrorAlert title="Review not saved" message={getErrorMessage(review.error, "The review could not be saved.")} />
          ) : null}
          {review.isSuccess ? (
            <p role="status" className="rounded-xl border border-[#CFE6D6] bg-[#E8F5EE] px-3 py-2 text-sm text-success">
              Saved as {titleCase(review.data.status)}. Re-run the estimation to include it.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={review.isPending} onClick={() => submit("confirm")}>Confirm as written</Button>
            {!isSpec ? (
              <Button size="sm" variant="secondary" loading={review.isPending} onClick={() => submit("correct")}>Save correction</Button>
            ) : null}
            <Button size="sm" variant="ghost" loading={review.isPending} onClick={() => submit("needs_review")}>Keep in queue</Button>
            <Button size="sm" variant="danger" loading={review.isPending} onClick={() => submit("reject")}>Reject</Button>
          </div>

          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Decision history</h3>
            {(item.decisions ?? []).length === 0 ? (
              <p className="text-sm text-muted">No decisions yet.</p>
            ) : (
              <ol className="space-y-2">
                {(item.decisions ?? []).slice().reverse().map((decision) => (
                  <li key={decision.id} className="rounded-xl border border-line px-3 py-2 text-xs">
                    <p className="font-semibold text-ink">
                      {titleCase(decision.action)} by {decision.reviewer_email}
                      <span className="font-normal text-muted"> · {formatDateTime(decision.created_at)}</span>
                    </p>
                    {decision.action === "correct" ? (
                      <p className="mt-1 text-muted">
                        Qty {formatDecimal(decision.previous?.quantity)} → {formatDecimal(decision.new?.quantity)},
                        {" "}rate {formatDecimal(decision.previous?.rate, 2)} → {formatDecimal(decision.new?.rate, 2)}
                      </p>
                    ) : null}
                    {decision.note ? <p className="mt-1 text-ink">“{decision.note}”</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      ) : null}
    </aside>
  );
}
