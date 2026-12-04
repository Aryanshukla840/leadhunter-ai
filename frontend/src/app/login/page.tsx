"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail, Radar, ShieldCheck, Sparkles, Target } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back");
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      subtitle="Your searches, leads, and follow-ups are waiting."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-semibold text-cyan-signal hover:text-white">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="email">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field pl-9"
              placeholder="you@agency.com"
            />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="field-label" htmlFor="password">Password</label>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field px-9"
              placeholder="••••••••"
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
        </div>

        {error ? (
          <div className="rounded-lg border border-rose-400/25 bg-rose-400/8 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        ) : null}

        <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? "Signing in…" : "Sign in"}
          {!busy ? <ArrowRight className="h-4 w-4" /> : null}
        </button>
      </form>

      <div className="mt-6 rounded-xl border border-[rgba(148,180,220,0.10)] bg-[rgba(160,200,255,0.02)] p-3.5">
        <p className="flex items-center gap-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.08em] text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 text-lime-300" /> Session security
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Your session uses an httpOnly cookie. AI keys and provider secrets stay on the server and
          are never exposed to the browser.
        </p>
      </div>
    </AuthLayout>
  );
}

function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-30" />
      <div className="aurora -top-32 left-[10%] h-80 w-96 bg-[#4c8dff]/20" />
      <div className="aurora bottom-0 right-[18%] h-72 w-72 bg-[#38e1ff]/10" />

      {/* Brand panel */}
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
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[rgba(56,225,255,0.16)] bg-[rgba(56,225,255,0.04)] px-3 py-1 font-mono text-[9px] uppercase tracking-[0.06em] text-slate-300">
            <Sparkles className="h-3 w-3 text-cyan-signal" /> From public data to real conversations
          </div>
          <h2 className="font-display text-[34px] font-semibold leading-[1.06] tracking-[-0.04em] text-white">
            Your next client is already on the map.
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
            Discover businesses with a genuine website gap, verify the evidence, and run a clean
            outreach pipeline without spreadsheets.
          </p>
          <div className="mt-8 space-y-3">
            {[
              { icon: Target, text: "Score leads on verified signals, not guesses" },
              { icon: ShieldCheck, text: "Per-user isolation and SSRF-safe link checks" },
              { icon: Radar, text: "Global OpenStreetMap discovery, free to start" },
            ].map((row) => (
              <div key={row.text} className="flex items-center gap-3 text-[12.5px] text-slate-300">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[rgba(56,225,255,0.14)] bg-[rgba(56,225,255,0.04)] text-cyan-signal">
                  <row.icon className="h-3.5 w-3.5" />
                </div>
                {row.text}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-slate-600">
            <span>OSM discovery</span>
            <span className="text-slate-700">/</span>
            <span>SSRF-safe checks</span>
            <span className="text-slate-700">/</span>
            <span>httpOnly session</span>
          </div>
          <p className="text-[10.5px] leading-relaxed text-slate-600">
            Business data © OpenStreetMap contributors. Optional Google Places and OpenAI usage is
            billed by those providers.
          </p>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[380px]">
          <Link href="/" className="mb-8 inline-flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(56,225,255,0.22)] bg-gradient-to-br from-[#4c8dff] to-[#38e1ff]">
              <Radar className="h-4 w-4 text-[#04060a]" />
            </div>
            <span className="font-display text-sm font-semibold text-white">LeadHunter AI</span>
          </Link>
          <p className="label-kicker mb-2">{eyebrow}</p>
          <h1 className="font-display text-[26px] font-semibold tracking-[-0.035em] text-white">{title}</h1>
          <p className="mt-1.5 text-[12.5px] text-slate-400">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-[12px] text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}
