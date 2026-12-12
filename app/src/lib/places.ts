/** Saved practice places. One is active at a time. Progress itself stays keyed by language. */

export type SavedPlace = {
  language: string;
  country: string;
  level: string;
  destination: string;
  date: string | null;
  ids?: string[];
  planId?: string;
};

export type PlaceTrip = { ids?: string[]; planId?: string; destination: string; date: string; language: string; country: string };

export const MAX_PLACES = 8;

export function samePlace(a: { language: string; country: string }, b: { language: string; country: string }) {
  return a.language === b.language && a.country === b.country;
}

export function upsertPlace(places: SavedPlace[], next: SavedPlace, max = MAX_PLACES): SavedPlace[] {
  return [next, ...places.filter((p) => !samePlace(p, next))].slice(0, max);
}

export function removePlace(places: SavedPlace[], target: { language: string; country: string }): SavedPlace[] {
  return places.filter((p) => !samePlace(p, target));
}

/** The countdown for this place, or nothing when they are just practicing. */
export function activeTrip(place: SavedPlace | undefined, countryName: string): PlaceTrip | null {
  if (!place?.date) return null;
  return {
    ...(place.ids && { ids: place.ids }),
    ...(place.planId && { planId: place.planId }),
    destination: place.destination.trim() || countryName,
    date: place.date,
    language: place.language,
    country: place.country,
  };
}

function isSavedPlace(value: unknown): value is SavedPlace {
  if (!value || typeof value !== 'object') return false;
  const p = value as SavedPlace;
  return (
    typeof p.language === 'string' &&
    typeof p.country === 'string' &&
    typeof p.level === 'string' &&
    typeof p.destination === 'string' &&
    (p.date === null || typeof p.date === 'string')
  );
}

/** Fill in places for people who saved a language or a trip before places existed. */
export function hydratePlaces(state: {
  language: string;
  country: string;
  level: string;
  trip: PlaceTrip | null;
  places?: unknown;
}): SavedPlace[] {
  let places = Array.isArray(state.places) ? state.places.filter(isSavedPlace) : [];
  if (state.country && !places.some((p) => samePlace(p, state))) {
    const tripHere = state.trip && samePlace(state.trip, state) ? state.trip : null;
    places = upsertPlace(places, {
      ...tripHere,
      language: state.language,
      country: state.country,
      level: state.level,
      destination: tripHere?.destination ?? '',
      date: tripHere?.date ?? null,
    });
  }
  if (state.trip && !places.some((p) => samePlace(p, state.trip!))) {
    places = upsertPlace(places, {
      ...state.trip,
      language: state.trip.language,
      country: state.trip.country,
      level: state.level,
      destination: state.trip.destination,
      date: state.trip.date,
    });
  }
  return places;
}
