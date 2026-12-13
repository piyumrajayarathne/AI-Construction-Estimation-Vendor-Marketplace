import { Link } from "react-router-dom";
import { BrandMark } from "./BrandMark";

export function Footer() {
  return (
    <footer className="site-footer bg-[#303E42] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-9 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr] md:gap-12">
        <div>
          <Link to="/" aria-label="AURABUILD home" className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <BrandMark compact />
          </Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-white/65">Construction, with clarity.</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">Project estimation and vendor services, in one place.</p>
        </div>
        <nav aria-label="Company navigation">
          <h2 className="text-sm font-semibold">Explore</h2>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-white/75">
            <Link className="footer-link" to="/">Home</Link>
            <Link className="footer-link" to="/marketplace">Marketplace</Link>
            <a className="footer-link" href="/#principles">About</a>
          </div>
        </nav>
        <nav aria-label="Account navigation">
          <h2 className="text-sm font-semibold">Account</h2>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-white/75">
            <Link className="footer-link" to="/login">Login</Link>
            <Link className="footer-link" to="/register">Register</Link>
          </div>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-4 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>&copy; {new Date().getFullYear()} Benchmark Residences</span>
          <span>AURABUILD</span>
        </div>
      </div>
    </footer>
  );
}
