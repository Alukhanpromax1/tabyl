import { useEffect, useState } from 'react';
import { fetchWater, type WaterSource } from './index';
import { rankWater, type LatLng, type RankedWater } from '../geo';

/** Ranked water bodies around a point (live Overpass → cache → committed GeoJSON). */
export function useWater(center: LatLng | null) {
  const [state, setState] = useState<{ water: RankedWater[]; source: WaterSource | null; loading: boolean }>({
    water: [],
    source: null,
    loading: !!center,
  });
  const key = center ? `${center.lat.toFixed(4)},${center.lng.toFixed(4)}` : '';
  useEffect(() => {
    if (!center) return;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    void fetchWater(center).then(
      ({ features, source }) => alive && setState({ water: rankWater(center, features), source, loading: false }),
      () => alive && setState({ water: [], source: null, loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
