"use client";

import { useSyncExternalStore } from "react";
import {
  getAccountEntriesSnapshot,
  getServerAccountEntriesSnapshot,
  subscribeToAccountEntries,
} from "../services/account-api";

export function useAccountEntries() {
  return useSyncExternalStore(
    subscribeToAccountEntries,
    getAccountEntriesSnapshot,
    getServerAccountEntriesSnapshot,
  );
}
