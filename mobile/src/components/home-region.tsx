import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { selectedCity } from '@/utils/city-options';

type HomeRegion = {
  city: ReturnType<typeof selectedCity>;
  selectCity: (id: string) => void;
};

const HomeRegionContext = createContext<HomeRegion | null>(null);

// Shared only by Home and its city route; the account-keyed root resets it.
// No device location or persistent storage is involved.
export function HomeRegionProvider({ children }: PropsWithChildren) {
  const [cityId, setCityId] = useState('');
  return <HomeRegionContext value={{ city: selectedCity(cityId), selectCity: id => {
    if (selectedCity(id)) setCityId(id);
  } }}>{children}</HomeRegionContext>;
}

export function useHomeRegion() {
  const region = useContext(HomeRegionContext);
  if (!region) throw new Error('HomeRegionProvider is required');
  return region;
}
