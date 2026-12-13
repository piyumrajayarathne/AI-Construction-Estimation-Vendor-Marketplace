import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PageSpinner } from "../components/LoadingState";
import { displayQuantity, MarketplaceShell, MarketError, marketAction, marketCard, marketLink, money } from "../components/MarketplaceShell";
import { getListing, getVendor, listingPath } from "../services/marketplace";

export function MarketplaceListingPage() {
  const { kind, listingId = "" } = useParams();
  const validKind = kind === "products" || kind === "services" ? kind : null;
  const query = useQuery({
    queryKey: ["listing", validKind, listingId],
    queryFn: () => getListing(validKind!, listingId),
    enabled: validKind !== null,
  });
  const listing = query.data;
  return (
    <MarketplaceShell>
      <Link className={marketLink} to="/marketplace">Browse marketplace</Link>
      {!validKind ? <p>Listing type unavailable.</p> : query.isPending ? <PageSpinner label="Loading listing" />
        : query.isError ? <MarketError error={query.error} retry={() => void query.refetch()} />
        : listing && (
          <article className={`${marketCard} grid gap-8 lg:grid-cols-[1fr_340px] lg:gap-12`}>
            <div>
              <span className="inline-flex rounded-full bg-[#E8EFEC] px-3 py-1 text-xs font-semibold text-secondary">{listing.category}</span>
              <h1 className="type-page-title mt-4">{listing.name}</h1>
              <p className="mt-4 whitespace-pre-wrap leading-7 text-muted">{listing.description}</p>
              <p className="mt-6 border-t border-line pt-5 text-sm text-muted">Listed by <Link className={marketLink} to={`/marketplace/vendors/${encodeURIComponent(listing.vendor.id)}`}>{listing.vendor.name}</Link></p>
            </div>
            <aside className="h-fit rounded-xl bg-soft p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{listing.kind === "products" ? "Product price" : "Service rate"}</p>
              <p className="mt-2 font-display text-2xl font-semibold text-ink">{money(listing.unit_price, listing.currency)}{listing.unit_price && listing.unit ? <span className="text-base font-medium text-muted"> / {listing.unit}</span> : null}</p>
              <p className={`mt-3 text-sm font-medium ${listing.available ? "text-success" : "text-muted"}`}>
                {listing.available ? "Available" : "Unavailable"}{listing.stock !== null ? ` · ${displayQuantity(listing.stock)} in stock` : ""}
              </p>
              {listing.available ? (
                <div className="mt-5 grid gap-2">
                  {(listing.kind === "services" || listing.unit_price !== null && listing.currency && listing.unit) && (
                    <Link className={`${marketAction} text-center`} to={`${listingPath(listing.kind, listing.id)}/checkout/${listing.kind === "products" ? "orders" : "bookings"}`}>
                      {listing.kind === "products" ? "Order product" : "Book service"}
                    </Link>
                  )}
                  <Link className="rounded-xl border border-line bg-white px-4 py-2.5 text-center text-sm font-semibold text-secondary transition hover:border-secondary/30" to={`${listingPath(listing.kind, listing.id)}/checkout/rfqs`}>Request a quotation</Link>
                </div>
              ) : <p className="mt-5 rounded-lg border border-line bg-white p-3 text-sm text-muted">This listing is currently unavailable.</p>}
            </aside>
          </article>
        )}
    </MarketplaceShell>
  );
}

export function MarketplaceVendorPage() {
  const { vendorId = "" } = useParams();
  const query = useQuery({ queryKey: ["public-vendor", vendorId], queryFn: () => getVendor(vendorId) });
  return (
    <MarketplaceShell>
      <Link className={marketLink} to="/marketplace">Browse marketplace</Link>
      {query.isPending ? <PageSpinner label="Loading vendor" />
        : query.isError ? <MarketError error={query.error} retry={() => void query.refetch()} />
        : <article className={marketCard}>
            <h1 className="type-page-title">{query.data.name}</h1>
            {query.data.description && <p className="mt-3 whitespace-pre-wrap">{query.data.description}</p>}
          </article>}
    </MarketplaceShell>
  );
}
