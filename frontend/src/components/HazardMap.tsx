import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Radio } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { HAZARD_META, STATUS_META } from '../lib/constants';
import { formatCoords, formatRelativeTime } from '../lib/geo';
import { GeoPosition, HazardReport } from '../types/hazard';

interface HazardMapProps {
  reports: HazardReport[];
  userPosition?: GeoPosition | null;
  heightClass?: string;
  focusHazardId?: string | null;
  onSelectHazard?: (report: HazardReport) => void;
  pickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  radiusMeters?: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageUrl(url: string | null): string | null {
  if (!url) return null;
  if (
    url.startsWith('/') ||
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('data:image/')
  ) {
    return escapeHtml(url);
  }
  return null;
}

function createHazardIcon(report: HazardReport, isDark: boolean): L.DivIcon {
  const meta = HAZARD_META[report.hazard_type];
  const st = STATUS_META[report.status];
  const opacity = report.status === 'rejected' ? 0.45 : 1;
  const innerBg = isDark ? '#0E261D' : '#FFFFFF';
  const dotBorder = isDark ? '#0B1D16' : '#FFFFFF';

  return L.divIcon({
    className: 'RouteShield-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20],
    html: `
      <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;opacity:${opacity};">
        <div style="
          position:absolute;inset:2px;border-radius:9999px;
          background:${meta.color};opacity:0.18;
        "></div>
        <div style="
          position:relative;width:32px;height:32px;border-radius:9999px;
          background:${innerBg};border:2.5px solid ${meta.color};color:${meta.color};
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 6px 16px -3px rgba(11,45,32,0.35);
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">${meta.svgPath}</svg>
        </div>
        <span style="
          position:absolute;right:2px;bottom:2px;width:11px;height:11px;
          border-radius:9999px;border:2px solid ${dotBorder};background:${st.dotColor};
          box-shadow:0 1px 3px rgba(0,0,0,0.35);
        "></span>
      </div>
    `,
  });
}

const userIcon = L.divIcon({
  className: 'RouteShield-marker',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
  html: `
    <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:#107A4B;opacity:0.28;"></div>
      <div style="width:14px;height:14px;border-radius:9999px;background:#107A4B;border:3px solid #FFFFFF;box-shadow:0 2px 10px rgba(16,122,75,0.65);"></div>
    </div>
  `,
});

const pinIcon = L.divIcon({
  className: 'RouteShield-marker',
  iconSize: [36, 36],
  iconAnchor: [18, 34],
  html: `<div style="width:36px;height:36px;color:#107A4B;filter:drop-shadow(0 4px 10px rgba(11,45,32,0.45));">
    <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/>
    </svg>
  </div>`,
});

const ECO_TOPO_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

export const HazardMap: React.FC<HazardMapProps> = ({
  reports,
  userPosition,
  heightClass = 'h-[480px]',
  focusHazardId,
  onSelectHazard,
  pickMode = false,
  pickedCoords,
  onPickCoords,
  radiusMeters,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Record<string, L.Marker>>({});
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const fittedRef = useRef(false);
  const centeredOnUserRef = useRef(false);

  const { resolvedTheme } = useTheme();
  const [darkTilesOverride, setDarkTilesOverride] = useState<boolean | null>(null);
  const darkTiles = darkTilesOverride !== null ? darkTilesOverride : resolvedTheme === 'dark';

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center: [number, number] = userPosition
      ? [userPosition.lat, userPosition.lng]
      : pickedCoords
      ? [pickedCoords.lat, pickedCoords.lng]
      : [20.5937, 78.9629];
    const zoom = userPosition || pickedCoords ? 15 : 5;

    const map = L.map(containerRef.current, { center, zoom, zoomControl: false });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    tileLayerRef.current = L.tileLayer(ECO_TOPO_TILES, {
      maxZoom: 19,
      maxNativeZoom: 17,
      attribution: 'Tiles &copy; Esri &mdash; OpenStreetMap contributors',
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (pickMode) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickCoords?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });
    }

    window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No API key required: CSS classes handle Eco Light vs Midnight Forest Dark styling on Esri World Topo.

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickMode) return;
    map.off('click');
    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickCoords?.({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });
  }, [pickMode, onPickCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerMapRef.current = {};

    const subtleText = darkTiles ? '#B6D5C3' : '#3B5B4B';
    const strongText = darkTiles ? '#EAF5EE' : '#0B2D20';
    const divider = darkTiles ? 'rgba(209,234,222,0.16)' : 'rgba(11,45,32,0.12)';

    reports.forEach((report) => {
      const meta = HAZARD_META[report.hazard_type];
      const st = STATUS_META[report.status];
      const safeImg = safeImageUrl(report.image_url);
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createHazardIcon(report, darkTiles),
      });

      const imgHtml = safeImg
        ? `<img src="${safeImg}" alt="${escapeHtml(meta.label)}" style="width:100%;height:115px;object-fit:cover;border-radius:10px;margin-top:8px;border:1px solid ${divider};" />`
        : '';

      const confHtml =
        report.confidence !== null
          ? `<div style="display:flex;justify-content:space-between;gap:12px;">
               <span style="color:${subtleText};">Confidence</span>
               <span style="color:#107A4B;font-weight:700;font-family:monospace;">${Math.round(report.confidence * 100)}%</span>
             </div>`
          : '';

      marker.bindPopup(`
        <div style="min-width:220px;font-size:12px;line-height:1.5;color:${strongText};">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;">
            <strong style="color:${meta.color};font-size:13.5px;">${escapeHtml(meta.label)}</strong>
            <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:9999px;background:${st.dotColor}22;color:${st.dotColor};">${st.label}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:3px;">
            <div style="display:flex;justify-content:space-between;gap:12px;">
              <span style="color:${subtleText};">Location</span>
              <span style="font-family:monospace;font-size:10.5px;">${formatCoords(report.latitude, report.longitude)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;gap:12px;">
              <span style="color:${subtleText};">Reported</span>
              <span>${formatRelativeTime(report.timestamp)}</span>
            </div>
            ${confHtml}
          </div>
          ${
            report.description
              ? `<p style="margin:7px 0 0;padding-top:7px;border-top:1px solid ${divider};color:${subtleText};font-size:11.5px;">${escapeHtml(report.description)}</p>`
              : ''
          }
          ${imgHtml}
        </div>
      `);

      marker.on('click', () => onSelectHazard?.(report));
      marker.addTo(layer);
      markerMapRef.current[report.id] = marker;
    });

    if (!fittedRef.current && reports.length > 0 && !userPosition && !pickedCoords) {
      fittedRef.current = true;
      const group = L.featureGroup(Object.values(markerMapRef.current));
      try {
        map.fitBounds(group.getBounds().pad(0.25), { maxZoom: 15 });
      } catch {
        // ignore
      }
    }
  }, [reports, onSelectHazard, userPosition, pickedCoords, darkTiles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusHazardId) return;
    const marker = markerMapRef.current[focusHazardId];
    if (marker) {
      map.flyTo(marker.getLatLng(), 16, { duration: 0.6 });
      marker.openPopup();
    }
  }, [focusHazardId, reports]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!userPosition) return;

    if (radiusMeters && radiusMeters > 0) {
      L.circle([userPosition.lat, userPosition.lng], {
        radius: radiusMeters,
        color: '#107A4B',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#107A4B',
        fillOpacity: 0.10,
      }).addTo(layer);
    }

    L.marker([userPosition.lat, userPosition.lng], { icon: userIcon })
      .bindPopup(
        `<div style="font-size:12px;">
          <strong style="color:#107A4B;">Your GPS Location</strong><br/>
          <span style="font-family:monospace;">${formatCoords(userPosition.lat, userPosition.lng)}</span>
          ${userPosition.accuracy ? `<br/><span style="color:#6B8E70;">Accuracy ±${Math.round(userPosition.accuracy)} m</span>` : ''}
        </div>`
      )
      .addTo(layer);

    if (!centeredOnUserRef.current) {
      centeredOnUserRef.current = true;
      map.flyTo([userPosition.lat, userPosition.lng], 15, { duration: 0.6 });
    }
  }, [userPosition, radiusMeters]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!pickedCoords) {
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      return;
    }
    if (!pickMarkerRef.current) {
      pickMarkerRef.current = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: pinIcon,
      }).addTo(map);
    } else {
      pickMarkerRef.current.setLatLng([pickedCoords.lat, pickedCoords.lng]);
    }
  }, [pickedCoords]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--rs-border-strong)] shadow-md ${heightClass} ${
        darkTiles ? 'eco-map-dark' : 'eco-map-light'
      }`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Top-Left Live Eco Map Badge */}
      <div className="pointer-events-none absolute top-3 left-3 z-[400] inline-flex items-center gap-2 rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--rs-text)] shadow-sm backdrop-blur-md">
        <Radio className="h-3.5 w-3.5 text-[#107A4B] animate-pulse" />
        <span>Live Hazard Map</span>
      </div>

      {/* Top-Right Basemap Style Toggle */}
      <button
        type="button"
        onClick={() => setDarkTilesOverride((v) => !(v !== null ? v : resolvedTheme === 'dark'))}
        className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--rs-text)] shadow-sm backdrop-blur-md hover:border-[#107A4B] transition-colors"
      >
        <Layers className="h-3.5 w-3.5 text-[#107A4B]" />
        {darkTiles ? 'Midnight Map' : 'Eco Map'}
      </button>

      {pickMode && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-xl border border-[#107A4B]/50 bg-[var(--rs-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] shadow-sm backdrop-blur-md">
          Click on the map to adjust the hazard pin
        </div>
      )}
    </div>
  );
};
