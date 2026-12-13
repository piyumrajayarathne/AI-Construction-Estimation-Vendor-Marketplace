import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Building2, FileCheck2, FolderKanban, Search, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { Footer } from "../components/Footer";
import { ThemeToggle } from "../components/ThemeProvider";
import { useAuth } from "../hooks/useAuth";
import { getListings, listingPath, type Listing } from "../services/marketplace";
import { money } from "../components/MarketplaceShell";

const heroSlides = [
  {
    image: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1500&q=85",
    alt: "Construction crew working on a residential building site",
    label: "Build a home with confidence",
  },
  {
    image: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1500&q=85",
    alt: "Architectural plans for a residential build",
    label: "Thoughtful plans. Solid foundations.",
  },
  {
    image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1500&q=85",
    alt: "Modern detached home surrounded by greenery",
    label: "Make space for better living",
  },
  {
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1500&q=85",
    alt: "Contemporary home with warm natural finishes",
    label: "Designed for everyday life",
  },
  {
    image: "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1500&q=85",
    alt: "Contemporary residence with clean architectural lines",
    label: "A better build begins here",
  },
  {
    image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1500&q=85",
    alt: "Bright residential interior with considered details",
    label: "Bring your vision home",
  },
];

const capabilities = [
  { icon: FolderKanban, title: "Project records", description: "Keep drawings, specifications, and BOQs with each project." },
  { icon: FileCheck2, title: "Source review", description: "Check extracted details against the original PDF." },
  { icon: ShieldCheck, title: "Team approval", description: "Flag missing details and review estimates before use." },
];

function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const show = (index: number) => setActive((index + heroSlides.length) % heroSlides.length);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % heroSlides.length), 5500);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div
      className="home-hero-3d relative isolate h-[410px] overflow-hidden rounded-[28px] bg-secondary shadow-[0_28px_70px_-36px_rgba(32,45,46,0.7)] sm:h-[500px] sm:rounded-[34px] lg:h-[560px] xl:h-[620px]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Construction project images"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="absolute inset-0">
        {heroSlides.map((slide, index) => (
          <div
            key={slide.image}
            aria-hidden={index !== active}
            className="hero-carousel-slide absolute inset-0"
            style={{ transform: `translateX(${slideDistance(index, active)}%)`, zIndex: index === active ? 1 : 0 }}
          >
            <img
              src={slide.image}
              alt={slide.alt}
              className="absolute inset-0 h-full w-full object-cover"
              loading={index < 2 ? "eager" : "lazy"}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#182425]/75 via-transparent to-[#182425]/10" />
      <div className="pointer-events-none absolute left-5 top-5 z-10 rounded-full border border-white/25 bg-[#1f3031]/45 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.17em] text-white backdrop-blur sm:left-7 sm:top-7">
        AURABUILD · Construction, with clarity
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 p-6 text-white sm:p-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/20 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] backdrop-blur">
          <Building2 className="h-3.5 w-3.5" /> Benchmark Residences
        </span>
        <p className="mt-4 max-w-md font-display text-3xl font-semibold leading-tight sm:text-4xl">{heroSlides[active].label}</p>
        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2" role="group" aria-label={`Slide ${active + 1} of ${heroSlides.length}`}>
            {heroSlides.map((slide, index) => (
              <button
                key={slide.image}
                type="button"
                onClick={() => show(index)}
                aria-label={`Show image ${index + 1}: ${slide.label}`}
                aria-current={index === active ? "true" : undefined}
                className={`h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${index === active ? "w-8 bg-white" : "w-4 bg-white/45 hover:bg-white/75"}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => show(active - 1)} aria-label="Previous image" className="grid h-10 w-10 place-items-center rounded-full border border-white/35 bg-black/15 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><ArrowLeft className="h-4 w-4" /></button>
            <button type="button" onClick={() => show(active + 1)} aria-label="Next image" className="grid h-10 w-10 place-items-center rounded-full border border-white/35 bg-black/15 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><ArrowRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function slideDistance(index: number, active: number) {
  const total = heroSlides.length;
  let distance = index - active;
  if (distance > total / 2) distance -= total;
  if (distance < -total / 2) distance += total;
  return distance * 100;
}

function ListingPreview({ listing }: { listing: Listing }) {
  return (
    <article className="home-3d-card group flex min-h-[220px] flex-col rounded-2xl border border-line bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-[#E8EFEC] px-3 py-1 text-xs font-semibold capitalize text-secondary">{listing.kind === "products" ? "Product" : "Service"}</span>
        <span className={`text-xs font-semibold ${listing.available ? "text-success" : "text-muted"}`}>{listing.available ? "Available" : "Unavailable"}</span>
      </div>
      <h3 className="mt-5 line-clamp-1 font-display text-lg font-semibold text-ink">{listing.name}</h3>
      <p className="mt-1 text-sm text-muted">{listing.vendor.name} <span aria-hidden="true">·</span> {listing.category}</p>
      <p className="mt-3 line-clamp-2 flex-1 text-sm leading-6 text-muted">{listing.description}</p>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-sm font-semibold text-ink">{money(listing.unit_price, listing.currency)}{listing.unit_price && listing.unit ? <span className="font-normal text-muted"> / {listing.unit}</span> : null}</span>
        <Link to={listingPath(listing.kind, listing.id)} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-secondary transition group-hover:gap-2.5">
          View listing <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export function HomePage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const role = (user?.role ?? "").trim().toLowerCase();
  const workspacePath = role === "admin" ? "/admin/dashboard" : "/dashboard";
  const workspaceLabel = role === "admin" ? "Admin Portal" : "My workspace";
  const products = useQuery({ queryKey: ["home-marketplace", "products"], queryFn: () => getListings("products", "limit=3") });
  const services = useQuery({ queryKey: ["home-marketplace", "services"], queryFn: () => getListings("services", "limit=3") });
  const listings = [...(products.data?.items ?? []), ...(services.data?.items ?? [])].slice(0, 6);

  return (
    <div className="construction-wall min-h-svh overflow-hidden text-ink">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[76px] max-w-[1440px] flex-wrap items-center justify-between gap-y-2 px-5 sm:px-8">
          <Link to="/" aria-label="AURABUILD home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"><BrandMark compact /></Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
            <a className="transition hover:text-ink" href="#marketplace">Marketplace</a>
            <a className="transition hover:text-ink" href="#platform">For your projects</a>
            <a className="transition hover:text-ink" href="#workflow">How it works</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <Link to="/marketplace" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-area-storefront transition hover:bg-white sm:px-4">Browse marketplace</Link>
            {isLoading ? (
              <span className="px-2 py-2 text-xs text-muted" role="status">Checking session</span>
            ) : isAuthenticated ? (
              <Link to={workspacePath} className="rounded-xl bg-secondary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#34464A]">{workspaceLabel}</Link>
            ) : (
              <>
                <Link to="/login" className="hidden rounded-xl px-3 py-2.5 text-sm font-semibold text-secondary transition hover:bg-white sm:inline-flex">Sign in</Link>
                <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#34464A]">Create account <ArrowRight className="h-4 w-4" /></Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-[1440px] items-center gap-9 px-5 pb-14 pt-9 sm:px-8 sm:pb-20 sm:pt-12 lg:grid-cols-[0.87fr_1.13fr] lg:gap-14 lg:py-14 xl:gap-20">
          <div className="home-intro-enter relative z-10 max-w-2xl py-2 lg:py-6">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-area-storefront"><span className="h-px w-7 bg-area-storefront" /> Benchmark Residences · Sri Lanka</p>
            <h1 className="mt-5 max-w-[620px] font-display text-[38px] font-semibold leading-[1.08] tracking-[-0.045em] text-ink sm:text-5xl xl:text-[62px]">
              Build with confidence. <span className="text-secondary">Source what you need.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
              Find masonry materials and services from vendors. Keep drawings, project details, and estimates organized in one place.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/marketplace" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-area-storefront px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#8F482A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-area-storefront/25">
                Explore the marketplace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to={isAuthenticated ? workspacePath : "/register"} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white px-6 py-3 text-sm font-semibold text-secondary transition hover:border-secondary/30 hover:bg-soft">
                {isAuthenticated ? "Open my workspace" : "Start a project"}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-5 text-xs font-medium text-muted sm:text-sm">
              <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-secondary" /> Masonry products and services</span>
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-secondary" /> Source-led estimates</span>
            </div>
          </div>
          <HeroCarousel />
        </section>

        <section id="marketplace" className="scroll-mt-24 border-y border-line bg-[#EAE8E0] py-14 sm:py-20">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-area-storefront">Marketplace</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">Find the right people and materials.</h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">Browse current product and service listings from marketplace vendors.</p>
              </div>
              <Link to="/marketplace" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-secondary px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#34464A]">
                View all listings <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {listings.length > 0 ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {listings.map((listing) => <ListingPreview key={`${listing.kind}-${listing.id}`} listing={listing} />)}
              </div>
            ) : (
              <div className="mt-8 flex flex-col items-start justify-between gap-5 rounded-2xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:p-8">
                <div className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#E8EFEC] text-secondary"><Search className="h-5 w-5" /></span><div><h3 className="font-semibold text-ink">Browse products and services</h3><p className="mt-1 text-sm text-muted">See available vendor listings in the marketplace.</p></div></div>
                <Link to="/marketplace" className="inline-flex items-center gap-2 text-sm font-semibold text-secondary">Browse listings <ArrowRight className="h-4 w-4" /></Link>
              </div>
            )}
          </div>
        </section>

        <section id="platform" className="scroll-mt-24 mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-area-storefront">For your projects</p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-4xl">Keep every project detail close.</h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted sm:text-base">AURABUILD keeps project files together and makes estimates easier to review.</p>
              <Link to={isAuthenticated ? workspacePath : "/register"} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline">{isAuthenticated ? "Open workspace" : "Create a workspace"}<ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {capabilities.map(({ icon: Icon, title, description }) => (
                <article key={title} className="rounded-2xl border border-line bg-white p-5 sm:p-6">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E8EFEC] text-secondary"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-5 font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="home-workflow-section scroll-mt-24 bg-secondary py-14 text-white sm:py-16">
          <div className="mx-auto grid max-w-[1440px] gap-8 px-5 sm:px-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-center lg:gap-16">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-white/60">How it works</p><h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">A clear path from plans to estimates.</h2></div>
            <div className="grid gap-6 sm:grid-cols-3">
              {[
                ["01", "Create a project", "Start a workspace for the job."],
                ["02", "Upload drawings", "Add plans, specifications, and BOQs."],
                ["03", "Review estimates", "Check details against the source."],
              ].map(([number, title, body]) => (
                <div key={number} className="border-t border-white/25 pt-4">
                  <p className="text-xs font-bold tracking-[0.16em] text-white/55">{number}</p>
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-white/70">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-8 sm:py-16">
          <div className="home-marketplace-cta mx-auto flex max-w-[1440px] flex-col justify-between gap-6 rounded-2xl bg-[#EAE8E0] p-6 sm:flex-row sm:items-center sm:p-9">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-area-storefront">Start here</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink">Ready to find what your project needs?</h2></div>
            <Link to="/marketplace" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-area-storefront px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#8F482A]">Browse marketplace <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
