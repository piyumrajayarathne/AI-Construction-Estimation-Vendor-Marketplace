import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { BrandMark } from "./BrandMark";
import { ErrorAlert } from "./ErrorAlert";
import { Button } from "./Button";

export const marketInput = "min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm";
export const marketCard = "rounded-2xl border border-line bg-white p-5 shadow-card";
export const marketLink = "font-semibold text-secondary underline underline-offset-4";
export const marketAction = "rounded-xl bg-area-storefront px-4 py-2.5 text-sm font-semibold text-white";

function groupDigits(value: string) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function money(value: string | null, currency: string | null) {
  if (value === null || !currency) return "Price on request";
  const [whole, fraction = ""] = value.split(".");
  return `${currency} ${groupDigits(whole)}.${fraction.padEnd(2, "0")}`;
}

export function displayQuantity(value: string) {
  const [whole, fraction = ""] = value.split(".");
  const significant = fraction.replace(/0+$/, "");
  return significant ? `${groupDigits(whole)}.${significant}` : groupDigits(whole);
}

export function MarketplaceShell({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  return (
    <main className="min-h-svh app-canvas">
      <header className="border-b border-line bg-white px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link to="/" aria-label="AURABUILD home"><BrandMark /></Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm" aria-label="Marketplace">
            <Link className={marketLink} to="/marketplace">Marketplace</Link>
            {user?.role === "customer" && <Link className={marketLink} to="/transactions/orders">My transactions</Link>}
            {user ? (
              <Link className={marketLink} to={user.role === "admin" ? "/admin/dashboard" : "/dashboard"}>
                My workspace
              </Link>
            ) : !isLoading && <Link className={marketLink} to="/login">Sign in</Link>}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">{children}</div>
    </main>
  );
}

export function MarketError({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <div className="space-y-3" role="alert">
      <ErrorAlert title="Marketplace request failed" message={error.message} />
      {retry && <Button onClick={retry}>Retry</Button>}
    </div>
  );
}

export function MarketPagination({ offset, size, hasNext, move }: {
  offset: number; size: number; hasNext: boolean; move: (offset: number) => void;
}) {
  if (!offset && !hasNext) return null;
  return (
    <nav className="flex items-center gap-3" aria-label="Pages">
      <Button disabled={offset === 0} onClick={() => move(offset - size)}>Previous</Button>
      <span>Page {offset / size + 1}</span>
      <Button disabled={!hasNext} onClick={() => move(offset + size)}>Next</Button>
    </nav>
  );
}
