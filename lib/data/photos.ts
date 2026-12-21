// Photos for many listings at once. Server side only.
//
// Every list in the app (browse, a seller's profile, her own listings, "more
// from this seller", the admin queue) used to run one photo query per listing
// (security and performance review, P1). This asks for up to 30 listings'
// photos in one query instead, which is Firestore's limit for "in".
//
// The review's other suggestion, copying the cover URL onto the listing
// document, would remove the photo query altogether, but it adds a field to
// Listing: a data model change, which needs the PRD and Bismah first.

import { adminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "./types";

export type ListingPhoto = { url: string; isCover: boolean; position: number };

/** Firestore answers "in" for at most 30 values per query. */
const IN_LIMIT = 30;

/** Each listing's photos in running order, keyed by listing id. A listing
 *  with no photos is missing from the map. */
export async function photosByListing(listingIds: string[]): Promise<Map<string, ListingPhoto[]>> {
  const ids = [...new Set(listingIds)];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IN_LIMIT) chunks.push(ids.slice(i, i + IN_LIMIT));

  const snaps = await Promise.all(
    chunks.map((chunk) =>
      adminDb().collection(COLLECTIONS.photos).where("listing_id", "in", chunk).get(),
    ),
  );

  const byListing = new Map<string, ListingPhoto[]>();
  for (const snap of snaps) {
    for (const photo of snap.docs) {
      const listingId = photo.get("listing_id") as string;
      const list = byListing.get(listingId) ?? [];
      list.push({
        url: photo.get("url") as string,
        isCover: photo.get("is_cover") === true,
        position: (photo.get("position") as number) ?? 0,
      });
      byListing.set(listingId, list);
    }
  }
  for (const list of byListing.values()) list.sort((a, b) => a.position - b.position);
  return byListing;
}

/** The cover of a sorted photo list: the one she chose, else the first. */
export function coverOf(photos: ListingPhoto[] | undefined): string {
  if (!photos) return "";
  return (photos.find((photo) => photo.isCover) ?? photos[0])?.url ?? "";
}
