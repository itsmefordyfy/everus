/**
 * The demo couple's photos: real photographs from Unsplash (Unsplash License: free to use, commercial use included,
 * no attribution required), fetched through Picsum Photos' public API on 2026-11-22. Photographers and source pages
 * are in assets/demo/credits.json. Bundled with the app and copied into Documents/demo/ when demo data is first
 * turned on, so rows can point at them like any kept photo (`documents://demo/<file>`).
 */
export const DEMO_PHOTOS = {
  'cover-bench-sunset': { source: require('../../../assets/demo/cover-bench-sunset.jpg'), width: 1400, height: 927 },
  'cafe-first-date': { source: require('../../../assets/demo/cafe-first-date.jpg'), width: 1400, height: 933 },
  'morning-tea': { source: require('../../../assets/demo/morning-tea.jpg'), width: 1400, height: 914 },
  'date-night-lights': { source: require('../../../assets/demo/date-night-lights.jpg'), width: 1400, height: 1867 },
  'tuscany-villa': { source: require('../../../assets/demo/tuscany-villa.jpg'), width: 1400, height: 933 },
  santorini: { source: require('../../../assets/demo/santorini.jpg'), width: 1400, height: 866 },
  'bruges-canal': { source: require('../../../assets/demo/bruges-canal.jpg'), width: 1400, height: 933 },
  'beach-sunset': { source: require('../../../assets/demo/beach-sunset.jpg'), width: 1400, height: 934 },
  'mountain-hike': { source: require('../../../assets/demo/mountain-hike.jpg'), width: 1400, height: 1019 },
  'cooking-together': { source: require('../../../assets/demo/cooking-together.jpg'), width: 1400, height: 929 },
  vineyard: { source: require('../../../assets/demo/vineyard.jpg'), width: 1400, height: 2100 },
  'autumn-park': { source: require('../../../assets/demo/autumn-park.jpg'), width: 1400, height: 754 },
  'first-apartment': { source: require('../../../assets/demo/first-apartment.jpg'), width: 1400, height: 788 },
  'balloon-ride': { source: require('../../../assets/demo/balloon-ride.jpg'), width: 1400, height: 515 },
  'vintage-camera': { source: require('../../../assets/demo/vintage-camera.jpg'), width: 1400, height: 927 },
  'beach-bike': { source: require('../../../assets/demo/beach-bike.jpg'), width: 1400, height: 1050 },
  // The couple's profile pictures (2026-11-25, owner: profile pictures for each person in the demo): illustrations drawn for the demo, not photographs.
  mia: { source: require('../../../assets/demo/mia.jpg'), width: 600, height: 600 },
  leo: { source: require('../../../assets/demo/leo.jpg'), width: 600, height: 600 },
} as const;

export type DemoPhoto = keyof typeof DEMO_PHOTOS;

/** Where a demo photo is kept, in the form rows store. */
export const demoPhotoUri = (name: DemoPhoto) => `documents://demo/${name}.jpg`;
