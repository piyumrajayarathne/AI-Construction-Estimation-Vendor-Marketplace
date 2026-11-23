import { useMemo, useState } from "react";
import { ArrowRight, Building2, Search, ShoppingBag, Wrench, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

type Kind = "Products" | "Services" | "Vendors";
type Listing = { name: string; category: string; detail: string; kind: Kind };

const listings: Listing[] = [
  { name: "Clay bricks", category: "Masonry materials", detail: "Browse an illustrative range of masonry brick products.", kind: "Products" },
  { name: "Cement and mortar materials", category: "Masonry materials", detail: "Explore sample cement and mortar-related materials.", kind: "Products" },
  { name: "Building sand and aggregates", category: "Masonry materials", detail: "Review illustrative masonry sand and aggregate listings.", kind: "Products" },
  { name: "Concrete masonry blocks", category: "Masonry materials", detail: "Browse sample blocks for masonry construction.", kind: "Products" },
  { name: "Masonry hand tools", category: "Masonry tools", detail: "Explore trowels, jointers, and other masonry hand tools.", kind: "Products" },
  { name: "Brick and block laying", category: "Masonry construction", detail: "Browse illustrative bricklaying and blockwork services.", kind: "Services" },
  { name: "Masonry wall construction", category: "Masonry construction", detail: "Explore sample masonry contractor service categories.", kind: "Services" },
  { name: "Masonry repair and repointing", category: "Masonry repair", detail: "Review illustrative repair and mortar joint services.", kind: "Services" },
  { name: "Brick and block suppliers", category: "Masonry suppliers", detail: "Discover vendors specializing in masonry units.", kind: "Vendors" },
  { name: "Cement and aggregate suppliers", category: "Masonry suppliers", detail: "Explore sample vendors for masonry materials.", kind: "Vendors" },
  { name: "Masonry contractors", category: "Masonry services", detail: "Browse illustrative masonry contractor specialties.", kind: "Vendors" },
];

export function MarketplacePage() {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const role = (user?.role ?? "").trim().toLowerCase();
  const [kind, setKind] = useState<Kind>("Products");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Listing | null>(null);
  const [prompt, setPrompt] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const shown = useMemo(
    () => listings.filter((item) =>
      item.kind === kind &&
      (category === "All" || item.category === category) &&
      item.name.toLowerCase().includes(search.toLowerCase()),
    ),
    [kind, category, search],
  );
  const categories = ["All", ...Array.from(new Set(
    listings.filter((item) => item.kind === kind).map((item) => item.category),
  ))];

  function transact() {
    if (authLoading) {
      setNotice("Checking your current session. Try again shortly.");
      return;
    }
    if (!isAuthenticated) {
      setPrompt(true);
    } else if (role === "customer") {
      setNotice("You’re signed in as a customer. Ordering and booking actions aren’t connected in this frontend yet.");
    } else if (role === "admin") {
      setNotice("Your Admin Portal session remains active. Marketplace ordering and booking are customer actions.");
    } else {
      setNotice("Your vendor session remains active. Customer ordering and booking actions aren’t available for this account.");
    }
  }

  function closeDialog() {
    setSelected(null);
    setPrompt(false);
    setNotice(null);
  }

  return (
    <main className="min-h-svh app-canvas">
      <header className="border-b border-line bg-white/90 px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link to="/" className="font-display text-sm font-bold tracking-[0.12em] text-ink">
            AURABUILD <span className="font-sans font-medium tracking-normal text-muted">Marketplace</span>
          </Link>
          <nav aria-label="Marketplace navigation" className="flex items-center gap-2 text-sm">
            <Link className="rounded-lg px-3 py-2 text-muted hover:bg-soft" to="/">Home</Link>
            {isAuthenticated ? (
              <Link
                className="rounded-xl bg-secondary px-4 py-2.5 font-semibold text-white"
                to={role === "admin" ? "/admin/dashboard" : "/dashboard"}
              >
                {role === "admin" ? "Admin Portal" : "My workspace"}
              </Link>
            ) : authLoading ? (
              <span className="px-3 py-2 text-xs text-muted" role="status">Checking session</span>
            ) : (
              <>
                <Link className="rounded-lg px-3 py-2 font-semibold text-secondary hover:bg-soft" to="/login">Sign in</Link>
                <Link className="rounded-xl bg-secondary px-4 py-2.5 font-semibold text-white" to="/register">Create account</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-area-storefront">AURABUILD storefront</p>
        <h1 className="type-page-title mt-2 text-ink">Explore the marketplace</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Browse masonry products, services, and vendors. Sign-in is only needed when you are ready to request a transaction.
        </p>
        <div className="mt-6 rounded-xl border border-information/20 bg-[#EDF1EC] p-3 text-xs leading-5 text-muted">
          Catalogue preview: listings below are illustrative UI examples; live marketplace data is not connected.
        </div>

        <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label="Marketplace listing types">
          {(["Products", "Services", "Vendors"] as Kind[]).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={kind === item}
              onClick={() => { setKind(item); setCategory("All"); }}
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${kind === item ? "bg-secondary text-white" : "border border-line bg-white text-muted hover:text-ink"}`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" aria-label="Marketplace categories">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === item ? "border-area-storefront bg-[#F7EADF] text-area-storefront" : "border-line bg-white text-muted"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="relative block w-full lg:max-w-xs">
            <span className="sr-only">Search marketplace</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-secondary"
              placeholder="Search masonry listings"
            />
          </label>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => (
            <article key={item.name} className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <div className="flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#F7EADF] text-area-storefront">
                  {item.kind === "Products" ? <ShoppingBag className="h-5 w-5" /> : item.kind === "Services" ? <Wrench className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
                </span>
                <span className="rounded-full bg-soft px-2.5 py-1 text-xs font-semibold text-muted">{item.category}</span>
              </div>
              <h2 className="mt-5 text-base font-semibold text-ink">{item.name}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.detail}</p>
              <div className="mt-5 flex gap-2">
                <button onClick={() => setSelected(item)} className="min-h-10 flex-1 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-soft">View details</button>
                <button onClick={transact} className="min-h-10 inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-area-storefront px-3 text-sm font-semibold text-white hover:opacity-90">
                  {item.kind === "Services" ? "Book service" : item.kind === "Vendors" ? "Contact vendor" : "Add to cart"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
        {shown.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-muted">
            No matching listings. Try another category or search.
          </div>
        ) : null}
      </div>

      {selected || prompt || notice ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="market-dialog-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <button onClick={closeDialog} aria-label="Close dialog" className="float-right rounded-lg p-1.5 text-muted hover:bg-soft">
              <X className="h-4 w-4" />
            </button>
            {selected ? (
              <>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-area-storefront">{selected.category}</p>
                <h2 id="market-dialog-title" className="mt-2 font-display text-xl font-semibold text-ink">{selected.name}</h2>
                <p className="mt-3 text-sm leading-6 text-muted">{selected.detail} This is an illustrative preview; live vendor details and availability are not connected.</p>
                <button onClick={() => { setSelected(null); transact(); }} className="mt-5 min-h-11 w-full rounded-xl bg-area-storefront px-4 text-sm font-semibold text-white">
                  {selected.kind === "Services" ? "Book service" : "Continue"}
                </button>
              </>
            ) : prompt ? (
              <>
                <h2 id="market-dialog-title" className="font-display text-xl font-semibold text-ink">Sign in to continue</h2>
                <p className="mt-2 text-sm leading-6 text-muted">Create an account or sign in to continue with marketplace transactions. You can keep browsing without an account.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <Link to="/login" className="grid min-h-11 place-items-center rounded-xl bg-secondary px-4 text-sm font-semibold text-white">Sign in</Link>
                  <Link to="/register" className="grid min-h-11 place-items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink">Create account</Link>
                </div>
                <button onClick={() => setPrompt(false)} className="mt-3 min-h-10 w-full rounded-xl px-4 text-sm font-medium text-muted hover:bg-soft">Cancel and continue browsing</button>
              </>
            ) : (
              <>
                <h2 id="market-dialog-title" className="font-display text-xl font-semibold text-ink">Marketplace action unavailable</h2>
                <p className="mt-2 text-sm leading-6 text-muted">{notice}</p>
                <button onClick={closeDialog} className="mt-5 min-h-11 w-full rounded-xl bg-secondary px-4 text-sm font-semibold text-white">Close</button>
              </>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}