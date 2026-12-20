import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers } from 'lucide-react';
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

function createHazardIcon(report: HazardReport): L.DivIcon {
  const meta = HAZARD_META[report.hazard_type];
  const st = STATUS_META[report.status];
  const opacity = report.status === 'rejected' ? 0.45 : 1;

  return L.divIcon({
    className: 'RouteShield-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
    html: `
      <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;opacity:${opacity};">
        <div style="
          width:32px;height:32px;border-radius:9999px;
          background:#0D1626;border:2.5px solid ${meta.color};color:${meta.color};
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 4px 14px rgba(0,0,0,0.65);
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">${meta.svgPath}</svg>
        </div>
        <span style="
          position:absolute;right:1px;bottom:1px;width:10px;height:10px;
          border-radius:9999px;border:2px solid #080D18;background:${st.dotColor};
        "></span>
      </div>
    `,
  });
}

const userIcon = L.divIcon({
  className: 'RouteShield-marker',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#00D9FF;border:3px solid #080D18;box-shadow:0 0 14px #00D9FF;"></div>`,
});

const pinIcon = L.divIcon({
  className: 'RouteShield-marker',
  iconSize: [34, 34],
  iconAnchor: [17, 32],
  html: `<div style="width:34px;height:34px;color:#00D9FF;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.7));">
    <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/>
    </svg>
  </div>`,
});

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
  const markersRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Record<string, L.Marker>>({});
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const fittedRef = useRef(false);
  const centeredOnUserRef = useRef(false);
  const [darkTiles, setDarkTiles] = useState(true);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Neutral wide view when neither user GPS nor real reports exist yet
    const center: [number, number] = userPosition
      ? [userPosition.lat, userPosition.lng]
      : pickedCoords
      ? [pickedCoords.lat, pickedCoords.lng]
      : [20.5937, 78.9629];
    const zoom = userPosition || pickedCoords ? 15 : 5;

    const map = L.map(containerRef.current, { center, zoom });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

    reports.forEach((report) => {
      const meta = HAZARD_META[report.hazard_type];
      const st = STATUS_META[report.status];
      const safeImg = safeImageUrl(report.image_url);
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createHazardIcon(report),
      });

      const imgHtml = safeImg
        ? `<img src="${safeImg}" alt="${escapeHtml(meta.label)}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-top:8px;border:1px solid #21324B;" />`
        : '';

      const confHtml =
        report.confidence !== null
          ? `<div style="display:flex;justify-content:space-between;gap:12px;">
               <span style="color:#94a3b8;">Confidence</span>
               <span style="color:#00D9FF;font-family:monospace;">${Math.round(report.confidence * 100)}%</span>
             </div>`
          : '';

      marker.bindPopup(`
        <div style="min-width:210px;font-size:12px;line-height:1.5;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;">
            <strong style="color:${meta.color};font-size:13px;">${escapeHtml(meta.label)}</strong>
            <span style="font-size:10px;font-weight:600;color:${st.dotColor};">${st.label}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:2px;">
            <div style="display:flex;justify-content:space-between;gap:12px;">
              <span style="color:#94a3b8;">Location</span>
              <span style="font-family:monospace;font-size:10.5px;">${formatCoords(report.latitude, report.longitude)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;gap:12px;">
              <span style="color:#94a3b8;">Reported</span>
              <span>${formatRelativeTime(report.timestamp)}</span>
            </div>
            ${confHtml}
          </div>
          ${
            report.description
              ? `<p style="margin:6px 0 0;padding-top:6px;border-top:1px solid #21324B;color:#cbd5e1;font-size:11px;">${escapeHtml(report.description)}</p>`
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
  }, [reports, onSelectHazard, userPosition, pickedCoords]);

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
        color: '#00D9FF',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#00D9FF',
        fillOpacity: 0.08,
      }).addTo(layer);
    }

    L.marker([userPosition.lat, userPosition.lng], { icon: userIcon })
      .bindPopup(
        `<div style="font-size:12px;">
          <strong style="color:#00D9FF;">Your GPS Location</strong><br/>
          <span style="font-family:monospace;">${formatCoords(userPosition.lat, userPosition.lng)}</span>
          ${userPosition.accuracy ? `<br/><span style="color:#94a3b8;">Accuracy ±${Math.round(userPosition.accuracy)} m</span>` : ''}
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
      className={`relative w-full overflow-hidden rounded-2xl border border-[#21324B] ${heightClass} ${
        darkTiles ? 'osm-dark-filter' : ''
      }`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
      <button
        type="button"
        onClick={() => setDarkTiles((v) => !v)}
        className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-[#2D4364] bg-[#0D1626]/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:text-[#00D9FF] transition-colors"
      >
        <Layers className="h-3.5 w-3.5" />
        {darkTiles ? 'Dark Map' : 'Light Map'}
      </button>
      {pickMode && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-xl border border-[#00D9FF]/40 bg-[#0D1626]/90 px-3 py-1.5 text-xs text-[#7BE9FF]">
          Click on the map to adjust the hazard pin
        </div>
      )}
    </div>
  );
};
