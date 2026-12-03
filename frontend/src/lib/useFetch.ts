"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";

interface FetchState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: (silent?: boolean) => Promise<void>;
}

/**
 * Small data hook: fetches on mount/url change, supports polling, and silently
 * refreshes without flashing skeletons.
 */
export function useFetch<T>(
  url: string | null,
  options: { refreshInterval?: number; enabled?: boolean } = {},
): FetchState<T> {
  const { refreshInterval, enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const active = useRef(true);

  const reload = useCallback(
    async (silent = false) => {
      if (!url) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api${url}`, {
          credentials: "include",
          headers: { "X-Requested-With": "XMLHttpRequest" },
        });
        if (!res.ok) {
          let message = `Request failed (${res.status})`;
          try {
            const body = await res.json();
            if (typeof body?.detail === "string") message = body.detail;
          } catch {
            /* ignore */
          }
          throw new ApiError(message, res.status);
        }
        const json = (await res.json()) as T;
        if (active.current) {
          setData(json);
          setError(null);
        }
      } catch (err) {
        if (active.current) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      } finally {
        if (active.current) setLoading(false);
      }
    },
    [url],
  );

  useEffect(() => {
    active.current = true;
    if (!enabled) {
      setLoading(false);
      return;
    }
    void reload();
    let timer: ReturnType<typeof setInterval> | null = null;
    if (refreshInterval && refreshInterval > 0) {
      timer = setInterval(() => void reload(true), refreshInterval);
    }
    return () => {
      active.current = false;
      if (timer) clearInterval(timer);
    };
  }, [reload, refreshInterval, enabled]);

  return { data, error, loading, reload };
}
