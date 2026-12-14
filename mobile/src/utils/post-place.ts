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
