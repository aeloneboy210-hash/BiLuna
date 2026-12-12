"use client";

import { useEffect } from "react";
import { clearOfflineCopy } from "./OfflineSupport";

/** On the sign-in page (where signing out lands): forget the Medicine page saved on this phone for offline use. */
export function ForgetOfflineCopy() {
  useEffect(() => {
    clearOfflineCopy();
  }, []);
  return null;
}
