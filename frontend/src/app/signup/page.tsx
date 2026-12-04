"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, Mail, Radar, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";

const PERKS = [
  "Unlimited OpenStreetMap searches",
  "Website opportunity detection",
  "Lead scoring, CRM, and follow-ups",
  "CSV import and CSV/Excel export",
  "AI modules with deterministic fallback",
];

export default function SignupPage() {
  const { user, loading, signup } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await signup(email.trim(), password, fullName.trim());
      toast.success("Workspace ready", "Run your first discovery search.");
      router.replace("/discover");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account");
    } finally {
      setBusy(false);
    }
  };

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : password.length < 12 ? 2 : 3;

  return (
    <div className="relative flex min-h-dvh overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-30" />
      <div className="aurora -top-32 right-[6%] h-80 w-96 bg-[#4c8dff]/20" />
      <div className="aurora bottom-0 left-[12%] h-72 w-72 bg-[#38e1ff]/10" />

      <div className="relative hidden w-[46%] flex-col justify-between border-r border-[rgba(148,180,220,0.08)] bg-[rgba(6,9,15,0.72)] p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(56,225,255,0.22)] bg-gradient-to-br from-[#4c8dff] to-[#38e1ff] shadow-lg shadow-[#38e1ff]/20">
            <Radar className="h-[18px] w-[18px] text-[#04060a]" />
          </div>
          <span className="font-display text-[15px] font-semibold tracking-tight text-white">
            LeadHunter <span className="text-cyan-signal">AI</span>
          </span>
        </Link>

        <div className="max-w-md">
          <h2 className="font-display text-[34px] font-semibold leading-[1.06] tracking-[-0.04em] text-white">
            Set up your acquisition workspace.
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
            One account gives you the full discovery-to-outreach loop. Start free with
            OpenStreetMap, then add your own Google Places or OpenAI key whenever you need it.
          </p>
          <div className="mt-7 space-y-2 border-t border-[rgba(148,180,220,0.08)] pt-6">
            {PERKS.map((perk) => (
              <div key={perk} className="flex items-center gap-2.5 text-[12.5px] text-slate-300">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-lime-400/10 text-lime-300 ring-1 ring-inset ring-lime-400/20">
                  <Check className="h-3 w-3" />
                </span>
                {perk}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-slate-600">
            <span>Free to start</span>
            <span className="text-slate-700">/</span>
            <span>No card required</span>
            <span className="text-slate-700">/</span>
            <span>Your data stays yours</span>
          </div>
          <p className="text-[10.5px] leading-relaxed text-slate-600">
            By creating an account you agree to use public business data responsibly and to comply
            with the terms of any optional provider you enable.
          </p>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[390px]">
          <Link href="/" className="mb-8 inline-flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(56,225,255,0.22)] bg-gradient-to-br from-[#4c8dff] to-[#38e1ff]">
              <Radar className="h-4 w-4 text-[#04060a]" />
            </div>
            <span className="font-display text-sm font-semibold text-white">LeadHunter AI</span>
          </Link>
          <p className="label-kicker mb-2">Get started</p>
          <h1 className="font-display text-[26px] font-semibold tracking-[-0.035em] text-white">Create your account</h1>
          <p className="mt-1.5 text-[12.5px] text-slate-400">Free to start. No credit card required.</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label className="field-label" htmlFor="name">Full name <span className="normal-case tracking-normal text-slate-600">(optional)</span></label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="field pl-9"
                  placeholder="Alex Morgan"
                  autoComplete="name"
                />
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="email">Email address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field pl-9"
                  placeholder="you@agency.com"
                  autoComplete="email"
                />
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="password">Password</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field px-9"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-white"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="mt-1.5 flex gap-1">
                {[1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition ${
                      strength >= i
                        ? i === 1
                          ? "bg-rose-400"
                          : i === 2
                            ? "bg-amber-400"
                            : "bg-lime-400"
                        : "bg-[rgba(148,180,220,0.12)]"
                    }`}
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="confirm">Confirm password</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="confirm"
                  type={show ? "text" : "password"}
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="field pl-9"
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                />
              </div>
            </div>

            {error ? (
              <div className="rounded-lg border border-rose-400/25 bg-rose-400/8 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            ) : null}

            <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Creating workspace…" : "Create account"}
              {!busy ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
            <p className="text-center font-mono text-[8.5px] uppercase tracking-[0.06em] text-slate-600">
              Password strength is checked locally · 8 character minimum
            </p>
          </form>

          <p className="mt-6 text-center text-[12px] text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-cyan-signal hover:text-white">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
