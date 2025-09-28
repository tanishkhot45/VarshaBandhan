// src/components/Calculator/Calculator.tsx
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useContext,
  useMemo,
} from 'react';
import './Calculator.css';

import {
  GoogleMap,
  DrawingManager,
  Marker,
  useJsApiLoader,
} from '@react-google-maps/api';

// Keep your existing icons & UI
import { ReactComponent as AreaIcon } from './icons/area.svg';
import { ReactComponent as SunIcon } from './icons/rain.svg';
import { ReactComponent as Harvest } from './icons/harvest.svg';
import { ReactComponent as Runoff } from './icons/runoff.svg';
import { ReactComponent as Slope } from './icons/slope.svg';
import { ReactComponent as Aquifer } from './icons/aquifer.svg';
import { ReactComponent as Ground } from './icons/ground.svg';
import { ReactComponent as Structure } from './icons/structure.svg';
import { ReactComponent as Feas } from './icons/feas.svg';


import {
  FaRulerCombined,
} from 'react-icons/fa';

// Firebase
import { db } from '../../firebase';
import { collection, addDoc } from 'firebase/firestore';

// Auth
import { AuthContext } from '../../AuthContext';

// Router
import { useNavigate } from 'react-router-dom';

// Static lookups
import aquiferPercentByState from '../../data/aquifer_percent_by_state.json';
import gwDepthByState from '../../data/groundwater_depth_by_state.json';

// Google Maps
const googleMapsApiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';
const libraries: ('drawing' | 'geometry' | 'places' | 'visualization')[] = [
  'drawing',
  'geometry',
  'places',
];

type HydroSetting = 'Hard Rock' | 'Alluvium' | 'Mixed/Unknown';
type FeasibilityStatus =
  | 'Feasible'
  | 'Feasible with Mitigations'
  | 'Not Feasible / Redesign';

type HydroInfo = {
  hydro: HydroSetting;
  principalAquifer: string;
};

type AdminArea = { state: string | null; district: string | null };

const DATAGOV_KEY = process.env.REACT_APP_DATAGOV_API_KEY || '';
const CGWB_DATASET_ID = process.env.REACT_APP_CGWB_WELL_DATASET_ID || ''; // optional

// ---------------------- DESIGN CONSTANTS ----------------------
const DESIGN_RETENTION_S = 20 * 60; // 20 min buffering
const VOID_RATIO = 0.35; // gravel void fraction
const PIT_DEPTH_M = 2.0; // default
const PIT_MIN_SIDE_M = 1.2;
const PIT_MAX_SIDE_M = 3.0;

const TRENCH_WIDTH_M = 0.6;
const TRENCH_DEPTH_M = 1.5;
const TRENCH_MIN_LEN_M = 3;
const TRENCH_MAX_LEN_M = 30;

const SHAFT_DIA_M = 0.3;
const SHAFT_DEPTH_M = 15;
// --------------------------------------------------------------

const Calculator: React.FC = () => {
  const { user } = useContext(AuthContext);
  const userId = user ? user.uid : null;

  // ======= STATE =======
  const [areaResult, setAreaResult] = useState<number>(0);
  const [annualRainMM, setAnnualRainMM] = useState<number>(0);
  const [harvestableKL, setHarvestableKL] = useState<number>(0);
  const [peakRunoffLps, setPeakRunoffLps] = useState<number>(0);
  const [slopePercent, setSlopePercent] = useState<number>(0);
  const [recommendedStructure, setRecommendedStructure] = useState<string>('—');
  const [feasibilityStatus, setFeasibilityStatus] = useState<string>('—');
  const [principalAquifer, setPrincipalAquifer] = useState<string>('—');
  const [gwDepthM, setGwDepthM] = useState<number | null>(null);
  const [gwDepthSource, setGwDepthSource] = useState<string>('');
  const [recommendedDims, setRecommendedDims] = useState<string>('—');

  // Map
  const [mapCenter, setMapCenter] = useState({ lat: 28.6139, lng: 77.209 });
  const [markerPosition, setMarkerPosition] =
    useState<google.maps.LatLngLiteral | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [drawingManagerRef, setDrawingManagerRef] =
    useState<google.maps.drawing.DrawingManager | null>(null);
  const [selectedPolygon, setSelectedPolygon] =
    useState<google.maps.Polygon | null>(null);

  // Services
  const elevationServiceRef =
    useRef<google.maps.ElevationService | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);

  // UI
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const { isLoaded, loadError } = useJsApiLoader({ googleMapsApiKey, libraries });

  const mapOptions = useMemo<google.maps.MapOptions>(
    () => ({
      styles: [
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        { featureType: 'water', stylers: [{ color: '#aadaff' }] },
      ],
      disableDefaultUI: true,
      zoomControl: true,
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
    }),
    []
  );

  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    elevationServiceRef.current = new google.maps.ElevationService();
    geocoderRef.current = new google.maps.Geocoder();
  }, []);

  const drawingManagerOptions =
    useMemo<google.maps.drawing.DrawingManagerOptions>(() => {
      if (!isLoaded || !window.google) return { drawingControl: false };
      return {
        drawingControl: true,
        drawingControlOptions: {
          position: window.google.maps.ControlPosition.TOP_CENTER,
          drawingModes: [window.google.maps.drawing.OverlayType.POLYGON],
        },
        polygonOptions: { editable: true, draggable: true },
      };
    }, [isLoaded]);

  // ======= HELPERS =======
  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

  const getPolygonCentroid = (
    polygon: google.maps.Polygon
  ): google.maps.LatLng | null => {
    const path = polygon.getPath();
    let latSum = 0;
    let lngSum = 0;
    const n = path.getLength();
    if (!n) return null;
    for (let i = 0; i < n; i++) {
      const p = path.getAt(i);
      latSum += p.lat();
      lngSum += p.lng();
    }
    return new google.maps.LatLng(latSum / n, lngSum / n);
  };

  const normalize = (s: string | undefined | null) =>
    (s || '').replace(/\s+/g, ' ').trim();

  const normalizeState = (raw: string) => {
    const s = normalize(raw);
    const map: Record<string, string> = {
      'NCT of Delhi': 'Delhi',
      'Jammu and Kashmir': 'Jammu & Kashmir',
      'Dadra and Nagar Haveli and Daman and Diu':
        'Dadra & Nagar Haveli and Daman & Diu',
    };
    return map[s] || s;
  };

  const reverseGeocodeAdmin = async (
    lat: number,
    lon: number
  ): Promise<AdminArea> =>
    new Promise((resolve) => {
      const g = geocoderRef.current;
      if (!g) return resolve({ state: null, district: null });
      g.geocode({ location: { lat, lng: lon } }, (results, status) => {
        if (status !== 'OK' || !results)
          return resolve({ state: null, district: null });
        let state: string | null = null;
        let district: string | null = null;
        for (const r of results) {
          const comps = r.address_components || [];
          const st = comps.find((c) =>
            c.types.includes('administrative_area_level_1')
          )?.long_name;
          const dist = comps.find((c) =>
            c.types.includes('administrative_area_level_2')
          )?.long_name;
          if (st && !state) state = normalizeState(st);
          if (dist && !district) district = normalize(dist);
        }
        resolve({ state, district });
      });
    });

  // ======= SLOPE =======
  const getSlopePercentGoogle = (lat: number, lon: number): Promise<number> =>
    new Promise((resolve) => {
      const svc = elevationServiceRef.current;
      if (!svc) return resolve(0);
      const deltaMeters = 60;
      const dLat = deltaMeters / 111320;
      const dLon = deltaMeters / (111320 * Math.cos((lat * Math.PI) / 180));
      const locations = [
        { lat, lng: lon },
        { lat: lat + dLat, lng: lon },
        { lat, lng: lon + dLon },
      ];
      svc.getElevationForLocations({ locations }, (results, status) => {
        if (status !== 'OK' || !results || results.length < 3) return resolve(0);
        const z0 = results[0].elevation ?? 0;
        const zLat = results[1].elevation ?? z0;
        const zLon = results[2].elevation ?? 0;
        const dz_dlat = (zLat - z0) / deltaMeters;
        const dz_dlon = (zLon - z0) / deltaMeters;
        const slope = Math.sqrt(dz_dlat * dz_dlat + dz_dlon * dz_dlon) * 100;
        resolve(isFinite(slope) ? slope : 0);
      });
    });

  const getSlopePercentOpenMeteo = async (
    lat: number,
    lon: number
  ): Promise<number> => {
    try {
      const deltaMeters = 60;
      const dLat = deltaMeters / 111320;
      const dLon = deltaMeters / (111320 * Math.cos((lat * Math.PI) / 180));
      const qs = [
        `latitude=${lat}&longitude=${lon}`,
        `latitude=${lat + dLat}&longitude=${lon}`,
        `latitude=${lat}&longitude=${lon + dLon}`,
      ].join('&');
      const res = await fetch(`https://api.open-meteo.com/v1/elevation?${qs}`);
      const j = await res.json();
      const elev: number[] = j?.elevation;
      if (!Array.isArray(elev) || elev.length < 3) return 0;
      const [z0, zLat, zLon] = [
        elev[0] ?? 0,
        elev[1] ?? elev[0] ?? 0,
        elev[2] ?? elev[0] ?? 0,
      ];
      const dz_dlat = (zLat - z0) / deltaMeters;
      const dz_dlon = (zLon - z0) / deltaMeters;
      const slope = Math.sqrt(dz_dlat * dz_dlat + dz_dlon * dz_dlon) * 100;
      return isFinite(slope) ? slope : 0;
    } catch {
      return 0;
    }
  };

  const getSlopePercentFallback = async (
    lat: number,
    lon: number
  ): Promise<number> => {
    const delta = 0.0005;
    const q = `${lat},${lon}|${lat + delta},${lon}|${lat},${lon + delta}`;
    try {
      const res = await fetch(
        `https://api.opentopodata.org/v1/srtm90m?locations=${q}`
      );
      const data = await res.json();
      const r = data?.results;
      if (!r || r.length < 3) return 0;
      const z0 = r[0]?.elevation ?? 0,
        zLat = r[1]?.elevation ?? 0,
        zLon = r[2]?.elevation ?? 0;
      const mPerDegLat = 111320,
        mPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);
      const dz_dlat = (zLat - z0) / (delta * mPerDegLat);
      const dz_dlon = (zLon - z0) / (delta * mPerDegLon);
      const slope = Math.sqrt(dz_dlat * dz_dlat + dz_dlon * dz_dlon) * 100;
      return isFinite(slope) ? slope : 0;
    } catch {
      return 0;
    }
  };

  // ======= RAINFALL =======
  const getAnnualRainfallMM = async (lat: number, lon: number): Promise<number> => {
    const powerUrl = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=SB&longitude=${lon}&latitude=${lat}&format=JSON`;
    try {
      const res = await fetch(powerUrl);
      const data = await res.json();
      const monthly = data?.properties?.parameter?.PRECTOTCORR;
      if (monthly) {
        const days: Record<string, number> = {
          JAN: 31, FEB: 28.25, MAR: 31, APR: 30, MAY: 31, JUN: 30,
          JUL: 31, AUG: 31, SEP: 30, OCT: 31, NOV: 30, DEC: 31,
        };
        let annual = 0;
        for (const [mon, val] of Object.entries<number>(monthly))
          annual += (val ?? 0) * (days[mon] ?? 30);
        if (annual > 0) return annual;
      }
    } catch {}
    try {
      const res2 = await fetch(
        `https://archive-api.open-meteo.com/v1/era5?latitude=${lat}&longitude=${lon}&start_date=1995-01-01&end_date=2024-12-31&monthly=precipitation_sum&timezone=UTC`
      );
      const j = await res2.json();
      const m = (j?.monthly?.precipitation_sum as number[]) || [];
      const t = (j?.monthly?.time as string[]) || [];
      if (m.length && m.length === t.length) {
        const byYear: Record<string, number> = {};
        for (let i = 0; i < t.length; i++) {
          const y = t[i].slice(0, 4);
          byYear[y] = (byYear[y] ?? 0) + (m[i] ?? 0);
        }
        const yrs = Object.keys(byYear);
        const total = yrs.reduce((a, y) => a + byYear[y], 0);
        return total / yrs.length || 0;
      }
    } catch {}
    return 0;
  };

  // ======= Aquifer from Macrostrat (fallback) =======
  const inferAquiferLabelFromText = (text: string): string => {
    const t = (text || '').toLowerCase();
    if (/(alluv|unconsolidated|colluv|fluvial|delta|silt|sand|clay|gravel)/i.test(t))
      return 'Alluvium (porous)';
    if (/(basalt|trap|deccan|dolerite|andesite|rhyolite)/i.test(t))
      return 'Basalt (fractured)';
    if (/(sandstone|arenite)/i.test(t)) return 'Sandstone (porous)';
    if (/(limestone|dolomite|karst)/i.test(t))
      return 'Limestone/Dolomite (karstic)';
    if (/(granite|gneiss|schist|quartzite|charnock|diorite|gabbro)/i.test(t))
      return 'Crystalline hard rock (fractured)';
    if (/(laterite|lateritic)/i.test(t)) return 'Laterite';
    if (/(shale|mudstone|siltstone)/i.test(t))
      return 'Shale/Siltstone (low flow)';
    return 'Mixed/Unknown';
  };

  const getHydroInfoFromMacrostrat = async (
    lat: number,
    lon: number
  ): Promise<HydroInfo> => {
    try {
      const res = await fetch(
        `https://macrostrat.org/api/v2/units/map?lat=${lat}&lng=${lon}`
      );
      const data = await res.json();
      const units = data?.success && data?.data?.units ? data.data.units : [];
      const lith = (units?.[0]?.lith || '').toString();
      const strat = (units?.[0]?.strat_name || '').toString();
      const text = `${lith} ${strat}`;
      const isAlluv =
        /(alluv|unconsolidated|silt|sand|clay|gravel|colluv|fluvial)/i.test(text);
      const isHardRock =
        /(basalt|granite|gneiss|schist|quartzite|dolerite|diorite|rhyolite|andesite)/i.test(text);
      let hydro: HydroSetting = 'Mixed/Unknown';
      if (isAlluv && !isHardRock) hydro = 'Alluvium';
      else if (isHardRock && !isAlluv) hydro = 'Hard Rock';
      const principalAquifer = inferAquiferLabelFromText(text);
      return { hydro, principalAquifer };
    } catch {
      return { hydro: 'Mixed/Unknown', principalAquifer: 'Mixed/Unknown' };
    }
  };

  // ======= State-% Aquifer lookup =======
  const dominantAquiferFromState = (
    state: string | null
  ): { label: string; percent?: number } | null => {
    if (!state) return null;
    const rec = (aquiferPercentByState as any)[state];
    if (!rec || typeof rec !== 'object' || Object.keys(rec).length === 0)
      return null;
    let bestLabel = '';
    let bestPct = -1;
    for (const [label, pct] of Object.entries<number>(rec)) {
      if (typeof pct === 'number' && pct > bestPct) {
        bestPct = pct;
        bestLabel = label;
      }
    }
    if (bestLabel)
      return {
        label: bestLabel,
        percent: bestPct >= 0 ? Math.round(bestPct) : undefined,
      };
    return null;
  };

  const hydroSettingFromAquiferLabel = (label: string): HydroSetting => {
    if (/alluv/i.test(label)) return 'Alluvium';
    if (
      /basalt|trap|granite|gneiss|schist|quartzite|crystalline|hard rock|dolerite|rhyolite|andesite/i.test(
        label
      )
    )
      return 'Hard Rock';
    return 'Mixed/Unknown';
  };

  // ======= Groundwater Depth (CGWB → fallback JSON) =======
  const median = (arr: number[]) => {
    const a = arr.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };

  const getGWDepthFromDataGov = async (
    state: string | null,
    district: string | null,
    season: 'Pre-monsoon' | 'Post-monsoon'
  ): Promise<number | null> => {
    if (!DATAGOV_KEY || !CGWB_DATASET_ID || !state) return null;

    const FIELD = {
      state: ['state', 'statename', 'state_name', 'stname'],
      district: ['district', 'districtname', 'district_name', 'distname'],
      season: ['season', 'seas', 'monitoring_season'],
      wl: [
        'water_level',
        'gw_level',
        'waterlevel',
        'water_level_m_bgl',
        'depth_to_water_level',
        'dtw_m_bgl',
      ],
    };

    const enc = (v: string) => encodeURIComponent(v);
    const tries: string[] = [];
    for (const st of FIELD.state) {
      for (const ss of FIELD.season) {
        const base = `https://api.data.gov.in/resource/${CGWB_DATASET_ID}?api-key=${DATAGOV_KEY}&format=json&limit=5000`;
        let url = `${base}&filters[${st}]=${enc(state)}&filters[${ss}]=${enc(
          season
        )}`;
        if (district) {
          for (const d of FIELD.district) {
            tries.push(`${url}&filters[${d}]=${enc(district)}`);
          }
        } else {
          tries.push(url);
        }
      }
    }

    for (const url of tries) {
      try {
        const res = await fetch(url);
        const j = await res.json();
        const recs: any[] = j?.records || [];
        if (!recs.length) continue;
        const wlKey = Object.keys(recs[0]).find((k) =>
          FIELD.wl.includes(k.toLowerCase())
        );
        if (!wlKey) continue;
        const values: number[] = recs
          .map((r) => parseFloat(r[wlKey]))
          .filter((v) => Number.isFinite(v) && v >= 0 && v < 200);
        const med = median(values);
        if (med != null) return med;
      } catch {}
    }
    return null;
  };

  const getGWDepthFromLookup = (
    state: string | null,
    season: 'Pre-monsoon' | 'Post-monsoon'
  ): number | null => {
    if (!state) return null;
    const rec = (gwDepthByState as any)[state];
    if (!rec) return null;
    const key = season === 'Pre-monsoon' ? 'pre_monsoon_avg' : 'post_monsoon_avg';
    const v = rec[key];
    return typeof v === 'number' ? v : null;
  };

  // ======= HYDRO CALCS =======
  const getRunoffCoefficient = (hydro: HydroSetting) =>
    hydro === 'Alluvium' ? 0.8 : 0.85;

  const estimateIntensity = (annualMM: number): number =>
    annualMM >= 2500 ? 75 : annualMM >= 1500 ? 50 : 25;

  const chooseStructure = (
    hydro: HydroSetting,
    areaM2: number,
    annualMM: number
  ): string => {
    if (hydro === 'Hard Rock')
      return areaM2 > 150 ? 'Recharge Shaft / Borewell Recharge' : 'Recharge Pit';
    if (hydro === 'Alluvium')
      return areaM2 > 150 ? 'Recharge Trench' : 'Recharge Pit';
    if (annualMM > 1800 && areaM2 > 150) return 'Recharge Trench';
    return 'Recharge Pit';
  };

  const computeFeasibilityStatus = (
    areaM2: number,
    annualMM: number,
    slopePct: number,
    hydro: HydroSetting,
    peakLps: number
  ): FeasibilityStatus => {
    let score = 100;
    if (areaM2 < 50) score -= 30;
    else if (areaM2 < 75) score -= 15;

    if (annualMM < 400) score -= 30;
    else if (annualMM < 800) score -= 10;

    if (slopePct > 20) score -= 25;
    else if (slopePct > 10) score -= 10;

    if (hydro === 'Hard Rock') score -= 10;
    else if (hydro === 'Alluvium') score += 5;

    if (peakLps > 15) score -= 10;

    if (score >= 70) return 'Feasible';
    if (score < 50) return 'Not Feasible / Redesign';
    return 'Feasible with Mitigations';
  };

  // ======= DIMENSIONING =======
  const infiltrationRateMPerHr = (hydro: HydroSetting) => {
    if (hydro === 'Alluvium') return 0.10; // 100 mm/hr
    if (hydro === 'Hard Rock') return 0.02; // 20 mm/hr
    return 0.05; // 50 mm/hr
  };

  const formatOneDecimal = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

  const computeRecommendedDimensions = (
    structure: string,
    hydro: HydroSetting,
    Q_lps: number
  ): string => {
    if (!Q_lps || Q_lps <= 0) return '—';
    const Q_m3s = Q_lps / 1000;
    const V_eff = Q_m3s * DESIGN_RETENTION_S;
    const V_geom = V_eff / VOID_RATIO;

    const k_mps = infiltrationRateMPerHr(hydro) / 3600;

    // Pit
    if (/pit/i.test(structure) && !/shaft/i.test(structure)) {
      const depth = clamp(PIT_DEPTH_M, 1.5, 2.5);
      let side = Math.sqrt(V_geom / depth);
      side = clamp(side, PIT_MIN_SIDE_M, PIT_MAX_SIDE_M);

      const area = side * side + 4 * side * depth;
      let Q_inf = k_mps * area; // m3/s
      let n = 1;
      const target = 0.5 * Q_m3s;
      if (Q_inf < target && Q_inf > 0) {
        n = Math.ceil(target / Q_inf);
        const sideEach = Math.sqrt((V_geom / n) / depth);
        side = clamp(sideEach, PIT_MIN_SIDE_M, PIT_MAX_SIDE_M);
      }
      return n > 1
        ? `Recharge Pit: ${formatOneDecimal(side)} × ${formatOneDecimal(
            side
          )} × ${formatOneDecimal(depth)} m (×${n})`
        : `Recharge Pit: ${formatOneDecimal(side)} × ${formatOneDecimal(
            side
          )} × ${formatOneDecimal(depth)} m`;
    }

    // Trench
    if (/trench/i.test(structure)) {
      const W = TRENCH_WIDTH_M;
      const D = TRENCH_DEPTH_M;
      let L = V_geom / (W * D);
      L = Math.max(L, TRENCH_MIN_LEN_M);

      const A_per_m = W + 2 * D;
      const Q_inf_per_m = (infiltrationRateMPerHr(hydro) / 3600) * A_per_m;
      const target = 0.5 * Q_m3s;
      const L_needed = Q_inf_per_m > 0 ? target / Q_inf_per_m : L;
      L = Math.max(L, L_needed);

      let n = 1;
      if (L > TRENCH_MAX_LEN_M) {
        n = Math.ceil(L / TRENCH_MAX_LEN_M);
        L = L / n;
      }

      return n > 1
        ? `Recharge Trench: ${formatOneDecimal(W)} × ${formatOneDecimal(
            D
          )} × ${formatOneDecimal(L)} m (×${n})`
        : `Recharge Trench: ${formatOneDecimal(W)} × ${formatOneDecimal(
            D
          )} × ${formatOneDecimal(L)} m`;
    }

    // Shaft + desilting pit
    const depthPit = clamp(PIT_DEPTH_M, 1.5, 2.5);
    let sidePit = Math.sqrt((V_geom) / depthPit);
    sidePit = clamp(sidePit, 1.2, 2.0);
    return `Recharge Shaft Ø${formatOneDecimal(SHAFT_DIA_M)} × ${formatOneDecimal(
      SHAFT_DEPTH_M
    )} m + Pit ${formatOneDecimal(sidePit)} × ${formatOneDecimal(
      sidePit
    )} × ${formatOneDecimal(depthPit)} m`;
  };

  // ======= MAIN CALC PIPELINE =======
  const calculateHydroMetrics = useCallback(
    async (areaM2: number, polygon: google.maps.Polygon) => {
      const centroid = getPolygonCentroid(polygon);
      if (!centroid) return;

      const lat = centroid.lat();
      const lon = centroid.lng();

      const { state, district } = await reverseGeocodeAdmin(lat, lon);

      // 1) Slope
      let slopePct = await getSlopePercentGoogle(lat, lon);
      if (!slopePct || slopePct <= 0)
        slopePct = await getSlopePercentOpenMeteo(lat, lon);
      if (!slopePct || slopePct <= 0)
        slopePct = await getSlopePercentFallback(lat, lon);
      setSlopePercent(slopePct);

      // 2) Rainfall
      const rainMM = await getAnnualRainfallMM(lat, lon);
      setAnnualRainMM(rainMM);

      // 3) Aquifer (state % → fallback Macrostrat)
      const dom = dominantAquiferFromState(state);
      let hydroSetting: HydroSetting = 'Mixed/Unknown';
      let aquiferLabel: string = 'Mixed/Unknown';
      if (dom) {
        aquiferLabel =
          dom.percent != null ? `${dom.label} (${dom.percent}%)` : dom.label;
        hydroSetting = hydroSettingFromAquiferLabel(dom.label);
      } else {
        const h = await getHydroInfoFromMacrostrat(lat, lon);
        aquiferLabel = h.principalAquifer;
        hydroSetting = h.hydro;
      }
      setPrincipalAquifer(aquiferLabel);

      // 4) Groundwater Depth (pre-monsoon)
      let gwDepth = await getGWDepthFromDataGov(state, district, 'Pre-monsoon');
      let gwSrc = '';
      if (gwDepth != null) {
        gwSrc = 'CGWB (median of wells)';
      } else {
        gwDepth = getGWDepthFromLookup(state, 'Pre-monsoon');
        gwSrc = gwDepth != null ? 'CGWB State Avg' : '';
      }
      setGwDepthM(gwDepth);
      setGwDepthSource(gwSrc);

      // 5) Harvestable volume
      const C = getRunoffCoefficient(hydroSetting);
      const harvestLiters = areaM2 * rainMM * C;
      const harvestKL = harvestLiters / 1000;
      setHarvestableKL(harvestKL);

      // 6) Peak runoff
      const I = estimateIntensity(rainMM);
      const Q_lps = (C * I * areaM2) / 3600;
      setPeakRunoffLps(Q_lps);

      // 7) Structure & Dimensions
      const structure = chooseStructure(hydroSetting, areaM2, rainMM);
      setRecommendedStructure(structure);
      const dims = computeRecommendedDimensions(structure, hydroSetting, Q_lps);
      setRecommendedDims(dims);

      // 8) Feasibility
      const feas = computeFeasibilityStatus(
        areaM2, rainMM, slopePct, hydroSetting, Q_lps
      );
      setFeasibilityStatus(feas);

      // 9) Save
      if (userId) {
        const payload = {
          lat, lon, state, district,
          area_m2: areaM2,
          annual_rain_mm: rainMM,
          harvestable_kl_yr: harvestKL,
          peak_runoff_lps: Q_lps,
          slope_percent: slopePct,
          hydro_setting: hydroSetting,
          principal_aquifer: aquiferLabel,
          gw_depth_m_bgl: gwDepth,
          gw_depth_source: gwSrc,
          recommended_structure: structure,
          recommended_dimensions: dims,
          feasibility_status: feas,
          timestamp: new Date().toISOString(),
        };
        try {
          const ref = collection(db, 'users', userId, 'varshabandhan_calculations');
          await addDoc(ref, payload);
          console.log('VarshaBandhan data saved.');
        } catch (e) {
          console.error('Save failed:', e);
          alert('Failed to save your calculation. Please try again.');
        }
      }
    },
    [userId]
  );

  // ======= AREA + POLYGON LISTENERS =======
  const calculateArea = useCallback(
    async (polygon: google.maps.Polygon) => {
      const area = google.maps.geometry.spherical.computeArea(polygon.getPath());
      setAreaResult(area);
      await calculateHydroMetrics(area, polygon);
    },
    [calculateHydroMetrics]
  );

  const addPolygonListeners = useCallback(
    (polygon: google.maps.Polygon) => {
      polygon.getPath().addListener('set_at', () => calculateArea(polygon));
      polygon.getPath().addListener('insert_at', () => calculateArea(polygon));
      polygon.addListener('dragend', () => calculateArea(polygon));
    },
    [calculateArea]
  );

  const saveLocationToFirebase = useCallback(
    async (latitude: number, longitude: number) => {
      if (!userId) return;
      try {
        const locationData = { latitude, longitude, timestamp: new Date().toISOString() };
        const locationsRef = collection(db, 'users', userId, 'locations');
        await addDoc(locationsRef, locationData);
        console.log('Location saved.');
      } catch (error) {
        console.error('Error saving location data:', error);
        alert('Failed to save your location. Please try again.');
      }
    },
    [userId]
  );

  const onPolygonComplete = useCallback(
    (polygon: google.maps.Polygon) => {
      if (selectedPolygon) selectedPolygon.setMap(null);
      setSelectedPolygon(polygon);
      calculateArea(polygon);
      addPolygonListeners(polygon);
      const centroid = getPolygonCentroid(polygon);
      if (centroid) saveLocationToFirebase(centroid.lat(), centroid.lng());
      if (drawingManagerRef) drawingManagerRef.setDrawingMode(null);
    },
    [selectedPolygon, calculateArea, addPolygonListeners, drawingManagerRef, saveLocationToFirebase]
  );

  // ======= GEOCODING =======
  const geocodeAddress = () => {
    const address = addressInputRef.current?.value;
    if (!address) {
      alert('Please enter a location.');
      return;
    }
    const geocoder = geocoderRef.current || new google.maps.Geocoder();
    geocoder.geocode({ address }, (results, status) => {
      if (status === 'OK' && results) {
        const loc = results[0].geometry.location;
        setMapCenter(loc.toJSON());
        setMarkerPosition(loc.toJSON());
        saveLocationToFirebase(loc.lat(), loc.lng());

        if (mapRef.current) {
          mapRef.current.panTo(loc);
          const currentZoom = mapRef.current.getZoom() || 2;
          const targetZoom = 20;
          smoothZoom(mapRef.current, targetZoom, currentZoom);
        }
      } else {
        alert('Geocode failed: ' + status);
      }
    });
  };

  const smoothZoom = (map: google.maps.Map, targetZoom: number, currentZoom: number) => {
    if (currentZoom >= targetZoom) return;
    google.maps.event.addListenerOnce(map, 'zoom_changed', () => {
      smoothZoom(map, targetZoom, currentZoom + 1);
    });
    setTimeout(() => { map.setZoom(currentZoom); }, 80);
  };

  // Fullscreen resize fix
  useEffect(() => {
    const handleResize = () => {
      if (mapRef.current) {
        google.maps.event.trigger(mapRef.current, 'resize');
        if (markerPosition) mapRef.current.setCenter(markerPosition);
      }
    };
    document.addEventListener('fullscreenchange', handleResize);
    document.addEventListener('webkitfullscreenchange', handleResize);
    document.addEventListener('mozfullscreenchange', handleResize);
    document.addEventListener('MSFullscreenChange', handleResize);
    return () => {
      document.removeEventListener('fullscreenchange', handleResize);
      document.removeEventListener('webkitfullscreenchange', handleResize);
      document.removeEventListener('mozfullscreenchange', handleResize);
      document.removeEventListener('MSFullscreenChange', handleResize);
    };
  }, [markerPosition]);

  if (loadError) return <div>Error loading Google Maps</div>;
  if (!isLoaded) return <div>Loading Map...</div>;

  const handleCalculateClick = () => {
    setErrorMessage('');
    if (!markerPosition && !selectedPolygon) {
      setErrorMessage('Please enter your location and draw your roof area on the map.');
      return;
    }
    if (areaResult === 0) {
      setErrorMessage('Please draw your roof area on the map to perform calculations.');
      return;
    }
    navigate('/energy-estimation');
  };

  // ======= Simple, user-friendly tooltip texts =======
  const TT = {
    area: 'Area of the roof you drew on the map.',
    rain: 'Typical amount of rain your location gets in a year.',
    slope: 'How steep the ground is near your roof.',
    runoff: 'Fastest flow of rainwater off your roof during a heavy shower.',
    harvest: 'Total water you can collect in a year.',
    aquifer: 'Main underground water-bearing layer in this area.',
    gwdepth: 'About how deep the water table is below the ground.',
    structure: 'Best type of recharge system for your site.',
    dims: 'Suggested size or count to safely handle the rain.',
    feas: 'Quick check: is rainwater recharge practical here?',
  } as const;

  return (
    <div className="calculator-page">
      {/* Tooltip + hover animations (local only, keeps your theme) */}
      <style>{`
        @keyframes tooltip-pop {
          0% { opacity: 0; transform: translate(-50%, -6px) scale(0.96); }
          100% { opacity: 1; transform: translate(-50%, -10px) scale(1); }
        }
        @keyframes icon-float {
          0% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
          100% { transform: translateY(0); }
        }
        .calculator-card[data-tooltip] { position: relative; transition: transform .18s ease, box-shadow .18s ease; }
        .calculator-card[data-tooltip]:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 28px rgba(0,0,0,0.14);
        }
        .calculator-card[data-tooltip]:hover .calculator-card-icon {
          animation: icon-float 1.4s ease-in-out infinite;
        }
        .calculator-card[data-tooltip]:hover::after {
          content: attr(data-tooltip);
          position: absolute;
          bottom: 100%;
          left: 50%;
          transform: translate(-50%, -10px);
          animation: tooltip-pop .18s ease-out forwards;
          background: #1a202c;
          color: #fff;
          padding: 10px 12px;
          border-radius: 10px;
          font-size: 12px;
          line-height: 1.2;
          max-width: 260px;
          text-align: center;
          white-space: normal;
          box-shadow: 0 10px 25px rgba(0,0,0,0.15);
          z-index: 5;
          pointer-events: none;
        }
        .calculator-card[data-tooltip]:hover::before {
          content: '';
          position: absolute;
          bottom: calc(100% - 2px);
          left: 50%;
          transform: translateX(-50%) rotate(45deg);
          width: 12px; height: 12px;
          background: #1a202c;
          z-index: 4;
          pointer-events: none;
        }
      `}</style>

      {/* Hero */}
      <section className="calculator-hero-section">
        <div className="calculator-container calculator-animate-fade-in-up">
          <h1 className="calculator-hero-title">Recharge Your World</h1>
          <p className="calculator-hero-subtitle">
            Assess roof catchment, fetch rainfall & terrain data, and estimate recharge potential with VarshaBandhan.
          </p>
        </div>
        <div className="calculator-hero-image-container calculator-animate-fade-in-up calculator-delay-300">
          <img
            src="/images/solar-panel-hero.jpg"
            alt="Rooftop"
            className="calculator-hero-image"
          />
        </div>
        <div className="calculator-search-container calculator-animate-fade-in-up calculator-delay-600">
          <div className="calculator-search-box">
            <input
              ref={addressInputRef}
              type="text"
              placeholder="Enter your location"
              className="calculator-search-input"
            />
            <button
              id="search-btn"
              className="calculator-search-button"
              onClick={geocodeAddress}
            >
              Calculate
            </button>
          </div>
        </div>
        <div className="calculator-chevron-container calculator-animate-fade-in calculator-delay-1000">
          <svg className="calculator-chevron-icon calculator-animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M6 9l6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </section>

      {/* Map */}
      <section className="calculator-map-section">
        <div className="calculator-map-container">
          <h2 className="calculator-section-title">Visualize Your Roof & Catchment</h2>
          <div className="calculator-map-wrapper">
            <GoogleMap
              id="map"
              mapContainerClassName="calculator-map"
              center={mapCenter}
              zoom={5}
              onLoad={onMapLoad}
              options={mapOptions}
            >
              {markerPosition && <Marker position={markerPosition} />}
              <DrawingManager
                onLoad={(dm) => setDrawingManagerRef(dm)}
                onPolygonComplete={onPolygonComplete}
                options={drawingManagerOptions}
              />
            </GoogleMap>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="calculator-results-section">
        <div className="calculator-results-container">
          <h2 className="calculator-section-title">Your Rainwater Snapshot</h2>

          {/* Order: Area → Rainfall → Slope → Peak Runoff → Harvest → Aquifer → GW Depth → Structure → Dimensions → Feasibility */}
          <div className="calculator-cards-grid">
            {/* 1) Area */}
            <div className="calculator-card" data-tooltip={TT.area}>
              <div className="calculator-card-content">
                <AreaIcon className="calculator-card-icon" />
                <h3 className="calculator-card-title">Roof Area</h3>
                <p className="calculator-card-value">{areaResult.toFixed(2)} m²</p>
              </div>
            </div>

            {/* 2) Rainfall */}
            <div className="calculator-card" data-tooltip={TT.rain}>
              <div className="calculator-card-content">
                <SunIcon className="calculator-card-icon" />
                <h3 className="calculator-card-title">Annual Rainfall</h3>
                <p className="calculator-card-value">
                  {annualRainMM > 0 ? annualRainMM.toFixed(0) : '—'} mm/yr
                </p>
              </div>
            </div>

            {/* 3) Slope */}
            <div className="calculator-card" data-tooltip={TT.slope}>
              <div className="calculator-card-content">
                <Slope className="calculator-card-icon" />
                <h3 className="calculator-card-title">Slope (DEM)</h3>
                <p className="calculator-card-value">
                  {slopePercent > 0 ? slopePercent.toFixed(1) : '—'} %
                </p>
              </div>
            </div>

            {/* 4) Peak Runoff */}
            <div className="calculator-card" data-tooltip={TT.runoff}>
              <div className="calculator-card-content">
                <Runoff className="calculator-card-icon" />
                <h3 className="calculator-card-title">Peak Runoff (Rational)</h3>
                <p className="calculator-card-value">
                  {peakRunoffLps > 0 ? peakRunoffLps.toFixed(2) : '—'} L/s
                </p>
              </div>
            </div>

            {/* 5) Harvestable Volume */}
            <div className="calculator-card" data-tooltip={TT.harvest}>
              <div className="calculator-card-content">
                <Harvest className="calculator-card-icon" />
                <h3 className="calculator-card-title">Harvestable Volume</h3>
                <p className="calculator-card-value">
                  {harvestableKL > 0 ? harvestableKL.toFixed(1) : '—'} kL/yr
                </p>
              </div>
            </div>

            {/* 6) Principal Aquifer */}
            <div className="calculator-card" data-tooltip={TT.aquifer}>
              <div className="calculator-card-content">
                <Aquifer className="calculator-card-icon" />
                <h3 className="calculator-card-title">Principal Aquifer</h3>
                <p className="calculator-card-value">{principalAquifer}</p>
              </div>
            </div>

            {/* 7) Depth to Groundwater */}
            <div className="calculator-card" data-tooltip={TT.gwdepth}>
              <div className="calculator-card-content">
                <Ground className="calculator-card-icon" />
                <h3 className="calculator-card-title">Depth to Groundwater</h3>
                <p className="calculator-card-value">
                  {gwDepthM != null ? `${gwDepthM.toFixed(1)} m bgl` : '—'}
                </p>
              </div>
            </div>

            {/* 8) Recommended Structure */}
            <div className="calculator-card" data-tooltip={TT.structure}>
              <div className="calculator-card-content">
                <Structure className="calculator-card-icon" />
                <h3 className="calculator-card-title">Recommended Structure</h3>
                <p className="calculator-card-value">{recommendedStructure}</p>
              </div>
            </div>

            {/* 9) Recommended Dimensions */}
            <div className="calculator-card" data-tooltip={TT.dims}>
              <div className="calculator-card-content">
                <FaRulerCombined className="calculator-card-icon" />
                <h3 className="calculator-card-title">Recommended Dimensions</h3>
                <p className="calculator-card-value">{recommendedDims}</p>
              </div>
            </div>

            {/* 10) Feasibility */}
            <div className="calculator-card" data-tooltip={TT.feas}>
              <div className="calculator-card-content">
                <Feas className="calculator-card-icon" />
                <h3 className="calculator-card-title">Feasibility</h3>
                <p className="calculator-card-value">{feasibilityStatus}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Next Steps */}
  
    </div>
  );
};

export default Calculator;
