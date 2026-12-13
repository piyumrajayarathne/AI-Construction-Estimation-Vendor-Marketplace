import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShoppingBag, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { PageSpinner } from "../components/LoadingState";
import {
  MarketplaceShell, MarketError, MarketPagination, marketCard, marketInput, money,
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
      <section className="relative overflow-hidden rounded-2xl bg-secondary px-5 py-7 text-white sm:px-8 sm:py-9">
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/65">AURABUILD Marketplace</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Find materials and masonry services.</h1>
          <p className="mt-3 text-sm leading-6 text-white/75">Browse current listings from marketplace vendors.</p>
        </div>
        <div aria-hidden="true" className="absolute -right-10 -top-24 h-64 w-64 rounded-full border-[36px] border-white/[0.06] sm:right-12 sm:top-[-7rem] sm:h-80 sm:w-80" />
      </section>

      <nav className="flex gap-2" aria-label="Listing types">
        {(["products", "services"] as const).map((value) => (
          <Button key={value} variant={kind === value ? "primary" : "secondary"} aria-pressed={kind === value}
            onClick={() => { setKind(value); setFilters(""); setOffset(0); }}>
            {value === "products" ? "Products" : "Services"}
          </Button>
        ))}
      </nav>

      <form key={kind} onSubmit={applyFilters} className="grid items-end gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        <label className="text-sm font-medium text-ink">Search
          <input className={`${marketInput} mt-1.5`} name="search" type="search" maxLength={150} placeholder="Name or keyword" />
        </label>
        <label className="text-sm font-medium text-ink" htmlFor="market-category">Category
          <select id="market-category" className={`${marketInput} mt-1.5`} name="category">
            <option value="">All categories</option>
            {categories.data?.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">Minimum price
          <input className={`${marketInput} mt-1.5`} name="min_price" type="number" min="0" step="0.01" />
        </label>
        <label className="text-sm font-medium text-ink">Maximum price
          <input className={`${marketInput} mt-1.5`} name="max_price" type="number" min="0" step="0.01" />
        </label>
        <label className="text-sm font-medium text-ink" htmlFor="market-availability">Availability
          <select id="market-availability" className={`${marketInput} mt-1.5`} name="available">
            <option value="">Any availability</option><option value="true">Available</option><option value="false">Unavailable</option>
          </select>
        </label>
        <label className="text-sm font-medium text-ink" htmlFor="market-sort">Sort by
          <select id="market-sort" className={`${marketInput} mt-1.5`} name="sort">
            <option value="name">Name</option><option value="price_asc">Lowest price</option><option value="price_desc">Highest price</option>
          </select>
        </label>
        <Button type="submit">Apply filters</Button>
        <Button type="reset" variant="secondary" onClick={() => { setFilters(""); setOffset(0); }}>Clear filters</Button>
      </form>

      {query.isPending && <PageSpinner label="Loading listings" />}
      {query.isError && <MarketError error={query.error} retry={() => void query.refetch()} />}
      {query.data && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">{kind === "products" ? "Masonry products" : "Masonry services"}</h2>
            <p className="text-sm text-muted">{query.data.total} {query.data.total === 1 ? "listing" : "listings"}</p>
          </div>
          {query.data.items.length === 0 ? <p className={marketCard}>No {kind} match these filters.</p> : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {query.data.items.map((listing) => (
                <article key={listing.id} className={`${marketCard} group flex min-h-[260px] flex-col transition duration-200 hover:-translate-y-1 hover:border-secondary/25 hover:shadow-card`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E8EFEC] text-secondary">
                      {kind === "products" ? <ShoppingBag aria-hidden className="h-5 w-5" /> : <Wrench aria-hidden className="h-5 w-5" />}
                    </span>
                    <span className="rounded-full bg-soft px-3 py-1 text-xs font-medium text-muted">{listing.category}</span>
                  </div>
                  <h2 className="mt-5 font-display text-lg font-semibold text-ink">{listing.name}</h2>
                  <p className="mt-1 text-sm text-muted">{listing.vendor.name}</p>
                  <p className="mt-3 line-clamp-2 flex-1 text-sm leading-6 text-muted">{listing.description}</p>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                    <div>
                      <p className="text-sm font-semibold text-ink">{money(listing.unit_price, listing.currency)}</p>
                      <p className={`mt-1 text-xs ${listing.available ? "text-success" : "text-muted"}`}>{listing.available ? "Available" : "Unavailable"}</p>
                    </div>
                    <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary transition group-hover:gap-2.5" to={listingPath(kind, listing.id)} aria-label={`View ${listing.name}`}>
                      View details <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
          <MarketPagination offset={offset} size={pageSize} hasNext={offset + pageSize < query.data.total} move={setOffset} />
        </>
      )}
    </MarketplaceShell>
  );
}
