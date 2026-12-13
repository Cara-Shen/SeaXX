export const cityOptions = [
  { id: 'los-angeles', label: '洛杉矶', region: 'Los Angeles, CA', detail: '美国 · 加利福尼亚州', aliases: ['los angeles', 'la', '洛城'] },
  { id: 'new-york', label: '纽约', region: 'New York, NY', detail: '美国 · 纽约州', aliases: ['new york', 'nyc'] },
  { id: 'san-francisco', label: '旧金山', region: 'San Francisco, CA', detail: '美国 · 加利福尼亚州', aliases: ['san francisco', 'sf', '三藩市'] },
  { id: 'san-diego', label: '圣迭戈', region: 'San Diego, CA', detail: '美国 · 加利福尼亚州', aliases: ['san diego', 'sd', '圣地亚哥'] },
  { id: 'shenzhen', label: '深圳', region: '深圳', detail: '中国 · 广东省', aliases: ['shenzhen'] },
  { id: 'shanghai', label: '上海', region: '上海', detail: '中国 · 上海市', aliases: ['shanghai'] },
] as const;

const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
export function findCities(query: string) {
  const value = normalize(query);
  return cityOptions.filter((city) => !value || [city.label, city.region, ...city.aliases].some((label) => normalize(label).includes(value)));
}
// Only a picked catalog entry becomes a feed value. Typing never submits an arbitrary city.
export function selectedCity(id: string) { return cityOptions.find((city) => city.id === id); }
