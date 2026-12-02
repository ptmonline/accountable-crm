import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { SearchResults } from "./types";

/** How long typing must pause before a search is sent. */
export const SEARCH_DELAY_MS = 200;

/** The value, once it has stopped changing for `delay` milliseconds. */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Searches every organization, contact and deal by name. Sends nothing for blank text. */
export function useSearch(text: string) {
  const query = text.trim();
  return useQuery({
    queryKey: ["search", query],
    queryFn: () =>
      api.get<SearchResults>(`/search?q=${encodeURIComponent(query)}`),
    enabled: query !== "",
    placeholderData: keepPreviousData,
  });
}
