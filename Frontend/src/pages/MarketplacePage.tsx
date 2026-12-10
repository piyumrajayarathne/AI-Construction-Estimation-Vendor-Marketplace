import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { PageSpinner } from "../components/LoadingState";
import {
  MarketplaceShell, MarketError, MarketPagination, marketCard, marketInput, marketLink, money,
} from "../components/MarketplaceShell";
import { getListings, listingPath, type ListingKind } from "../services/marketplace";

const pageSize = 18;

export function MarketplacePage() {
  const [kind, setKind] = useState<ListingKind>("products");
  const [filters, setFilters] = useState("");
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ["marketplace", kind, filters, offset],
    queryFn: () => getListings(kind, `${filters}&offset=${offset}&limit=${pageSize}`),
  });
  const categories = useQuery({
    queryKey: ["marketplace-categories", kind],
    queryFn: async () => (await getListings(kind, "limit=1")).categories,
  });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    setFilters(params.toString());
    setOffset(0);
  }

  return (
    <MarketplaceShell>
      <div>
        <h1 className="type-page-title text-ink">Explore the masonry marketplace</h1>
        <p className="mt-2 text-sm text-muted">Browse masonry products and services from approved vendors.</p>
      </div>
      <nav className="flex gap-2" aria-label="Listing types">
        {(["products", "services"] as const).map((value) => (
          <Button key={value} variant={kind === value ? "primary" : "secondary"} aria-pressed={kind === value}
            onClick={() => { setKind(value); setFilters(""); setOffset(0); }}>
            {value === "products" ? "Products" : "Services"}
          </Button>
        ))}
      </nav>
      <form key={kind} onSubmit={applyFilters} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>Search<input className={marketInput} name="search" type="search" maxLength={150} /></label>
        <div><label htmlFor="market-category">Category</label><select id="market-category" className={marketInput} name="category">
          <option value="">All categories</option>
          {categories.data?.map((value) => <option key={value}>{value}</option>)}
        </select></div>
        <label>Minimum price<input className={marketInput} name="min_price" type="number" min="0" step="0.01" /></label>
        <label>Maximum price<input className={marketInput} name="max_price" type="number" min="0" step="0.01" /></label>
        <div><label htmlFor="market-availability">Availability</label><select id="market-availability" className={marketInput} name="available">
          <option value="">Any availability</option><option value="true">Available</option><option value="false">Unavailable</option>
        </select></div>
        <div><label htmlFor="market-sort">Sort by</label><select id="market-sort" className={marketInput} name="sort">
          <option value="name">Name</option><option value="price_asc">Lowest price</option><option value="price_desc">Highest price</option>
        </select></div>
        <Button type="submit">Apply filters</Button>
        <Button type="reset" variant="secondary" onClick={() => { setFilters(""); setOffset(0); }}>Clear filters</Button>
      </form>
      {query.isPending && <PageSpinner label="Loading listings" />}
      {query.isError && <MarketError error={query.error} retry={() => void query.refetch()} />}
      {query.data && (
        <>
          {query.data.items.length === 0 && <p className={marketCard}>No masonry {kind} match these filters.</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {query.data.items.map((listing) => (
              <article key={listing.id} className={marketCard}>
                <div className="flex items-center justify-between gap-2 text-area-storefront">
                  {kind === "products" ? <ShoppingBag aria-hidden /> : <Wrench aria-hidden />}
                  <span className="rounded-full bg-soft px-3 py-1 text-xs">{listing.category}</span>
                </div>
                <h2 className="mt-4 font-semibold">{listing.name}</h2>
                <p className="mt-1 text-sm text-muted">{listing.vendor.name}</p>
                <p className="mt-2 line-clamp-2 text-sm">{listing.description}</p>
                <p className="my-3 text-sm font-semibold">{money(listing.unit_price, listing.currency)} · {listing.available ? "Available" : "Unavailable"}</p>
                <Link className={marketLink} to={listingPath(kind, listing.id)} aria-label={`View ${listing.name}`}>View details</Link>
              </article>
            ))}
          </div>
          <MarketPagination offset={offset} size={pageSize} hasNext={offset + pageSize < query.data.total} move={setOffset} />
        </>
      )}
    </MarketplaceShell>
  );
}
