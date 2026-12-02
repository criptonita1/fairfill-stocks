import "server-only";
import bundle from "@/fixtures/recorded/bundle.json";
import type { CatalogItem } from "./types";

export type RecordedBundle = typeof bundle;

export function recordedBundle(): RecordedBundle {
  return bundle;
}

export function recordedCatalog(): CatalogItem[] {
  return bundle.catalog as CatalogItem[];
}

export function recordedAt(): string {
  return bundle.recordedAt;
}
