/**
 * A short, human place for a memory ("Naga City, Camarines Sur") from a reverse-geocoded address. Pure. The street
 * and house number are left out on purpose: a memory is "where", not a postal address, and it keeps the couple's
 * exact doorstep out of a synced row.
 */

export type GeocodedAddress = {
  name: string | null;
  street: string | null;
  district: string | null;
  city: string | null;
  subregion: string | null;
  region: string | null;
  country: string | null;
};

const PLACE_MAX = 120;
const clean = (value: string | null | undefined) => value?.trim() || null;
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;

/** A landmark name worth leading with: not a house number and not just the street again. */
function landmark(address: GeocodedAddress): string | null {
  const name = clean(address.name);
  if (!name || /^\d+[\w-]*$/.test(name)) return null;
  const street = clean(address.street);
  if (street && (same(name, street) || name.toLowerCase().includes(street.toLowerCase()))) return null;
  return name;
}

export function placeLabel(address: GeocodedAddress | null | undefined): string {
  if (!address) return '';
  const locality = clean(address.city) ?? clean(address.subregion);
  const region = clean(address.region);
  const country = clean(address.country);
  const lead = landmark(address) ?? clean(address.district);

  const parts: string[] = [];
  const add = (part: string | null) => {
    if (part && !parts.some((existing) => same(existing, part))) parts.push(part);
  };
  add(lead);
  add(locality);
  // The next level up: the region when there is a locality, else the country; a country alone also stands.
  if (parts.length < 2) add(locality || lead ? (region ?? country) : region);
  if (parts.length < 2) add(country);
  return parts.slice(0, 2).join(', ').slice(0, PLACE_MAX);
}
