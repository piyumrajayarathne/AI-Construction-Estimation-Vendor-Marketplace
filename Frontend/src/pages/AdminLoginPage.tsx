import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { ThemeToggle } from "../components/ThemeProvider";
import { ErrorAlert } from "../components/ErrorAlert";
import { useAuth } from "../hooks/useAuth";
import { getErrorMessage } from "../utils/errors";

export function AdminLoginPage() {
  const { loginAdmin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginAdmin({ email: email.trim(), password });
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in to the Admin Portal."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="construction-wall grid min-h-svh place-items-center px-4 py-10">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
        <div className="bg-area-admin px-6 py-7 text-white sm:px-8">
          <BrandMark inverse />
          <div className="mt-8 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10"><ShieldCheck className="h-5 w-5" /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">Secure workspace</p>
              <h1 className="mt-1 font-display text-2xl font-semibold">Admin Portal</h1>
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-white/75">Authorized AURABUILD administrators only.</p>
        </div>
        <form className="space-y-5 p-6 sm:p-8" onSubmit={onSubmit}>
          {error ? <ErrorAlert title="Admin sign-in failed" message={error} /> : null}
          <label className="block text-sm font-semibold text-ink" htmlFor="admin-email">Work email
            <input id="admin-email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm font-normal outline-none focus:border-area-admin focus:ring-2 focus:ring-area-admin/15" placeholder="name@aurabuild.lk" />
          </label>
          <label className="block text-sm font-semibold text-ink" htmlFor="admin-password">Password
            <span className="relative mt-2 block">
              <input id="admin-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-white px-3.5 pr-11 text-sm font-normal outline-none focus:border-area-admin focus:ring-2 focus:ring-area-admin/15" placeholder="Enter your password" />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </span>
          </label>
          <button type="submit" disabled={submitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-area-admin px-4 text-sm font-semibold text-white transition hover:bg-[#303E42] disabled:cursor-wait disabled:opacity-60"><LockKeyhole className="h-4 w-4" />{submitting ? "Signing in…" : "Sign in to Admin Portal"}</button>
          <p className="text-center text-xs leading-5 text-muted">Admin accounts are provisioned by AURABUILD and cannot be self-created.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
            <ThemeToggle />
            <Link to="/" className="font-medium text-muted hover:text-secondary">Back to AURABUILD</Link>
            <Link to="/marketplace" className="font-medium text-muted hover:text-secondary">Public marketplace</Link>
            <Link to="/register" className="font-medium text-secondary hover:underline">Customer or vendor registration</Link>
          </div>
        </form>
      </section>
    </main>
  );
}
