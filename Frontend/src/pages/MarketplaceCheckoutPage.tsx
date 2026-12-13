import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/Button";
import { PageSpinner } from "../components/LoadingState";
import { displayQuantity, MarketplaceShell, MarketError, marketCard, marketInput, marketLink, money } from "../components/MarketplaceShell";
import { useAuth } from "../hooks/useAuth";
import { formatDateTime } from "../utils/format";
import {
  actions, getListing, listingPath, submitTransaction, transactionPath, type Listing, type TransactionKind,
} from "../services/marketplace";

export function MarketplaceCheckoutPage() {
  const { kind, listingId = "", action } = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const returnQuery = new URLSearchParams({ returnTo: location.pathname });
  const listingKind = kind === "products" || kind === "services" ? kind : null;
  const transactionKind = action === "orders" || action === "bookings" || action === "rfqs" ? action : null;
  const compatible = listingKind && transactionKind &&
    (transactionKind === "rfqs" || (transactionKind === "orders" ? listingKind === "products" : listingKind === "services"));
  const query = useQuery({
    queryKey: ["listing", listingKind, listingId],
    queryFn: () => getListing(listingKind!, listingId),
    enabled: Boolean(compatible && user?.role === "customer"),
  });

  return (
    <MarketplaceShell>
      {listingKind && <Link className={marketLink} to={listingPath(listingKind, listingId)}>Back to listing</Link>}
      {!compatible || !transactionKind ? <p>This action is unavailable.</p>
        : isLoading ? <PageSpinner label="Checking your session" />
        : !isAuthenticated ? <Navigate to={`/login?${returnQuery}`} replace />
        : user?.role !== "customer" ? <p>Checkout requires a customer account.</p>
        : query.isPending ? <PageSpinner label="Loading checkout" />
        : query.isError ? <MarketError error={query.error} retry={() => void query.refetch()} />
        : !query.data.available ? <p>This listing is currently unavailable.</p>
        : transactionKind === "orders" && (!query.data.unit_price || !query.data.unit || !query.data.currency)
          ? <Link className={marketLink} to={`${listingPath(query.data.kind, query.data.id)}/checkout/rfqs`}>Request a quotation for this product</Link>
          : <CheckoutForm key={`${transactionKind}:${query.data.id}`} kind={transactionKind} listing={query.data} />}
    </MarketplaceShell>
  );
}

function CheckoutForm({ listing, kind }: { listing: Listing; kind: TransactionKind }) {
  const [quantity, setQuantity] = useState("");
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: (data: Record<string, string>) => submitTransaction(kind, data),
    onSuccess: (transaction) => navigate(transactionPath(kind, transaction.id), { state: { submitted: true } }),
  });

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data: Record<string, string> = {
      submission_id: crypto.randomUUID(), listing_id: listing.id, listing_kind: listing.kind,
    };
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) data[key] = value.trim();
    }
    if (data.preferred_at) {
      const preferred = new Date(data.preferred_at);
      if (preferred.getTime() <= Date.now()) {
        setError("Select a future date and time.");
        return;
      }
      data.preferred_at = preferred.toISOString();
    }
    if (kind === "rfqs" && Boolean(data.quantity) !== Boolean(data.unit)) {
      setError("Enter both quantity and unit, or leave both blank.");
      return;
    }
    if (kind === "orders") data.expected_unit_price = listing.unit_price!;
    setError("");
    mutation.reset();
    setDraft(data);
  }

  const total = estimateTotal(draft?.quantity ?? quantity, draft?.expected_unit_price ?? listing.unit_price);
  return (
    <section className={`${marketCard} max-w-2xl`}>
      <h1 className="type-page-title">{actions[kind]}</h1>
      <p className="my-3">{listing.name} · {listing.vendor.name}</p>
      {kind === "orders" && <p className="mb-4">{money(draft?.expected_unit_price ?? listing.unit_price, listing.currency)} / {listing.unit}
        {listing.stock !== null && ` · ${displayQuantity(listing.stock)} in stock`}</p>}
      {kind === "bookings" && <p className="mb-4">The vendor will review your requested time.</p>}
      {error && <p role="alert" className="mb-3 text-sm font-semibold">{error}</p>}
      <form onSubmit={review} hidden={draft !== null}>
        <div className="grid gap-4">
          {kind !== "bookings" && (
            <label>Quantity {kind === "rfqs" && "(optional)"}
              <input name="quantity" type="number" className={marketInput} min="0.001" step="0.001"
                max={kind === "orders" && listing.stock !== null ? listing.stock : "999999999.999"}
                value={quantity} onChange={(event) => setQuantity(event.target.value)} required={kind === "orders"} />
            </label>
          )}
          {kind === "orders" && total !== null && <p>Estimated total {money(total, listing.currency)}</p>}
          {kind === "rfqs" && <label>Measurement unit<input className={marketInput} name="unit" maxLength={80} /></label>}
          {kind !== "orders" && <label>{kind === "rfqs" ? "Requirements" : "Scope of work"}
            <textarea className={marketInput} name="requirements" maxLength={4000} required />
          </label>}
          <label>{kind === "orders" ? "Delivery address" : "Delivery or service location"}
            <input className={marketInput} name="location" maxLength={500} required />
          </label>
          <label>Contact email or phone<input className={marketInput} name="contact" maxLength={255} required /></label>
          {kind === "bookings" && <label>Preferred date and time (your local time)
            <input className={marketInput} name="preferred_at" type="datetime-local" required />
          </label>}
          {kind !== "orders" && <label>Project information<textarea className={marketInput} name="project_info" maxLength={2000} /></label>}
          <label>Notes<textarea className={marketInput} name="notes" maxLength={2000} /></label>
          <Button type="submit">Review request</Button>
        </div>
      </form>
      {draft && (
        <div className="space-y-3" aria-label="Review request">
          <h2 className="font-semibold">Review your request</h2>
          <dl className="space-y-2 text-sm">
            <div><dt className="font-semibold">Location</dt><dd>{draft.location}</dd></div>
            <div><dt className="font-semibold">Contact</dt><dd>{draft.contact}</dd></div>
            {draft.quantity && <div><dt className="font-semibold">Quantity</dt><dd>{displayQuantity(draft.quantity)} {draft.unit ?? listing.unit}</dd></div>}
            {kind === "orders" && <div><dt className="font-semibold">Estimated total</dt><dd>{money(total, listing.currency)}</dd></div>}
            {draft.requirements && <div><dt className="font-semibold">Requirements</dt><dd>{draft.requirements}</dd></div>}
            {draft.preferred_at && <div><dt className="font-semibold">Preferred time</dt><dd>{formatDateTime(draft.preferred_at)}</dd></div>}
            {draft.project_info && <div><dt className="font-semibold">Project information</dt><dd>{draft.project_info}</dd></div>}
            {draft.notes && <div><dt className="font-semibold">Notes</dt><dd>{draft.notes}</dd></div>}
          </dl>
          {mutation.isError && <MarketError error={mutation.error} />}
          <div className="flex flex-wrap gap-3">
            <Button loading={mutation.isPending} onClick={() => mutation.mutate(draft)}>Confirm and submit</Button>
            <Button variant="secondary" disabled={mutation.isPending} onClick={() => setDraft(null)}>Edit request</Button>
          </div>
        </div>
      )}
    </section>
  );
}

function estimateTotal(quantity: string, price: string | null) {
  function scaled(value: string, places: number) {
    const normalized = String(Number(value));
    const [whole, fraction = ""] = normalized.split(".");
    return BigInt(whole + fraction.padEnd(places, "0"));
  }
  if (!quantity || price === null || !/^\d+(\.\d{1,3})?$/.test(String(Number(quantity))) ||
      !/^\d+(\.\d{1,2})?$/.test(String(Number(price)))) return null;
  const cents = (scaled(quantity, 3) * scaled(price, 2) + 500n) / 1000n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}
