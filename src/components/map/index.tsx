import { lazy, Suspense } from 'react';
import type { SearchMapProps } from './SearchMap';
import { Skeleton } from '../Page';

const SearchMap = lazy(() => import('./SearchMap'));

/** Map is code-split: Leaflet loads only when a map is actually on screen. */
export function LazyMap(props: SearchMapProps) {
  return (
    <Suspense fallback={<Skeleton className={`w-full rounded-[20px] ${props.className ?? 'h-72'}`} />}>
      <SearchMap {...props} />
    </Suspense>
  );
}
export type { MapMarker, SearchMapProps } from './SearchMap';
