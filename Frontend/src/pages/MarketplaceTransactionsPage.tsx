import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "../components/Button";
import { PageSpinner } from "../components/LoadingState";
import { displayQuantity, MarketError, MarketPagination, marketCard, marketInput, marketLink, money } from "../components/MarketplaceShell";
import { useAuth } from "../hooks/useAuth";
import { formatDateTime, titleCase } from "../utils/format";
import {
  changeTransaction, getTransaction, getTransactions, transactionNames, transactionPath, type TransactionKind,
} from "../services/marketplace";

const statuses = {
  orders: ["pending", "accepted", "rejected", "processing", "completed", "cancelled"],
  bookings: ["pending", "accepted", "rejected", "scheduled", "in_progress", "completed", "cancelled"],
  rfqs: ["pending", "responded", "accepted", "rejected", "cancelled"],
};
const label = titleCase;
const pageSize = 20;

export function MarketplaceTransactionsPage() {
  const { user } = useAuth();
  const { kind, reference } = useParams();
  if (user?.role !== "customer") return <p>Transaction history requires a customer account.</p>;
  if (kind !== "orders" && kind !== "bookings" && kind !== "rfqs") return <p>Unknown transaction type.</p>;

  return (
    <section className="space-y-5">
      <h1 className="type-page-title">My transactions</h1>
      <nav className="flex flex-wrap gap-4" aria-label="My transactions">
        {Object.entries(transactionNames).map(([key, name]) => (
          <Link key={key} className={marketLink} aria-current={key === kind ? "page" : undefined}
            to={transactionPath(key as TransactionKind)}>{name}</Link>
        ))}
      </nav>
      {reference ? <TransactionDetail kind={kind} reference={reference} customerId={String(user.id)} />
        : <TransactionList key={kind} kind={kind} customerId={String(user.id)} />}
    </section>
  );
}

function TransactionList({ kind, customerId }: { kind: TransactionKind; customerId: string }) {
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState("");
  const params = new URLSearchParams({ offset: String(offset), limit: String(pageSize + 1) });
  if (status) params.set("status", status);
  const query = useQuery({
    queryKey: ["transactions", customerId, kind, offset, status],
    queryFn: () => getTransactions(kind, params.toString()),
  });
  return (
    <>
      <div className="max-w-xs">
        <label htmlFor="transaction-status">Status</label>
        <select id="transaction-status" className={marketInput} value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0); }}>
          <option value="">All statuses</option>
          {statuses[kind].map((value) => <option key={value} value={value}>{label(value)}</option>)}
        </select>
      </div>
      {query.isPending ? <PageSpinner label="Loading transactions" />
        : query.isError ? <MarketError error={query.error} retry={() => void query.refetch()} />
        : <>
            {query.data.length === 0 && <p className={marketCard}>No matching transactions.</p>}
            <ul className="grid gap-4 sm:grid-cols-2">
              {query.data.slice(0, pageSize).map((item) => (
                <li key={item.id} className={marketCard}>
                  <Link className={marketLink} to={transactionPath(kind, item.id)}>{item.listing_name}</Link>
                  <p className="mt-2 text-sm">{item.vendor_name} · {new Date(item.created_at).toLocaleDateString()}</p>
                  <p className="capitalize">{label(item.status)}</p>
                </li>
              ))}
            </ul>
            <MarketPagination offset={offset} size={pageSize} hasNext={query.data.length > pageSize} move={setOffset} />
          </>}
    </>
  );
}

function TransactionDetail({ kind, reference, customerId }: { kind: TransactionKind; reference: string; customerId: string }) {
  const location = useLocation();
  const cache = useQueryClient();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const key = ["transaction", customerId, kind, reference];
  const query = useQuery({ queryKey: key, queryFn: () => getTransaction(kind, reference) });
  const mutation = useMutation({
    mutationFn: (action: string) => changeTransaction(kind, reference, action),
    onSuccess: (updated) => {
      cache.setQueryData(key, updated);
      void cache.invalidateQueries({ queryKey: ["transactions", customerId, kind] });
      setConfirmation(null);
    },
  });
  if (query.isPending) return <PageSpinner label="Loading transaction" />;
  if (query.isError) return <MarketError error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  const choices = item.status === "pending" ? ["cancel"] : kind === "rfqs" && item.status === "responded" ? ["accept", "reject"] : [];
  return (
    <article className={`${marketCard} space-y-4`}>
      {location.state?.submitted && <p role="status">Your request was submitted.</p>}
      <h2 className="text-xl font-semibold">{item.listing_name}</h2>
      <dl className="grid gap-4 break-words text-sm sm:grid-cols-2">
        {Object.entries({
          Reference: item.id, Vendor: item.vendor_name, Status: label(item.status),
          Submitted: formatDateTime(item.created_at), Updated: formatDateTime(item.updated_at),
          Quantity: item.quantity && [displayQuantity(item.quantity), item.unit].filter(Boolean).join(" "),
          "Unit price": item.unit_price && money(item.unit_price, item.currency),
          Total: item.total && money(item.total, item.currency),
          Location: item.location, Contact: item.contact, Requirements: item.requirements, Project: item.project_info,
          Notes: item.notes, "Preferred time": item.preferred_at && formatDateTime(item.preferred_at),
          "Vendor response": item.vendor_response, Quotation: item.quote_amount && money(item.quote_amount, item.quote_currency),
        }).map(([name, value]) => value && (
          <div key={name}><dt className="font-semibold">{name}</dt><dd className="whitespace-pre-wrap">{value}</dd></div>
        ))}
      </dl>
      {mutation.isError && <MarketError error={mutation.error} />}
      {confirmation ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>Confirm you want to {confirmation === "cancel" ? "cancel this request" : `${confirmation} this quotation`}?</p>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate(confirmation)}>Confirm</Button>
          <Button variant="secondary" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>Go back</Button>
        </div>
      ) : choices.map((action) => (
        <Button key={action} className="mr-2 capitalize" variant="secondary"
          onClick={() => { mutation.reset(); setConfirmation(action); }}>{action}</Button>
      ))}
      <div><Button variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>Refresh status</Button></div>
    </article>
  );
}
