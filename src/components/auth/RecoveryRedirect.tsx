"use client";

import { useEffect } from "react";

export function RecoveryRedirect() {
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes("type=recovery") && hash.includes("access_token=")) {
      const locale = window.location.pathname.split("/")[1] || "en";
      window.location.replace(`/${locale}/reset-password${hash}`);
    }
  }, []);
  return null;
}
