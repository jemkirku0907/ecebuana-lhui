"use client";

import { useEffect } from "react";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production" &&
      !window.location.pathname.startsWith("/proxy/") &&
      !window.location.pathname.startsWith("/absproxy/")
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported environments
      });
    }
  }, []);

  return null;
}
