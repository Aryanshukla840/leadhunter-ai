"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import type { Lead } from "@/lib/types";
import { scoreTone, WEBSITE_META } from "@/lib/utils";

interface ClusterGroup extends L.FeatureGroup {
  addLayer: (layer: L.Layer) => this;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function LeadMap({
  leads,
  className = "h-[560px]",
  fit = true,
  initialCenter,
}: {
  leads: Lead[];
  className?: string;
  fit?: boolean;
  initialCenter?: [number, number];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<ClusterGroup | null>(null);
  const fittedRef = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: initialCenter || [25, 10],
      zoom: initialCenter ? 11 : 2,
      zoomControl: true,
      attributionControl: true,
      worldCopyJump: true,
      minZoom: 2,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const cluster = (
      L as unknown as { markerClusterGroup: (options?: unknown) => ClusterGroup }
    ).markerClusterGroup({
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      chunkedLoading: true,
    });
    map.addLayer(cluster);

    mapRef.current = map;
    clusterRef.current = cluster;
    setReady(true);

    const resize = () => map.invalidateSize();
    window.setTimeout(resize, 120);

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      fittedRef.current = false;
    };
  }, [initialCenter]);

  useEffect(() => {
    if (!ready || !mapRef.current || !clusterRef.current) return;
    const cluster = clusterRef.current;
    cluster.clearLayers();

    const points = leads.filter(
      (lead) => lead.business.lat !== null && lead.business.lng !== null,
    );

    for (const lead of points) {
      const b = lead.business;
      const tone = scoreTone(lead.lead_score);
      const site = WEBSITE_META[lead.website_status] ?? WEBSITE_META.UNKNOWN;
      const color = site.dot === "bg-amber-400" ? "#e9a94f" : site.dot === "bg-slate-400" ? "#8fa1b8" : site.dot === "bg-cyan-400" ? "#38e1ff" : site.dot === "bg-rose-400" ? "#ff6b81" : "#6e8098";

      const icon = L.divIcon({
        className: "",
        iconSize: [12, 12],
        iconAnchor: [6, 6],
        popupAnchor: [0, -7],
        html: `<span style="display:block;width:12px;height:12px;border-radius:999px;background:${color};box-shadow:0 0 0 2px rgba(4,6,10,0.92), 0 0 12px ${color}88;"></span>`,
      });

      const marker = L.marker([b.lat as number, b.lng as number], { icon, title: b.name });
      const contact = b.phone_e164
        ? `<a href="tel:${escapeHtml(b.phone_e164)}" style="display:inline-block;margin-top:5px;margin-right:8px">Call</a>`
        : "";
      const wa = b.phone_e164
        ? `<a href="https://wa.me/${b.phone_e164.replace(/\D/g, "")}" target="_blank" rel="noopener" style="display:inline-block;margin-top:5px;margin-right:8px">WhatsApp</a>`
        : "";
      marker.bindPopup(
        `<div style="min-width:190px">
          <div style="font-weight:700;font-size:13px;color:#eef4fb;line-height:1.25">${escapeHtml(b.name)}</div>
          <div style="color:#8fa1b8;margin-top:2px">${escapeHtml(b.category || "Business")}</div>
          <div style="color:#5b6b80;margin-top:1px">${escapeHtml([b.city, b.country].filter(Boolean).join(", ") || "Location unknown")}</div>
          <div style="margin-top:6px;display:flex;align-items:center;gap:6px">
            <span style="background:${tone.hex}22;color:${tone.hex};border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700">Score ${lead.lead_score ?? "—"}</span>
            <span style="color:${color};font-size:10px">${escapeHtml(site.short)}</span>
          </div>
          <div style="margin-top:6px">
            <a href="/leads/${lead.id}" style="display:inline-block;margin-top:5px;margin-right:8px">Open lead</a>
            ${contact}
            ${wa}
          </div>
        </div>`,
        { maxWidth: 260 },
      );
      cluster.addLayer(marker);
    }

    if (fit && points.length > 0 && !fittedRef.current) {
      const bounds = L.latLngBounds(
        points.map((lead) => [lead.business.lat as number, lead.business.lng as number] as [number, number]),
      );
      if (points.length === 1) {
        mapRef.current.setView(bounds.getCenter(), 13);
      } else {
        mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
      }
      fittedRef.current = true;
    }
  }, [leads, ready, fit]);

  const mapped = leads.filter((l) => l.business.lat !== null && l.business.lng !== null).length;

  return (
    <div className={`relative overflow-hidden rounded-xl border border-[rgba(148,180,220,0.12)] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-lg border border-[rgba(148,180,220,0.14)] bg-[rgba(4,6,10,0.78)] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.05em] text-slate-400 backdrop-blur">
        {mapped} mapped {mapped === 1 ? "business" : "businesses"} · OpenStreetMap
      </div>
    </div>
  );
}
