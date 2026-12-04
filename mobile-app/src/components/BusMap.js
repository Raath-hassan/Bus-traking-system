import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { theme } from '../theme/theme';

/**
 * OpenStreetMap Leaflet WebView component for Expo Go (Android/iOS).
 * Chosen over react-native-maps because react-native-webview + Leaflet requires
 * ZERO native map SDK keys, ZERO billing accounts, and works 100% reliably inside Expo Go.
 */
export default function BusMap({ bus = null, stops = [] }) {
  const webViewRef = useRef(null);

  const htmlContent = useMemo(
    () => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #020617; }
    .bus-badge {
      width: 36px; height: 36px; border-radius: 50%;
      background: #0EA5E9; border: 3px solid #FFFFFF;
      box-shadow: 0 0 18px rgba(14, 165, 233, 0.7);
      display: flex; align-items: center; justify-content: center;
      color: #FFFFFF; font-weight: 800; font-family: sans-serif; font-size: 13px;
    }
    .stop-badge {
      width: 24px; height: 24px; border-radius: 50%;
      background: #0F172A; border: 2px solid #10B981;
      color: #F8FAFC; font-weight: 700; font-family: sans-serif; font-size: 11px;
      display: flex; align-items: center; justify-content: center;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: true }).setView([37.782, -122.41], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    let busMarker = null;
    const stopLayer = L.layerGroup().addTo(map);
    const polyLayer = L.layerGroup().addTo(map);

    window.updateTransitMap = function(payload) {
      try {
        const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
        const stops = data.stops || [];
        const bus = data.bus || null;

        stopLayer.clearLayers();
        polyLayer.clearLayers();

        const latLngs = [];
        stops.forEach((s, idx) => {
          if (typeof s.latitude === 'number' && typeof s.longitude === 'number') {
            const pt = [s.latitude, s.longitude];
            latLngs.push(pt);
            const icon = L.divIcon({
              className: '',
              html: '<div class="stop-badge">' + (s.order || idx + 1) + '</div>',
              iconSize: [24, 24],
              iconAnchor: [12, 12]
            });
            L.marker(pt, { icon }).bindPopup('<b>' + s.name + '</b>').addTo(stopLayer);
          }
        });

        if (latLngs.length >= 2) {
          L.polyline(latLngs, { color: '#0EA5E9', weight: 4, dashArray: '8,6' }).addTo(polyLayer);
        }

        if (bus && typeof bus.latitude === 'number' && typeof bus.longitude === 'number') {
          const bPt = [bus.latitude, bus.longitude];
          const bIcon = L.divIcon({
            className: '',
            html: '<div class="bus-badge">BUS</div>',
            iconSize: [36, 36],
            iconAnchor: [18, 18]
          });
          if (!busMarker) {
            busMarker = L.marker(bPt, { icon: bIcon, zIndexOffset: 500 }).addTo(map);
            map.setView(bPt, 15);
          } else {
            busMarker.setLatLng(bPt);
            map.panTo(bPt, { animate: true });
          }
        } else {
          if (busMarker) {
            map.removeLayer(busMarker);
            busMarker = null;
          }
          if (latLngs.length > 0) {
            map.fitBounds(L.latLngBounds(latLngs), { padding: [40, 40], maxZoom: 15 });
          }
        }
      } catch (e) {}
    };
  </script>
</body>
</html>
`,
    []
  );

  useEffect(() => {
    if (!webViewRef.current) return;
    const payload = JSON.stringify({ bus, stops });
    webViewRef.current.injectJavaScript(
      `window.updateTransitMap(${JSON.stringify(payload)}); true;`
    );
  }, [bus, stops]);

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: htmlContent }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        style={styles.webview}
        onLoadEnd={() => {
          const payload = JSON.stringify({ bus, stops });
          webViewRef.current?.injectJavaScript(
            `window.updateTransitMap(${JSON.stringify(payload)}); true;`
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  webview: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
});
