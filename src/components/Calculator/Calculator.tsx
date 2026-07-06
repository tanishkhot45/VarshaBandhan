// src/components/Calculator/Calculator.tsx
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  useContext,
} from 'react';
import './Calculator.css';

import {
  GoogleMap,
  Marker,
  Polygon,
  Polyline,
  useJsApiLoader,
} from '@react-google-maps/api';

// Icons
import { ReactComponent as AreaIcon } from './icons/area.svg';
import { ReactComponent as SunIcon } from './icons/rain.svg';
import { ReactComponent as Harvest } from './icons/harvest.svg';
import { ReactComponent as Runoff } from './icons/runoff.svg';
import { ReactComponent as Slope } from './icons/slope.svg';
import { ReactComponent as Aquifer } from './icons/aquifer.svg';
import { ReactComponent as Ground } from './icons/ground.svg';
import { ReactComponent as Structure } from './icons/structure.svg';
import { ReactComponent as Feas } from './icons/feas.svg';
import { FaRulerCombined } from 'react-icons/fa';

// Firebase
import { db } from '../../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Auth
import { AuthContext } from '../../AuthContext';

// Router
import { useNavigate } from 'react-router-dom';

// i18n
import { useTranslation } from 'react-i18next';

// Static lookups
import aquiferPercentByState from '../../data/aquifer_percent_by_state.json';
import soilPercentByState from '../../data/soil_percent_by_state.json';

// Google Maps
const googleMapsApiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';
const libraries: ('drawing' | 'geometry' | 'places' | 'visualization')[] = [
  'geometry',
  'places',
];

// IMD RAINFALL DATA (mm/year)
const IMD_RAINFALL_DATA: Record<string, number> = {
  'Andaman & Nicobar Islands': 2909.44,
  'Andhra Pradesh': 1061.15,
  'Arunachal Pradesh': 2868.38,
  Assam: 2346.13,
  Bihar: 973.6,
  Chandigarh: 1209.8,
  Chhattisgarh: 1368.65,
  'Dadra & Nagar Haveli': 3473.95,
  'Daman & Diu': 2506.51,
  Delhi: 668.58,
  Goa: 3503.36,
  Gujarat: 913.21,
  Haryana: 678.66,
  'Himachal Pradesh': 1114.4,
  'Jammu & Kashmir': 1129.66,
  Jharkhand: 1029.28,
  Karnataka: 1454.82,
  Kerala: 2739.31,
  Ladakh: 366.85,
  'Madhya Pradesh': 1300.2,
  Maharashtra: 1356.51,
  Manipur: 1450.09,
  Meghalaya: 5176.99,
  Mizoram: 1972.4,
  Nagaland: 1604.19,
  Odisha: 1407.47,
  Puducherry: 1277.38,
  Punjab: 691.0,
  Rajasthan: 634.65,
  Sikkim: 3598.97,
  'Tamil Nadu': 1123.1,
  Telangana: 1320.74,
  Tripura: 1981.48,
  'Uttar Pradesh': 833.45,
  Uttarakhand: 1588.19,
  'West Bengal': 1537.19,
  India: 1243.84,
};

// GROUNDWATER DEPTH DATA (meters below ground level)
const GW_DEPTH_DATA: Record<string, number> = {
  'Andhra Pradesh': 21.64,
  'Arunachal Pradesh': 6.17,
  Assam: 11.58,
  Bihar: 7.21,
  Chhattisgarh: 17.18,
  Goa: 8.73,
  Gujarat: 26.42,
  Haryana: 49.33,
  'Himachal Pradesh': 15.3,
  Jharkhand: 7.5,
  Karnataka: 16.15,
  Kerala: 25.93,
  'Madhya Pradesh': 22.54,
  Maharashtra: 18.3,
  Meghalaya: 4.97,
  Nagaland: 9.74,
  Odisha: 7.92,
  Punjab: 34.7,
  Rajasthan: 72.88,
  'Tamil Nadu': 24.47,
  Telangana: 34.86,
  Tripura: 14.55,
  'Uttar Pradesh': 22.44,
  Uttarakhand: 38.35,
  'West Bengal': 10.27,
  'Andaman and Nicobar': 2.96,
  Chandigarh: 12.28,
  'Daman & Diu': 6.15,
  Delhi: 27.3,
  'Jammu and Kashmir': 18.34,
  Puducherry: 2.56,
};

type HydroSetting = 'Hard Rock' | 'Alluvium' | 'Mixed/Unknown';
type FeasibilityStatus =
  | 'Feasible'
  | 'Feasible with Mitigations'
  | 'Not Feasible / Redesign';

type HydroInfo = {
  hydro: HydroSetting;
  principalAquifer: string;
};

type SoilGroup =
  | 'Alluvial soils'
  | 'Black soils'
  | 'Red soils'
  | 'Laterite soils'
  | 'Unknown';

type AdminArea = { state: string | null; district: string | null };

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

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

const formatOneDecimal = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

const toRad = (deg: number) => (deg * Math.PI) / 180;
const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const Calculator: React.FC = () => {
  const { user } = useContext(AuthContext);
  const userId = user ? user.uid : null;

  const { t } = useTranslation();

  // ======= STATE =======
  const [areaResult, setAreaResult] = useState<number>(0);
  const [annualRainMM, setAnnualRainMM] = useState<number>(0);
  const [harvestableKL, setHarvestableKL] = useState<number>(0);
  const [roofRunoffKL, setRoofRunoffKL] = useState<number>(0);
  const [peakRunoffM3PerHr, setPeakRunoffM3PerHr] = useState<number>(0);
  const [slopePercent, setSlopePercent] = useState<number>(0);
  const [recommendedStructure, setRecommendedStructure] =
    useState<string>('—');
  const [feasibilityStatus, setFeasibilityStatus] = useState<string>('—');
  const [principalAquifer, setPrincipalAquifer] = useState<string>('—');
  const [soilType, setSoilType] = useState<string>('—');
  const [gwDepthM, setGwDepthM] = useState<number | null>(null);
  const [gwDepthSource, setGwDepthSource] = useState<string>('');
  const [recommendedDims, setRecommendedDims] = useState<string>('—');

  // Map (centered on Tamil Nadu)
  const [mapCenter, setMapCenter] = useState({ lat: 11.1271, lng: 78.6569 });
  const [markerPosition, setMarkerPosition] =
    useState<google.maps.LatLngLiteral | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [selectedPolygon, setSelectedPolygon] =
    useState<google.maps.Polygon | null>(null);
  // Custom drawing state (replaces the deprecated google.maps.drawing.DrawingManager)
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [drawingPath, setDrawingPath] = useState<google.maps.LatLngLiteral[]>(
    []
  );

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

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey,
    libraries,
  });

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

  // src/components/Calculator/Calculator.tsx (Modified)
  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    elevationServiceRef.current = new google.maps.ElevationService();
    geocoderRef.current = new google.maps.Geocoder();
    map.setCenter({ lat: 11.1271, lng: 78.6569 });

    // Change the zoom from 6 to 7.5
    map.setZoom(7.5);
  }, []);

  // ======= HELPERS =======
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

  // ---- Clean up labels, avoid "[no name]" ----
  const normalize = (s: string | undefined | null) => {
    const v = (s || '').replace(/\s+/g, ' ').trim();
    if (!v) return '';
    if (/^\[?no name\]?$/i.test(v)) return '';
    if (/^unnamed/i.test(v)) return '';
    return v;
  };

  const normalizeState = (raw: string) => {
    const s = normalize(raw);
    const map: Record<string, string> = {
      'NCT of Delhi': 'Delhi',
      'Jammu and Kashmir': 'Jammu & Kashmir',
      'Dadra and Nagar Haveli and Daman and Diu': 'Dadra & Nagar Haveli',
      'Andaman and Nicobar Islands': 'Andaman & Nicobar Islands',
      Pondicherry: 'Puducherry',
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
        if (status !== 'OK' || !results) {
          return resolve({ state: null, district: null });
        }

        let state: string | null = null;
        let district: string | null = null;

        const getComp = (
          comps: google.maps.GeocoderAddressComponent[],
          type: string
        ) => comps.find((c) => c.types.includes(type))?.long_name;

        for (const r of results) {
          const comps = r.address_components || [];

          if (!state) {
            const stRaw = getComp(comps, 'administrative_area_level_1');
            if (stRaw) state = normalizeState(stRaw);
          }

          if (!district) {
            const candRaw: (string | undefined)[] = [
              getComp(comps, 'administrative_area_level_2'),
              getComp(comps, 'administrative_area_level_3'),
              getComp(comps, 'locality'),
              getComp(comps, 'sublocality_level_1') ||
                getComp(comps, 'sublocality') ||
                getComp(comps, 'postal_town'),
            ];

            for (const c of candRaw) {
              const n = normalize(c);
              if (n) {
                district = n;
                break;
              }
            }
          }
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
        if (status !== 'OK' || !results || results.length < 3)
          return resolve(0);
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

  // ======= RAINFALL FROM IMD DATA =======
  const getAnnualRainfallFromIMD = (state: string | null): number => {
    if (!state) return 0;

    // Try exact match first
    if (IMD_RAINFALL_DATA[state]) {
      return IMD_RAINFALL_DATA[state];
    }

    // Try case-insensitive match
    const stateKey = Object.keys(IMD_RAINFALL_DATA).find(
      (key) => key.toLowerCase() === state.toLowerCase()
    );

    if (stateKey) {
      return IMD_RAINFALL_DATA[stateKey];
    }

    // Return India average as fallback
    return IMD_RAINFALL_DATA['India'] || 1243.84;
  };

  // ======= GROUNDWATER DEPTH FROM PROVIDED CONSTANTS =======
  const getGWDepthFromData = (state: string | null): number | null => {
    if (!state) return null;

    // Try exact match first
    if (GW_DEPTH_DATA[state]) {
      return GW_DEPTH_DATA[state];
    }

    // Try case-insensitive match
    const stateKey = Object.keys(GW_DEPTH_DATA).find(
      (key) => key.toLowerCase() === state.toLowerCase()
    );

    if (stateKey) {
      return GW_DEPTH_DATA[stateKey];
    }

    return null;
  };

  // ======= Aquifer from Macrostrat (fallback) =======
  const inferAquiferLabelFromText = (text: string): string => {
    const tText = (text || '').toLowerCase();
    if (
      /(alluv|unconsolidated|colluv|fluvial|delta|silt|sand|clay|gravel)/i.test(
        tText
      )
    )
      return 'Alluvium (porous)';
    if (/(basalt|trap|deccan|dolerite|andesite|rhyolite)/i.test(tText))
      return 'Basalt (fractured)';
    if (/(sandstone|arenite)/i.test(tText)) return 'Sandstone (porous)';
    if (/(limestone|dolomite|karst)/i.test(tText))
      return 'Limestone/Dolomite (karstic)';
    if (/(granite|gneiss|schist|quartzite|charnock|diorite|gabbro)/i.test(
      tText
    ))
      return 'Crystalline hard rock (fractured)';
    if (/(laterite|lateritic)/i.test(tText)) return 'Laterite';
    if (/(shale|mudstone|siltstone)/i.test(tText))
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
        /(alluv|unconsolidated|silt|sand|clay|gravel|colluv|fluvial)/i.test(
          text
        );
      const isHardRock =
        /(basalt|granite|gneiss|schist|quartzite|dolerite|diorite|rhyolite|andesite)/i.test(
          text
        );
      let hydro: HydroSetting = 'Mixed/Unknown';
      if (isAlluv && !isHardRock) hydro = 'Alluvium';
      else if (isHardRock && !isAlluv) hydro = 'Hard Rock';
      const principalAquifer = inferAquiferLabelFromText(text);
      return { hydro, principalAquifer };
    } catch {
      return { hydro: 'Mixed/Unknown', principalAquifer: 'Mixed/Unknown' };
    }
  };

  // ======= State-% Aquifer lookup (fallback) =======
  const dominantAquiferFromState = (
    state: string | null
  ): { label: string } | null => {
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
    if (bestLabel) {
      return { label: bestLabel };
    }
    return null;
  };

  const hydroSettingFromAquiferLabel = (label: string): HydroSetting => {
    const l = label.toLowerCase();

    if (
      l.includes('alluvium') ||
      l.includes('alluvial') ||
      l.includes('sandstone') ||
      l.includes('porous')
    ) {
      return 'Alluvium';
    }

    if (
      /basalt|trap|granite|gneiss|schist|quartzite|crystalline|hard rock|dolerite|rhyolite|andesite|gabbro/i.test(
        label
      )
    ) {
      return 'Hard Rock';
    }

    if (l.includes('laterite')) {
      return 'Mixed/Unknown';
    }

    if (l.includes('limestone') || l.includes('dolomite') || l.includes('karst')) {
      return 'Mixed/Unknown';
    }

    return 'Mixed/Unknown';
  };

  // ======= Soil from State lookup =======
  const dominantSoilFromState = (
    state: string | null
  ): { label: string; percent?: number } | null => {
    if (!state) return null;
    const rec = (soilPercentByState as any)[state];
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
    if (!bestLabel) return null;

    return {
      label: bestLabel,
      percent: bestPct >= 0 ? Math.round(bestPct) : undefined,
    };
  };

  const soilGroupFromLabel = (label: string): SoilGroup => {
    const l = label.toLowerCase();
    if (l.includes('alluvial')) return 'Alluvial soils';
    if (l.includes('black')) return 'Black soils';
    if (l.includes('laterite')) return 'Laterite soils';
    if (l.includes('red')) return 'Red soils';
    return 'Unknown';
  };

  // ======= HYDRO CALCS =======

  // Base runoff by hydro setting (for dynamic computations like peak flow)
  const baseRunoffCoefficient = (hydro: HydroSetting): number => {
    if (hydro === 'Alluvium') return 0.65;
    if (hydro === 'Hard Rock') return 0.8;
    return 0.7;
  };

  // Soil adjustment to runoff
  const soilRunoffDelta = (soil: SoilGroup): number => {
    switch (soil) {
      case 'Alluvial soils':
        return -0.05;
      case 'Red soils':
        return 0.0;
      case 'Laterite soils':
        return 0.03;
      case 'Black soils':
        return 0.07;
      default:
        return 0.0;
    }
  };

  const getRunoffCoefficient = (
    hydro: HydroSetting,
    soil: SoilGroup
  ): number => {
    const base = baseRunoffCoefficient(hydro);
    const eff = base + soilRunoffDelta(soil);
    return clamp(eff, 0.35, 0.95);
  };

  const estimateIntensity = (annualMM: number): number =>
    annualMM >= 2500 ? 75 : annualMM >= 1500 ? 50 : 25;

  // ======= NEW STRUCTURE LOGIC BASED ON GROUNDWATER DEPTH =======
  const chooseStructure = (gwDepthM: number | null): string => {
    if (gwDepthM === null) return 'Recharge Pit'; // fallback

    if (gwDepthM < 3) {
      return 'Storage Tank';
    } else if (gwDepthM >= 3 && gwDepthM < 10) {
      return 'Recharge Pit';
    } else {
      // gwDepthM >= 10
      return 'Recharge Pit + Shaft';
    }
  };

  // ======= NEW FEASIBILITY CALCULATION: based on GW depth + peak runoff =======
  const computeFeasibilityStatus = (
    gwDepthM: number | null,
    peakM3PerHr: number,
    structure: string
  ): string => {
    let status: FeasibilityStatus;

    // No groundwater data → be conservative and only use peak runoff
    if (gwDepthM == null) {
      if (peakM3PerHr <= 54) {
        status = 'Feasible with Mitigations';
      } else {
        status = 'Not Feasible / Redesign';
      }
    } else if (gwDepthM < 2) {
      // Very shallow water table – recharge is risky
      if (peakM3PerHr <= 25) {
        status = 'Feasible with Mitigations';
      } else {
        status = 'Not Feasible / Redesign';
      }
    } else if (gwDepthM < 5) {
      // Shallow – allow only low peak runoff
      if (peakM3PerHr <= 30) {
        status = 'Feasible with Mitigations';
      } else {
        status = 'Not Feasible / Redesign';
      }
    } else if (gwDepthM <= 25) {
      // Ideal band for recharge
      if (peakM3PerHr <= 54) {
        status = 'Feasible';
      } else if (peakM3PerHr <= 90) {
        status = 'Feasible with Mitigations';
      } else {
        status = 'Not Feasible / Redesign';
      }
    } else if (gwDepthM <= 60) {
      // Deep water table – shaft-type systems preferred
      const hasShaft = /shaft/i.test(structure);
      if (peakM3PerHr <= 54 && hasShaft) {
        status = 'Feasible';
      } else if (peakM3PerHr <= 90) {
        status = 'Feasible with Mitigations';
      } else {
        status = 'Not Feasible / Redesign';
      }
    } else {
      // Extremely deep → recharge impact negligible / not recommended
      status = 'Not Feasible / Redesign';
    }

    if (status === 'Feasible') {
      return `Feasible (${structure})`;
    } else if (status === 'Feasible with Mitigations') {
      return `Feasible with Mitigations (${structure})`;
    }
    return status;
  };

  // Infiltration base by hydro
  const baseInfiltrationRateMPerHr = (hydro: HydroSetting): number => {
    if (hydro === 'Alluvium') return 0.1; // 100 mm/hr
    if (hydro === 'Hard Rock') return 0.02; // 20 mm/hr
    return 0.05; // 50 mm/hr
  };

  const soilInfiltrationFactor = (soil: SoilGroup): number => {
    switch (soil) {
      case 'Alluvial soils':
        return 1.2;
      case 'Red soils':
        return 1.0;
      case 'Laterite soils':
        return 0.8;
      case 'Black soils':
        return 0.6;
      default:
        return 1.0;
    }
  };

  const infiltrationRateMPerHr = (
    hydro: HydroSetting,
    soil: SoilGroup
  ): number => {
    const v =
      baseInfiltrationRateMPerHr(hydro) * soilInfiltrationFactor(soil);
    return clamp(v, 0.005, 0.2); // 5–200 mm/hr
  };

  const computeRecommendedDimensions = (
    structure: string,
    hydro: HydroSetting,
    soil: SoilGroup,
    Q_m3s: number
  ): string => {
    if (!Q_m3s || Q_m3s <= 0) return '—';

    // Required effective storage
    const V_eff = Q_m3s * DESIGN_RETENTION_S;
    // Geometric volume considering void ratio
    const V_geom = V_eff / VOID_RATIO;

    const k_mps = infiltrationRateMPerHr(hydro, soil) / 3600;

    // Storage Tank
    if (/storage tank/i.test(structure)) {
      const storageVolM3 = V_geom;
      return `Storage Tank: ${formatOneDecimal(storageVolM3)} m³ capacity`;
    }

    // Recharge Pit (no shaft)
    if (/pit/i.test(structure) && !/shaft/i.test(structure)) {
      const depth = clamp(PIT_DEPTH_M, 1.5, 2.5);
      let side = Math.sqrt(V_geom / depth);
      side = clamp(side, PIT_MIN_SIDE_M, PIT_MAX_SIDE_M);

      const area = side * side + 4 * side * depth;
      let Q_inf = k_mps * area; // m³/s
      let n = 1;
      const target = 0.5 * Q_m3s;
      if (Q_inf < target && Q_inf > 0) {
        n = Math.ceil(target / Q_inf);
        const sideEach = Math.sqrt(V_geom / n / depth);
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

    // Recharge Pit + Shaft
    if (/pit.*shaft|shaft/i.test(structure)) {
      const depthPit = clamp(PIT_DEPTH_M, 1.5, 2.5);
      let sidePit = Math.sqrt(V_geom / depthPit);
      sidePit = clamp(sidePit, 1.2, 2.0);
      return `Recharge Pit: ${formatOneDecimal(sidePit)} × ${formatOneDecimal(
        sidePit
      )} × ${formatOneDecimal(depthPit)} m + Shaft: Ø${formatOneDecimal(
        SHAFT_DIA_M
      )} × ${formatOneDecimal(SHAFT_DEPTH_M)} m`;
    }

    // Trench (if ever needed as fallback)
    if (/trench/i.test(structure)) {
      const W = TRENCH_WIDTH_M;
      const D = TRENCH_DEPTH_M;
      let L = V_geom / (W * D);
      L = Math.max(L, TRENCH_MIN_LEN_M);

      const A_per_m = W + 2 * D;
      const Q_inf_per_m =
        (infiltrationRateMPerHr(hydro, soil) / 3600) * A_per_m;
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

    return '—';
  };

  // ======= MAIN CALC PIPELINE (NO TN/KA JSON – USE CONSTANTS) =======
  const calculateHydroMetrics = useCallback(
    async (areaM2: number, polygon: google.maps.Polygon) => {
      const centroid = getPolygonCentroid(polygon);
      if (!centroid) return;

      const lat = centroid.lat();
      const lon = centroid.lng();

      const { state, district } = await reverseGeocodeAdmin(lat, lon);

      // 1️⃣ Slope
      let slopePct = await getSlopePercentGoogle(lat, lon);
      if (!slopePct || slopePct <= 0)
        slopePct = await getSlopePercentOpenMeteo(lat, lon);
      if (!slopePct || slopePct <= 0)
        slopePct = await getSlopePercentFallback(lat, lon);
      setSlopePercent(slopePct);

      // 2️⃣ Rainfall (IMD)
      const rainMM = getAnnualRainfallFromIMD(state);
      setAnnualRainMM(rainMM);

      // 3️⃣ Aquifer (State-level → Macrostrat)
      let hydroSetting: HydroSetting = 'Mixed/Unknown';
      let aquiferLabel: string = 'Mixed/Unknown';

      const domAquifer = dominantAquiferFromState(state);
      if (domAquifer) {
        aquiferLabel = domAquifer.label;
        hydroSetting = hydroSettingFromAquiferLabel(domAquifer.label);
      } else {
        const h = await getHydroInfoFromMacrostrat(lat, lon);
        aquiferLabel = h.principalAquifer;
        hydroSetting = h.hydro;
      }
      setPrincipalAquifer(aquiferLabel);

      // 3b️⃣ Soil type
      const domSoil = dominantSoilFromState(state);
      let soilLabel = 'Unknown';
      let soilGroup: SoilGroup = 'Unknown';
      if (domSoil) {
        soilLabel =
          domSoil.percent != null
            ? `${domSoil.label} (${domSoil.percent}%)`
            : domSoil.label;
        soilGroup = soilGroupFromLabel(domSoil.label);
      }
      setSoilType(soilLabel);

      // 4️⃣ Groundwater depth – ONLY from constants now
      let gwDepth: number | null = getGWDepthFromData(state);
      let gwSrc = '';
      if (gwDepth != null) {
        gwSrc = 'State average groundwater depth constants';
      }
      setGwDepthM(gwDepth);
      setGwDepthSource(gwSrc);

      // 5️⃣ Runoff coefficients
      const C_dynamic = getRunoffCoefficient(hydroSetting, soilGroup);
      const C_harvest = 0.25; // fixed
      const ROOF_RUNOFF_COEFF = 0.9; // fixed

      // 6️⃣ Harvestable & roof runoff
      const harvestKl = (areaM2 * rainMM * C_harvest) / 1000;
      const roofKl = (areaM2 * rainMM * ROOF_RUNOFF_COEFF) / 1000;
      setHarvestableKL(harvestKl);
      setRoofRunoffKL(roofKl);

      // 7️⃣ Peak runoff
      const I = estimateIntensity(rainMM);
      const Q_m3_per_hr = (C_dynamic * I * areaM2) / 1000;
      const Q_m3_per_s = Q_m3_per_hr / 3600;
      setPeakRunoffM3PerHr(Q_m3_per_hr);

      // 8️⃣ Structure + dimensions
      const structure = chooseStructure(gwDepth);
      setRecommendedStructure(structure);
      const dims = computeRecommendedDimensions(
        structure,
        hydroSetting,
        soilGroup,
        Q_m3_per_s
      );
      setRecommendedDims(dims);

      // 9️⃣ Feasibility – based on groundwater depth + peak runoff
      const feas = computeFeasibilityStatus(gwDepth, Q_m3_per_hr, structure);
      setFeasibilityStatus(feas);

      // 🔟 Save to Firebase
      if (userId) {
        const payload = {
          lat,
          lon,
          state,
          district,
          area_m2: areaM2,
          annual_rain_mm: rainMM,
          harvestable_kl_yr: harvestKl,
          roof_runoff_kl_yr: roofKl,
          runoff_coefficient_dynamic: C_dynamic,
          runoff_coefficient_harvest: C_harvest,
          peak_runoff_m3_per_hr: Q_m3_per_hr,
          slope_percent: slopePct,
          hydro_setting: hydroSetting,
          principal_aquifer: aquiferLabel,
          soil_type: soilLabel,
          soil_group: soilGroup,
          gw_depth_m_bgl: gwDepth,
          gw_depth_source: gwSrc,
          recommended_structure: structure,
          recommended_dimensions: dims,
          feasibility_status: feas,
          timestamp: serverTimestamp(),
          createdAt: Date.now(),
        };
        try {
          const ref = collection(
            db,
            'users',
            userId,
            'varshabandhan_calculations'
          );
          await addDoc(ref, payload);
          console.log('VarshaBandhan data saved.');
        } catch (e) {
          console.error('Save failed:', e);
          alert(t('calculator.errors.saveCalculationFailed'));
        }
      }
    },
    [userId, t]
  );

  // ======= AREA + POLYGON LISTENERS =======
  const calculateArea = useCallback(
    async (polygon: google.maps.Polygon) => {
      if (!google.maps.geometry || !google.maps.geometry.spherical) {
        setAreaResult(0);
        return;
      }
      const area = google.maps.geometry.spherical.computeArea(
        polygon.getPath()
      );
      setAreaResult(area);
      await calculateHydroMetrics(area, polygon);
    },
    [calculateHydroMetrics]
  );

  const addPolygonListeners = useCallback(
    (polygon: google.maps.Polygon) => {
      polygon.getPath().addListener('set_at', () => calculateArea(polygon));
      polygon.getPath().addListener('insert_at', () =>
        calculateArea(polygon)
      );
      polygon.addListener('dragend', () => calculateArea(polygon));
    },
    [calculateArea]
  );

  const saveLocationToFirebase = useCallback(
    async (latitude: number, longitude: number) => {
      if (!userId) return;
      try {
        const locationData = {
          latitude,
          longitude,
          timestamp: serverTimestamp(),
        };
        const locationsRef = collection(db, 'users', userId, 'locations');
        await addDoc(locationsRef, locationData);
        console.log('Location saved.');
      } catch (error) {
        console.error('Error saving location data:', error);
        alert(t('calculator.errors.saveLocationFailed'));
      }
    },
    [userId, t]
  );

  const onPolygonComplete = useCallback(
    (polygon: google.maps.Polygon) => {
      if (selectedPolygon) selectedPolygon.setMap(null);
      setSelectedPolygon(polygon);
      calculateArea(polygon);
      addPolygonListeners(polygon);
      const centroid = getPolygonCentroid(polygon);
      if (centroid) saveLocationToFirebase(centroid.lat(), centroid.lng());
      // Exit drawing mode
      setIsDrawing(false);
      setDrawingPath([]);
    },
    [
      selectedPolygon,
      calculateArea,
      addPolygonListeners,
      saveLocationToFirebase,
    ]
  );

  // ======= CUSTOM POLYGON DRAWING (replacement for the deprecated DrawingManager) =======

  // Start a fresh drawing: clear any existing polygon and begin collecting points
  const startDrawing = useCallback(() => {
    if (selectedPolygon) {
      selectedPolygon.setMap(null);
      setSelectedPolygon(null);
    }
    setDrawingPath([]);
    setIsDrawing(true);
  }, [selectedPolygon]);

  // While drawing, each map click adds a vertex to the roof/rooftop outline
  const handleMapClick = useCallback(
    (e: google.maps.MapMouseEvent) => {
      if (!isDrawing || !e.latLng) return;
      const point = { lat: e.latLng.lat(), lng: e.latLng.lng() };
      setDrawingPath((prev) => [...prev, point]);
    },
    [isDrawing]
  );

  // Remove the last placed vertex
  const undoLastPoint = useCallback(() => {
    setDrawingPath((prev) => prev.slice(0, -1));
  }, []);

  // Cancel drawing without creating a polygon
  const cancelDrawing = useCallback(() => {
    setIsDrawing(false);
    setDrawingPath([]);
  }, []);

  // Finish drawing: build a real google.maps.Polygon and run the same
  // completion logic the DrawingManager used to trigger (area, metrics,
  // Firebase save, editable/draggable listeners).
  const finishDrawing = useCallback(() => {
    if (drawingPath.length < 3) {
      alert(
        'Please click at least 3 points on the map to outline your area.'
      );
      return;
    }

    const polygon = new google.maps.Polygon({
      paths: drawingPath,
      editable: true,
      draggable: true,
      fillColor: '#2196F3',
      fillOpacity: 0.3,
      strokeColor: '#0000ff',
      strokeWeight: 3,
    });

    polygon.setMap(mapRef.current);
    onPolygonComplete(polygon);
  }, [drawingPath, onPolygonComplete]);

  // ======= GEOCODING =======
  const geocodeAddress = () => {
    const address = addressInputRef.current?.value;
    if (!address) {
      alert(t('calculator.errors.noAddress'));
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
          smoothZoom(mapRef.current, 19, 250); // smooth zoom in to level 19
        }
      } else {
        alert(
          t('calculator.errors.geocodeFailedWithStatus', {
            status,
          })
        );
      }
    });
  };

  // Smooth gradual zoom helper
  const smoothZoom = (
    map: google.maps.Map,
    targetZoom: number,
    stepDelay = 300 // ms between zoom steps
  ) => {
    let currentZoom = map.getZoom() || 5;

    const zoomIn = () => {
      if (currentZoom >= targetZoom) return;
      currentZoom++;
      map.setZoom(currentZoom);
      setTimeout(zoomIn, stepDelay);
    };

    zoomIn();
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

  if (loadError) return <div>{t('calculator.map.errorLoading')}</div>;
  if (!isLoaded) return <div>{t('calculator.map.loading')}</div>;

  const handleCalculateClick = () => {
    setErrorMessage('');
    if (!markerPosition && !selectedPolygon) {
      setErrorMessage(t('calculator.errors.noLocationOrPolygon'));
      return;
    }
    if (areaResult === 0) {
      setErrorMessage(t('calculator.errors.noAreaDrawn'));
      return;
    }
    navigate('/rwh-eligibility');
  };

  const handleReportClick = () => {
    navigate('/rwh-eligibility');
  };

  // ======= Tooltip texts via i18n =======
  const TT = {
    area: t('calculator.tooltips.area'),
    rain: t('calculator.tooltips.rain'),
    slope: t('calculator.tooltips.slope'),
    runoff: t('calculator.tooltips.runoff'),
    harvest: t('calculator.tooltips.harvest'),
    roofRunoff: t('calculator.tooltips.roofRunoff'),
    aquifer: t('calculator.tooltips.aquifer'),
    soilType: t('calculator.tooltips.soilType'),
    gwdepth: t('calculator.tooltips.gwDepth'),
    structure: t('calculator.tooltips.structure'),
    dims: t('calculator.tooltips.dims'),
    feas: t('calculator.tooltips.feasibility'),
  } as const;

  return (
    <div className="calculator-page">
      {/* Tooltip + hover animations */}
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
          <h1 className="calculator-hero-title">
            {t('calculator.hero.title')}
          </h1>
          <p className="calculator-hero-subtitle">
            {t('calculator.hero.subtitle')}
          </p>
        </div>
        <div className="calculator-hero-image-container calculator-animate-fade-in-up calculator-delay-300">
          <img
            src="/images/solar-panel-hero.jpg"
            alt={t('calculator.hero.imageAlt')}
            className="calculator-hero-image"
          />
        </div>
        <div className="calculator-search-container calculator-animate-fade-in-up calculator-delay-600">
          <div className="calculator-search-box">
            <input
              ref={addressInputRef}
              type="text"
              placeholder={t('calculator.hero.searchPlaceholder')}
              className="calculator-search-input"
            />
            <button
              id="search-btn"
              className="calculator-search-button"
              onClick={geocodeAddress}
            >
              {t('calculator.hero.searchButton')}
            </button>
          </div>
        </div>
        <div className="calculator-chevron-container calculator-animate-fade-in calculator-delay-1000">
          <svg
            className="calculator-chevron-icon calculator-animate-bounce"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              d="M6 9l6 6 6-6"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </section>

      {/* Map */}
      <section className="calculator-map-section">
        <div className="calculator-map-container">
          <h2 className="calculator-section-title">
            {t('calculator.sections.map.title')}
          </h2>
          <div className="calculator-map-wrapper">
            {/* Drawing controls (replacement for the deprecated DrawingManager toolbar) */}
            <div className="calculator-draw-controls">
              {!isDrawing ? (
                <button
                  type="button"
                  className="calculator-draw-btn"
                  onClick={startDrawing}
                >
                  ✏️ {t('calculator.map.draw', { defaultValue: 'Draw Area' })}
                </button>
              ) : (
                <>
                  <span className="calculator-draw-hint">
                    {t('calculator.map.drawHint', {
                      defaultValue: 'Click on the map to add points',
                    })}{' '}
                    ({drawingPath.length})
                  </span>
                  <button
                    type="button"
                    className="calculator-draw-btn"
                    onClick={finishDrawing}
                  >
                    ✅ {t('calculator.map.finish', { defaultValue: 'Finish' })}
                  </button>
                  <button
                    type="button"
                    className="calculator-draw-btn"
                    onClick={undoLastPoint}
                  >
                    ↩️ {t('calculator.map.undo', { defaultValue: 'Undo' })}
                  </button>
                  <button
                    type="button"
                    className="calculator-draw-btn calculator-draw-btn-cancel"
                    onClick={cancelDrawing}
                  >
                    ✖ {t('calculator.map.cancel', { defaultValue: 'Cancel' })}
                  </button>
                </>
              )}
            </div>

            <GoogleMap
              id="map"
              mapContainerClassName="calculator-map"
              center={mapCenter}
              zoom={4} // zoomed-out view, onLoad will reset to 7.5 for TN
              onLoad={onMapLoad}
              onClick={handleMapClick}
              options={mapOptions}
            >
              {markerPosition && <Marker position={markerPosition} />}

              {/* Live drawing preview (replaces the deprecated DrawingManager) */}
              {isDrawing && drawingPath.length > 0 && (
                <>
                  <Polyline
                    path={drawingPath}
                    options={{
                      strokeColor: '#0000ff',
                      strokeWeight: 3,
                      clickable: false,
                    }}
                  />
                  {drawingPath.length >= 3 && (
                    <Polygon
                      paths={drawingPath}
                      options={{
                        fillColor: '#2196F3',
                        fillOpacity: 0.2,
                        strokeOpacity: 0,
                        clickable: false,
                      }}
                    />
                  )}
                  {drawingPath.map((pt, i) => (
                    <Marker
                      key={i}
                      position={pt}
                      options={{
                        clickable: false,
                        icon: {
                          path: window.google.maps.SymbolPath.CIRCLE,
                          scale: 5,
                          fillColor: '#ffffff',
                          fillOpacity: 1,
                          strokeColor: '#0000ff',
                          strokeWeight: 2,
                        },
                      }}
                    />
                  ))}
                </>
              )}
            </GoogleMap>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="calculator-results-section">
        <div className="calculator-results-container">
          <h2 className="calculator-section-title">
            {t('calculator.sections.results.title')}
          </h2>

          <div className="calculator-cards-grid">
            {/* 1) Area */}
            <div className="calculator-card" data-tooltip={TT.area}>
              <div className="calculator-card-content">
                <AreaIcon className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.area.title')}
                </h3>
                <p className="calculator-card-value">
                  {areaResult.toFixed(2)} m²
                </p>
              </div>
            </div>

            {/* 2) Rainfall */}
            <div className="calculator-card" data-tooltip={TT.rain}>
              <div className="calculator-card-content">
                <SunIcon className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.rain.title')}
                </h3>
                <p className="calculator-card-value">
                  {annualRainMM > 0 ? annualRainMM.toFixed(0) : '—'} mm/yr
                </p>
              </div>
            </div>

            {/* 3) Slope */}
            <div className="calculator-card" data-tooltip={TT.slope}>
              <div className="calculator-card-content">
                <Slope className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.slope.title')}
                </h3>
                <p className="calculator-card-value">
                  {slopePercent > 0 ? slopePercent.toFixed(1) : '—'} %
                </p>
              </div>
            </div>

            {/* 4) Peak Runoff (m³/hr) */}
            <div className="calculator-card" data-tooltip={TT.runoff}>
              <div className="calculator-card-content">
                <Runoff className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.runoff.title')}
                </h3>
                <p className="calculator-card-value">
                  {peakRunoffM3PerHr > 0
                    ? peakRunoffM3PerHr.toFixed(2)
                    : '—'}{' '}
                  m³/hr
                </p>
              </div>
            </div>

            {/* 5) Harvestable Volume */}
            <div className="calculator-card" data-tooltip={TT.harvest}>
              <div className="calculator-card-content">
                <Harvest className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.harvest.title')}
                </h3>
                <p className="calculator-card-value">
                  {harvestableKL > 0 ? harvestableKL.toFixed(1) : '—'} kL/yr
                </p>
              </div>
            </div>

            {/* 6) Roof Runoff */}
            <div className="calculator-card" data-tooltip={TT.roofRunoff}>
              <div className="calculator-card-content">
                <Runoff className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.roofRunoff.title')}
                </h3>
                <p className="calculator-card-value">
                  {roofRunoffKL > 0 ? roofRunoffKL.toFixed(1) : '—'} kL/yr
                </p>
              </div>
            </div>

            {/* 7) Principal Aquifer */}
            <div className="calculator-card" data-tooltip={TT.aquifer}>
              <div className="calculator-card-content">
                <Aquifer className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.aquifer.title')}
                </h3>
                <p className="calculator-card-value">{principalAquifer}</p>
              </div>
            </div>

            {/* 8) Dominant Soil Type */}
            <div className="calculator-card" data-tooltip={TT.soilType}>
              <div className="calculator-card-content">
                <Ground className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.soilType.title')}
                </h3>
                <p className="calculator-card-value">{soilType}</p>
              </div>
            </div>

            {/* 9) Depth to Groundwater */}
            <div className="calculator-card" data-tooltip={TT.gwdepth}>
              <div className="calculator-card-content">
                <Ground className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.gwDepth.title')}
                </h3>
                <p className="calculator-card-value">
                  {gwDepthM != null ? `${gwDepthM.toFixed(1)} m bgl` : '—'}
                </p>
              </div>
            </div>

            {/* 10) Recommended Structure */}
            <div className="calculator-card" data-tooltip={TT.structure}>
              <div className="calculator-card-content">
                <Structure className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.structure.title')}
                </h3>
                <p className="calculator-card-value">
                  {recommendedStructure}
                </p>
              </div>
            </div>

            {/* 11) Recommended Dimensions */}
            <div className="calculator-card" data-tooltip={TT.dims}>
              <div className="calculator-card-content">
                <FaRulerCombined className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.dims.title')}
                </h3>
                <p className="calculator-card-value">{recommendedDims}</p>
              </div>
            </div>

            {/* 12) Feasibility */}
            <div className="calculator-card" data-tooltip={TT.feas}>
              <div className="calculator-card-content">
                <Feas className="calculator-card-icon" />
                <h3 className="calculator-card-title">
                  {t('calculator.cards.feasibility.title')}
                </h3>
                <p className="calculator-card-value">
                  {feasibilityStatus}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Next Steps */}
      <section className="calculator-next-section">
        <div className="calculator-results-container">
          {errorMessage && (
            <p className="calculator-error-message">{errorMessage}</p>
          )}

          <div className="calculator-next-buttons">
  <button
    className="calculator-next-button primary"
    onClick={handleCalculateClick}
  >
    {t('calculator.next.viewReportCta')}
  </button>
</div>

        </div>
      </section>
    </div>
  );
};

export default Calculator;
