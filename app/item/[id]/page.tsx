import type { Metadata } from "next";
import { cache } from "react";
import { getListingForViewer, type ListingDetail } from "@/lib/data/listing";
import { brandLabel } from "@/lib/constants";
import ItemClient from "./ItemClient";

// The item page, drawn on the server for a live listing (security and
// performance review, P2).
//
// It used to arrive as an empty shell that then asked /api/listings/[id] for
// the listing, so a buyer waited for the page, then its JavaScript, then the
// route, then Firestore, then the photos, one after another. Now the listing
// is in the first response, and the link preview WhatsApp shows when someone
// shares an item has its title and cover photo.
//
// Only a live listing is drawn here, read as an anonymous visitor: everything
// in it is already public. A pending or rejected listing is for its seller and
// us only, and the server does not know who is asking without a request
// header (which would turn caching off), so those still load in the browser
// with her sign-in, exactly as before. ItemClient also refreshes a live one
// in the background, so a listing marked sold disappears within a moment.
//
// Cached for 60 seconds per listing, so a burst of buyers from one shared link
// reads Firestore once.

export const revalidate = 60;

// No listing is drawn at build time; each is drawn on its first visit and then
// cached as above. Without this, Next renders the page fresh on every request.
export function generateStaticParams(): { id: string }[] {
  return [];
}

const liveListing = cache(async (id: string): Promise<ListingDetail | null> => {
  try {
    const result = await getListingForViewer(id, { uid: null, isAdmin: false });
    return result.ok && result.listing.status === "live" ? result.listing : null;
  } catch (error) {
    // The browser fetch is the fallback, so a failed read here is not fatal.
    console.error("item page: server read failed", error);
    return null;
  }
});

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const listing = await liveListing(id);
  if (!listing) return { title: "Reloved" };

  const brand =
    listing.brand === "other"
      ? listing.brandOther
      : listing.brand === "unknown"
        ? undefined
        : brandLabel(listing.brand);
  const price = `PKR ${listing.askingPrice.toLocaleString("en-PK")}`;
  const title = `${listing.title} | Reloved`;
  const description = [brand, price, "Preloved on Reloved"].filter(Boolean).join(" · ");
  const cover = (listing.photos.find((photo) => photo.isCover) ?? listing.photos[0])?.url;

  return {
    title,
    description,
    openGraph: {
      title: listing.title,
      description,
      type: "website",
      ...(cover ? { images: [{ url: cover }] } : {}),
    },
  };
}

export default async function ItemPage({ params }: Params) {
  const { id } = await params;
  return <ItemClient initialListing={await liveListing(id)} />;
}
