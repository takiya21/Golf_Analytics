import React, { createContext } from 'react';
import { useJsApiLoader } from '@react-google-maps/api';

// Google Maps のロード状態を共有する Context
export const GoogleMapsContext = createContext({ isLoaded: false, loadError: null });

export function GoogleMapsProvider({ children }) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const hasValidKey = apiKey && apiKey !== 'YOUR_API_KEY_HERE';

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: hasValidKey ? apiKey : '',
    id: 'google-map-script',
  });

  return (
    <GoogleMapsContext.Provider value={{ isLoaded: hasValidKey && isLoaded, loadError, hasValidKey }}>
      {children}
    </GoogleMapsContext.Provider>
  );
}
