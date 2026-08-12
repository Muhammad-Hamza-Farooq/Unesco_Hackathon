"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HEALTH_CHECK_INTERVAL_MS = 8000;

async function pingHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const response = await fetch("/api/health", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}

export interface ConnectivityState {
  isOnline: boolean;
  isChecking: boolean;
  simulateOffline: boolean;
  effectiveOnline: boolean;
  setSimulateOffline: (value: boolean) => void;
  refresh: () => Promise<void>;
}

export function useConnectivity(): ConnectivityState {
  const [isOnline, setIsOnline] = useState(true);
  const [isChecking, setIsChecking] = useState(true);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    setIsChecking(true);
    const reachable = await pingHealth();
    if (mountedRef.current) {
      setIsOnline(reachable);
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    const handleOnline = () => void refresh();
    const handleOffline = () => {
      setIsOnline(false);
      setIsChecking(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const interval = setInterval(() => {
      void refresh();
    }, HEALTH_CHECK_INTERVAL_MS);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, [refresh]);

  const effectiveOnline = !simulateOffline && isOnline;

  return {
    isOnline,
    isChecking,
    simulateOffline,
    effectiveOnline,
    setSimulateOffline,
    refresh,
  };
}
