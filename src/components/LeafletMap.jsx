import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useDesignTheme } from '../context/ThemeContext.jsx';

/**
 * Free-tier OpenStreetMap Leaflet Map (Zero API Key, Zero Billing).
 * Supports:
 * - Multiple or single live moving bus markers
 * - Ordered route stop pins + connecting route polyline
 * - Interactive click-to-pick coordinate mode for Admin Stops editor
 */
export default function LeafletMap({
  stops = [],
  buses = [],
  center = [37.782, -122.41],
  zoom = 13,
  pickMode = false,
  pickedLocation = null,
  onPickLocation = null,
  routeColor = '',
  heightClass = 'h-full min-h-[380px]',
}) {
  const { effectiveColors } = useDesignTheme();
  const resolvedRouteColor = routeColor || effectiveColors.accent;
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    stopsLayer: null,
    polylineLayer: null,
    busesLayer: null,
    pickedLayer: null,
  });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    // OpenStreetMap standard free tile layer (no API key required)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layersRef.current.polylineLayer = L.layerGroup().addTo(map);
    layersRef.current.stopsLayer = L.layerGroup().addTo(map);
    layersRef.current.busesLayer = L.layerGroup().addTo(map);
    layersRef.current.pickedLayer = L.layerGroup().addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Attach / detach click handler for coordinate picker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (pickMode && onPickLocation) {
        onPickLocation({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        });
      }
    };

    map.on('click', handleClick);
    if (mapElRef.current) {
      mapElRef.current.style.cursor = pickMode ? 'crosshair' : 'grab';
    }
    return () => {
      map.off('click', handleClick);
    };
  }, [pickMode, onPickLocation]);

  // Render stops and route polyline
  useEffect(() => {
    const map = mapRef.current;
    const { stopsLayer, polylineLayer } = layersRef.current;
    if (!map || !stopsLayer || !polylineLayer) return;

    stopsLayer.clearLayers();
    polylineLayer.clearLayers();

    const sortedStops = [...stops].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const latLngs = [];

    sortedStops.forEach((stop, index) => {
      if (typeof stop.latitude !== 'number' || typeof stop.longitude !== 'number') return;
      const point = [stop.latitude, stop.longitude];
      latLngs.push(point);

      const stopIcon = L.divIcon({
        className: 'custom-stop-marker',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0F172A;border:2.5px solid ${resolvedRouteColor};color:#F8FAFC;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.45);">${stop.order ?? index + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      L.marker(point, { icon: stopIcon })
        .bindPopup(
          `<div style="min-width:140px;">
            <div style="font-weight:700;font-size:13px;">Stop #${stop.order ?? index + 1}: ${stop.name}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:4px;font-family:monospace;">${stop.latitude.toFixed(5)}, ${stop.longitude.toFixed(5)}</div>
          </div>`
        )
        .addTo(stopsLayer);
    });

    if (latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: resolvedRouteColor,
        weight: 4,
        opacity: 0.85,
        dashArray: '8, 6',
      }).addTo(polylineLayer);
    }

    if (latLngs.length > 0 && buses.length === 0 && !pickedLocation) {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    }
  }, [stops, resolvedRouteColor, buses.length, pickedLocation]);

  // Render live bus markers
  useEffect(() => {
    const map = mapRef.current;
    const { busesLayer } = layersRef.current;
    if (!map || !busesLayer) return;

    busesLayer.clearLayers();
    const validPoints = [];

    buses.forEach((bus) => {
      if (typeof bus.latitude !== 'number' || typeof bus.longitude !== 'number') return;
      if (bus.latitude === 0 && bus.longitude === 0) return;

      const pt = [bus.latitude, bus.longitude];
      validPoints.push(pt);

      const busIcon = L.divIcon({
        className: 'custom-bus-marker bus-marker-transition',
        html: `
          <div style="position:relative;width:42px;height:42px;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;inset:0;border-radius:9999px;background:${resolvedRouteColor}44;border:2px solid ${resolvedRouteColor};box-shadow:0 0 18px ${resolvedRouteColor}99;"></div>
            <div style="position:relative;width:30px;height:30px;border-radius:9999px;background:linear-gradient(135deg,${resolvedRouteColor},${effectiveColors.secondary});color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,0.45);">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
                <circle cx="7" cy="18" r="2"/>
                <circle cx="16" cy="18" r="2"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });

      L.marker(pt, { icon: busIcon, zIndexOffset: 500 })
        .bindPopup(
          `<div style="min-width:160px;">
            <div style="font-weight:700;font-size:13px;">${bus.busNumber || 'Active Bus'}</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${bus.driverName || 'On Route'}</div>
            <div style="font-size:11px;color:#22d3ee;margin-top:4px;font-family:monospace;">${bus.latitude.toFixed(5)}, ${bus.longitude.toFixed(5)}</div>
          </div>`
        )
        .addTo(busesLayer);
    });

    if (validPoints.length === 1) {
      map.panTo(validPoints[0], { animate: true, duration: 0.7 });
    } else if (validPoints.length > 1) {
      map.fitBounds(L.latLngBounds(validPoints), { padding: [56, 56], maxZoom: 15 });
    }
  }, [buses, resolvedRouteColor, effectiveColors.secondary]);

  // Render picked coordinate pin (for Admin Stops map picker)
  useEffect(() => {
    const map = mapRef.current;
    const { pickedLayer } = layersRef.current;
    if (!map || !pickedLayer) return;

    pickedLayer.clearLayers();
    if (
      pickedLocation &&
      typeof pickedLocation.latitude === 'number' &&
      typeof pickedLocation.longitude === 'number'
    ) {
      const pinIcon = L.divIcon({
        className: 'picked-stop-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#10B981;border:3px solid #FFFFFF;box-shadow:0 4px 14px rgba(16,185,129,0.6);"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([pickedLocation.latitude, pickedLocation.longitude], { icon: pinIcon }).addTo(pickedLayer);
      map.panTo([pickedLocation.latitude, pickedLocation.longitude], { animate: true });
    }
  }, [pickedLocation]);

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800/80 bg-[#070B14] shadow-inner`}>
      <div ref={mapElRef} className="w-full h-full z-0" />
      {pickMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] bg-[#0B1120]/95 backdrop-blur-md border border-emerald-500/40 text-emerald-200 px-3.5 py-1.5 rounded-lg text-xs font-medium pointer-events-none shadow-lg">
          Click anywhere on the map to set stop coordinates
        </div>
      )}
    </div>
  );
}
