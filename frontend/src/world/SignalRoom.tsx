"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { detectQuality } from "./lib/quality";
import { primaryCta } from "./data";
import "./signal-room.css";

const SECTIONS = [
  { id: "scan", kicker: "01 — THE SCAN", title: "Every city has a shadow internet." },
  { id: "evidence", kicker: "02 — THE EVIDENCE", title: "Evidence before the pitch." },
  { id: "workflow", kicker: "03 — THE WORK", title: "From a cold map to a conversation." },
  { id: "coverage", kicker: "04 — COVERAGE", title: "Pick a city. See what is missing." },
];

export function SignalRoom() {
  const { user } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<{ setPaused: (v: boolean) => void; destroy: () => void } | null>(null);
  const [mode, setMode] = useState<"pending" | "3d" | "static">("pending");
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const cta = primaryCta(user);

  useEffect(() => {
    let alive = true;
    const started = performance.now();
    const timer = window.setInterval(() => {
      if (!alive) return;
      setLoadPct((p) => Math.min(92, p + (p < 55 ? 3 : 1)));
    }, 120);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const probe = document.createElement("canvas");
    const webgl = Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
    if (reduced || !webgl) {
      setMode("static");
      setReady(true);
      setLoadPct(100);
      window.clearInterval(timer);
      return () => {
        alive = false;
        window.clearInterval(timer);
      };
    }

    import("./scene")
      .then(({ mountSignalRoom }) => {
        if (!alive || !canvasRef.current || !rootRef.current) return;
        const quality = detectQuality({
          width: window.innerWidth,
          cores: navigator.hardwareConcurrency || 4,
          dpr: window.devicePixelRatio || 1,
        });
        sceneRef.current = mountSignalRoom({
          canvas: canvasRef.current,
          root: rootRef.current,
          quality,
          onReady: () => {
            const wait = Math.max(0, 900 - (performance.now() - started));
            window.setTimeout(() => {
              if (!alive) return;
              setLoadPct(100);
              setReady(true);
            }, wait);
          },
          onError: () => {
            if (!alive) return;
            setMode("static");
            setLoadPct(100);
            setReady(true);
          },
          onSelectLead: () => {},
        });
        setMode("3d");
      })
      .catch((error) => {
        console.error("Signal Room could not start", error);
        if (alive) {
          setMode("static");
          setLoadPct(100);
          setReady(true);
        }
      });

    return () => {
      alive = false;
      window.clearInterval(timer);
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, []);

  const togglePause = useCallback(() => {
    const next = !paused;
    setPaused(next);
    sceneRef.current?.setPaused(next);
  }, [paused]);

  return (
    <div
      ref={rootRef}
      className="sr-root"
      data-mode={mode}
      data-ready={ready ? "true" : "false"}
      data-phase="0"
      data-motion={paused ? "paused" : "running"}
    >
      <a className="sr-skip" href="#scan">
        Skip to product details
      </a>

      <canvas
        ref={canvasRef}
        id="sr-canvas"
        aria-hidden="true"
        className="sr-canvas"
      />
      <div className="sr-poster" aria-hidden="true" />
      <div className="sr-vignette" aria-hidden="true" />

      <div className="sr-loader" role="status" aria-live="polite">
        <div className="sr-loader-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="sr-mono">
          Calibrating signal <span className="sr-loader-pct">{loadPct}</span>%
        </p>
        <div className="sr-loader-bar">
          <i style={{ width: `${loadPct}%` }} />
        </div>
      </div>
      <noscript>
        <style>{`.sr-loader{display:none}.sr-poster{opacity:1}`}</style>
      </noscript>

      <header className="sr-nav">
        <Link className="sr-brand" href="/" aria-label="LeadHunter AI home">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.1" />
            <path d="M12 1.6v4M12 18.4v4M1.6 12h4M18.4 12h4" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="12" cy="12" r="1.1" fill="currentColor" />
          </svg>
          <span>LeadHunter<span className="sr-brand-ai"> AI</span></span>
        </Link>
        <nav className="sr-nav-links" aria-label="Primary">
          <a href="#scan">The scan</a>
          <a href="#evidence">Evidence</a>
          <a href="#workflow">Workflow</a>
          <a href="#coverage">Coverage</a>
        </nav>
        <div className="sr-nav-actions">
          <Link className="sr-ghost" href="/login">
            Sign in
          </Link>
          <Link className="sr-button" href={cta.href} data-primary-cta data-magnetic>
            {cta.label}
            <ArrowRight size={15} strokeWidth={2.2} />
          </Link>
        </div>
      </header>

      <main className="sr-main">
        <section className="sr-hero" aria-labelledby="sr-title">
          <div className="sr-hero-copy">
            <p className="sr-eyebrow sr-mono">
              Global discovery <span>·</span> Open data <span>·</span> No scraping
            </p>
            <h1 id="sr-title" className="sr-title">
              Find the businesses
              <br />
              the internet <em>left in the dark.</em>
            </h1>
            <p className="sr-lede">
              LeadHunter scans real public business records city by city, isolates the ones
              with no website listed, and hands you the evidence, the score, and the first
              message.
            </p>
            <div className="sr-hero-actions">
              <Link className="sr-button sr-button-lg" href={cta.href} data-primary-cta>
                {cta.label}
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
              <a className="sr-link" href="#scan">
                See the scan
                <ArrowUpRight size={15} strokeWidth={1.8} />
              </a>
            </div>
            <p className="sr-micro sr-mono">
              Free to start <span>·</span> No credit card <span>·</span> Works worldwide
            </p>
          </div>

          <aside className="sr-telemetry" aria-label="Sample scan readout">
            <div className="sr-telemetry-head">
              <span className="sr-mono sr-live">
                <i /> Sample scan
              </span>
              <span className="sr-mono">Barcelona, ES</span>
            </div>
            <dl>
              <div>
                <dt className="sr-mono">Places scanned</dt>
                <dd>12,480</dd>
              </div>
              <div>
                <dt className="sr-mono">No site listed</dt>
                <dd className="sr-amber">1,932</dd>
              </div>
              <div>
                <dt className="sr-mono">Elapsed</dt>
                <dd>04:37</dd>
              </div>
            </dl>
            <p className="sr-telemetry-foot sr-mono">Illustrative feed · not live customer data</p>
          </aside>

          <div className="sr-hint" aria-hidden="true">
            <span className="sr-mono">Drag to steer the scan</span>
            <span className="sr-hint-line" />
            <span className="sr-mono">Scroll to continue</span>
          </div>
        </section>

        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="sr-section">
            <div className="sr-section-inner">
              <p className="sr-kicker sr-mono">{section.kicker}</p>
              <h2>{section.title}</h2>
            </div>
          </section>
        ))}
      </main>

      <button
        type="button"
        className="sr-pause sr-mono"
        onClick={togglePause}
        aria-pressed={paused}
        hidden={mode !== "3d"}
      >
        {paused ? "Resume motion" : "Pause motion"}
      </button>

      <footer className="sr-footer">
        <div>
          <span className="sr-mono">LeadHunter AI</span>
          <p>Global business discovery, evidence first.</p>
        </div>
        <div className="sr-footer-links">
          <Link href="/login">Sign in</Link>
          <Link href="/signup">Start free</Link>
        </div>
        <p className="sr-footer-legal sr-mono">
          Business data © OpenStreetMap contributors (ODbL). Sample data on this page is
          illustrative. 3D engine based on Dioramas (MIT). © 2026 LeadHunter AI.
        </p>
      </footer>
    </div>
  );
}
