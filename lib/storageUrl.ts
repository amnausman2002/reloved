// Is this URL a listing photo in our own Cloud Storage bucket?
//
// The submit and edit routes take photo URLs from the browser, and the server
// later fetches them (the duplicate check, the admin AI notes) and buyers'
// browsers load them unoptimised. Before this check a seller could send any
// address at all: our server would then visit it from inside Google Cloud, and
// a photo hosted on her own server could be swapped after approval and would
// log every buyer who looked at it.
//
// A download URL from getDownloadURL looks like:
//   https://firebasestorage.googleapis.com/v0/b/<bucket>/o/listings%2F<uid>%2F<name>?alt=media&token=...
// Only that shape, for our bucket, under listings/<uid>/ with one more path
// segment, is accepted. storage.rules is what makes listings/<uid>/ hers.

const STORAGE_HOST = "firebasestorage.googleapis.com";

function bucket(): string {
  return process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "";
}

/** The object path ("listings/<uid>/<name>") of one of our Storage URLs, or
 *  null for anything else. */
function objectPath(url: string): string | null {
  const name = bucket();
  if (!name) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== STORAGE_HOST) return null;
  if (parsed.port || parsed.username || parsed.password) return null;
  const prefix = `/v0/b/${name}/o/`;
  if (!parsed.pathname.startsWith(prefix)) return null;
  try {
    return decodeURIComponent(parsed.pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

/** True for a photo she uploaded herself: listings/<uid>/<one segment>. */
export function isOwnListingPhotoUrl(url: string, uid: string): boolean {
  const path = objectPath(url);
  if (!path) return false;
  const parts = path.split("/");
  return (
    parts.length === 3 &&
    parts[0] === "listings" &&
    parts[1] === uid &&
    parts[2].length > 0 &&
    parts[2] !== "." &&
    parts[2] !== ".."
  );
}

/** True for any listing photo in our bucket, whoever uploaded it. Used before
 *  the server fetches a stored URL, as a second line behind the submit check. */
export function isListingPhotoUrl(url: string): boolean {
  const path = objectPath(url);
  if (!path) return false;
  const parts = path.split("/");
  return parts.length === 3 && parts[0] === "listings" && parts[1].length > 0 && parts[2].length > 0;
}
