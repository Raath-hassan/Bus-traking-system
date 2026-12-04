# TransitPulse — Smart Bus Tracking System

Complete full-stack Smart Bus Tracking System built with **React + Vite (Web App & Admin Dashboard)**, **React Native + Expo Managed Workflow (Android Mobile App, JavaScript)**, **Firebase Auth & Cloud Firestore (Spark Free Plan)**, **OpenStreetMap + Leaflet (Zero API Key / Zero Billing)**, and **Three.js 3D Visualization**.

## Map Choice Rationale (Expo Go Free Tier)
- **Mobile App (`mobile-app/src/components/BusMap.js`)**: Uses **`react-native-webview` + Leaflet with OpenStreetMap tiles** (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`). This approach requires **no Google Maps API key**, **no billing account**, and **no custom native modules**, so it runs reliably out-of-the-box inside **Expo Go** on Android.
- **Web App (`src/components/LeafletMap.jsx`)**: Uses **Leaflet + OpenStreetMap tiles** directly for live fleet tracking, passenger route maps, and interactive click-to-pick stop coordinates.

## Folder Structure
```text
├── firebase-applet-config.json      # Provisioned Firebase config (shared by Web & Mobile)
├── firebase-blueprint.json          # Firestore entity & collection schema IR
├── firestore.rules                  # Hardened Zero-Trust Firestore security rules
├── scripts/
│   └── simulate-bus.mjs             # CLI bus movement simulator for demos
├── src/                             # Live Web App (Admin Dashboard, Passenger Map, Driver Console)
│   ├── components/
│   │   ├── AdminDashboard.jsx
│   │   ├── AuthScreen.jsx
│   │   ├── DriverView.jsx
│   │   ├── LeafletMap.jsx
│   │   ├── PassengerView.jsx
│   │   └── Transit3DScene.jsx
│   ├── context/AuthContext.jsx
│   ├── services/
│   │   ├── authService.js
│   │   ├── firebase.js
│   │   └── transitService.js
│   └── utils/geo.js
└── mobile-app/                      # React Native + Expo Go Mobile App (JavaScript only)
    ├── App.js
    ├── app.json
    ├── package.json
    └── src/
        ├── components/BusMap.js
        ├── context/AuthContext.js
        ├── navigation/AppNavigator.js
        ├── screens/
        │   ├── AdminNoticeScreen.js
        │   ├── DriverScreen.js
        │   ├── LoginScreen.js
        │   ├── PassengerScreen.js
        │   └── RegisterScreen.js
        ├── services/
        │   ├── authService.js
        │   ├── firebase.js
        │   ├── locationService.js
        │   └── routeService.js
        ├── theme/theme.js
        └── utils/geo.js
```

## Firestore Data Model
- `users/{uid}`: `{ uid, name, email, role ("admin"|"driver"|"passenger"), phone, assignedBusNumber }`
- `admins/{uid}`: `{ email, name, createdAt }`
- `routes/{routeId}`: `{ name, busNumber, assignedDriverId, stopIds[], color }`
- `stops/{stopId}`: `{ name, latitude, longitude, routeId, order }`
- `bus_locations/{driverId}`: `{ driverId, routeId, latitude, longitude, timestamp, isActive, speedKmh, heading, busNumber, driverName }`

## Running the Mobile App (Expo Go)
```bash
cd mobile-app
npm install
npx expo start
```
Scan the QR code with **Expo Go** on Android. Note: If using Email/Password login, ensure **Email/Password** is enabled in Firebase Console → Authentication → Sign-in method.
