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
          <article className={marketCard}>
            <p className="text-sm text-muted">{listing.category}</p>
            <h1 className="type-page-title mt-2">{listing.name}</h1>
            <p className="mt-3 whitespace-pre-wrap">{listing.description}</p>
            <p className="mt-4">Vendor <Link className={marketLink} to={`/marketplace/vendors/${encodeURIComponent(listing.vendor.id)}`}>{listing.vendor.name}</Link></p>
            <p className="mt-2">{money(listing.unit_price, listing.currency)}{listing.unit_price && listing.unit ? ` / ${listing.unit}` : ""}</p>
            <p className="mt-2">{listing.available ? "Available" : "Unavailable"}{listing.stock !== null ? ` · ${displayQuantity(listing.stock)} in stock` : ""}</p>
            {listing.available && (
              <div className="mt-5 flex flex-wrap gap-3">
                {(listing.kind === "services" || listing.unit_price !== null && listing.currency && listing.unit) && (
                  <Link className={marketAction} to={`${listingPath(listing.kind, listing.id)}/checkout/${listing.kind === "products" ? "orders" : "bookings"}`}>
                    {listing.kind === "products" ? "Order product" : "Book service"}
                  </Link>
                )}
                <Link className={marketAction} to={`${listingPath(listing.kind, listing.id)}/checkout/rfqs`}>Request quotation</Link>
              </div>
            )}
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
