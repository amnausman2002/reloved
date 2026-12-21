import { liveListings, type BrowseListing } from "@/lib/data/browse";
import BrowseClient from "./BrowseClient";

// Browse, with the grid drawn on the server (security and performance review,
// P2). It used to arrive empty and then ask /api/listings, so a buyer waited
// for the page, its JavaScript, the route and Firestore one after another.
//
// Cached for 60 seconds, and the filters live in the URL's query string, which
// only the browser reads (BrowseClient). So a filter tap reuses this cached
// page rather than reading Firestore again. BrowseClient also refreshes the
// list in the background on arrival, so a listing approved or sold a moment
// ago is right within a second either way.

export const revalidate = 60;

async function initialListings(): Promise<BrowseListing[] | null> {
  try {
    return await liveListings();
  } catch (error) {
    // Also reached at build time on a machine without Firestore credentials.
    // The browser fetch is the fallback, so this is never fatal.
    console.error("browse page: server read failed", error);
    return null;
  }
}

export default async function BrowsePage() {
  return <BrowseClient initialListings={await initialListings()} />;
}
