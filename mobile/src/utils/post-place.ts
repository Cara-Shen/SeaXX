import { cityOptions } from './city-options.ts';

// Keep the legacy text format on the wire. Only recognize a complete catalog line at the end.
export function withPlace(body: string, id?: string) {
  const city = cityOptions.find(item => item.id === id);
  return city ? body.trimEnd() + '\n📍 ' + city.label + ' · ' + city.region : body;
}
export function splitPlace(body: string) {
  const index = body.lastIndexOf('\n📍 ');
  const city = index > 0 && cityOptions.find(item => body.slice(index) === withPlace('', item.id));
  return city ? { body: body.slice(0, index), city } : { body, city: undefined };
}

// Older event composers inserted a catalog line at the caret. Never rewrite the stored text.
export function splitDisplayPlace(body: string, event: boolean) {
  const parsed = splitPlace(body);
  if (!event) return parsed;
  if (body.split('\n📍 ').length !== 2) return { body, city: undefined };
  if (parsed.city) return parsed;
  for (const city of cityOptions) {
    const marker = withPlace('', city.id) + '\n';
    const index = body.indexOf(marker);
    if (index > 0 && index + marker.length < body.length) {
      return { city, body: body.slice(0, index) + '\n' + body.slice(index + marker.length) };
    }
  }
  return parsed;
}
