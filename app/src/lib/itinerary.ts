import type { Language, Scenario } from './types';

const activities: Record<string, RegExp> = {
  train_ticket: /\b(trains?|rail|shinkansen|jr pass|railway)\b/,
  metro_ticket: /\b(subway|metro|suica|pasmo)\b/,
  airport_shuttle: /\b(airport transfer|shuttle)\b/,
  hotel: /\b(hotels?|ryokan|resort|inn)\b/,
  airbnb_host: /\b(airbnb|vacation rental|vrbo)\b/,
  restaurant: /\b(restaurants?|ramen|sushi|dinner|dining|eating out|lunch|izakaya|omakase)\b/,
  breakfast: /\bbreakfast\b/,
  cafe: /\b(coffee|cafes?|matcha)\b/,
  taxi: /\b(cab|taxis?)\b/,
  car_rental: /\b(rent(?:ing)? (?:a |the )?car|car hire|car rental|rental car)\b/,
  market: /\b(bargain\w*|haggl\w*)\b/,
  how_much: /\b(markets?|shopping|souvenirs?)\b/,
  street_food: /\b(street food|food stalls?)\b/,
  hot_springs: /\b(onsens?|hot springs?)\b/,
  surf_lesson: /\b(surfing|surf lessons?|surf)\b/,
  waterfall: /\bwaterfalls?\b/,
  snorkel_tour: /\bsnorkel\w*\b/,
  ski_rental: /\b(ski\w*|snowboard\w*)\b/,
  museum_ticket: /\bmuseums?\b/,
  cooking_class: /\b(cooking class|sushi making)\b/,
  hike_guide: /\b(hikes?|hiking|trekking)\b/,
  conference_badge: /\b(conference|convention)\b/,
  tour_booking: /\b(tours?|excursions?)\b/,
  bar: /\b(bars?|nightlife|pubs?)\b/,
  bus: /\bbus(es)?\b/,
  ferry: /\bferr(y|ies)\b/,
  bike_rental: /\b(cycling|bikes?|bicycle)\b/,
  zipline: /\bzip[ -]?lin(e|ing)\b/,
  reservation: /\b(restaurant reservation|reserve a table)\b/,
  vegetarian: /\b(vegan|vegetarian)\b/,
  airport_checkin: /\b(flights?|airport|flying)\b/,
};

const cities: Record<string, string[]> = {
  JP: ['tokyo', 'kyoto', 'osaka', 'narita', 'haneda', 'hokkaido', 'hiroshima', 'nara'],
  CR: ['tamarindo', 'la fortuna', 'guanacaste'], MX: ['cancun', 'tulum', 'oaxaca'],
  ES: ['barcelona', 'madrid', 'sevilla'], FR: ['paris', 'lyon'], IT: ['rome', 'venice', 'florence'],
  DE: ['berlin', 'munich'], PT: ['lisbon', 'porto'], KR: ['seoul'], TH: ['bangkok', 'phuket'],
};

export const featured = ['hotel', 'train_ticket', 'restaurant', 'taxi', 'car_rental', 'airbnb_host', 'how_much',
  'tour_booking', 'surf_lesson', 'cafe', 'museum_ticket', 'conference_badge', 'directions', 'repeat_please'];

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\d]+/gu, ' ').trim();

// Return catalog identifiers only. Raw text, booking codes and names never enter saved plans.
export function suggestPlan(input: string, languages: Language[], scenarios: Scenario[]) {
  const words = ' ' + normalize(input) + ' ';
  const destinations = languages.flatMap(language => language.countries.flatMap(country =>
    [normalize(country.name), ...(cities[country.id] ?? [])].some(name => words.includes(' ' + name + ' '))
      ? [{ language, country }] : []));
  const matches = scenarios.flatMap(({ id }) => {
    const index = activities[id] ? words.search(activities[id]) : words.indexOf(' ' + id.replaceAll('_', ' ') + ' ');
    return index < 0 ? [] : [{ id, index }];
  }).sort((a, b) => a.index - b.index);
  return { destinations, ids: matches.map(m => m.id) };
}

export function toggleScene(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
}
