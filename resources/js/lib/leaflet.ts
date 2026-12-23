import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet-routing-machine';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';

// Default import (not namespace): the routing plugin mutates the Leaflet
// exports object (L.Routing), and those additions are only visible through
// the default export under ESM interop.
//
// leaflet.markercluster v2 is ESM-native: it exports the MarkerClusterGroup
// class and does NOT register the L.markerClusterGroup factory (its
// package.json also marks most files side-effect-free, so a bare
// `import 'leaflet.markercluster'` is tree-shaken away entirely — that
// shipped a build where clicking "Peta" crashed the katalog page).
// Attach the factory our components call.

// Leaflet is bundled from npm (the PHP Blade views loaded it from a CDN;
// bundling removes the third-party runtime dependency). Its API is typed
// loosely here because the plugin packages ship no usable types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LeafletGlobal = any;

const leafletGlobal = L as LeafletGlobal;
leafletGlobal.MarkerClusterGroup = MarkerClusterGroup;
leafletGlobal.markerClusterGroup = (options?: unknown) => new MarkerClusterGroup(options as never);

export function useLeaflet(_options: { cluster?: boolean; routing?: boolean } = {}): boolean {
    return true;
}

export function leaflet(): LeafletGlobal {
    return leafletGlobal;
}
