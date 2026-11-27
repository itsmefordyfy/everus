import { Component, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type MapViewType from 'react-native-maps';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { MAP_AVAILABLE } from '../lib/map-support';
import type { MapRegion, PinGroup } from '../lib/memory-map';
import { STORY_STRINGS } from '../strings';

export type MemoryMapCanvasProps = {
  groups: readonly PinGroup[];
  /** Every pin in view when the map first opens (and when the pins change). */
  region: MapRegion;
  selectedKey: string | null;
  onSelect: (group: PinGroup) => void;
  /** A tap on the empty map: the open card closes. */
  onDeselect: () => void;
  /** The native map failed to start (a build without it): the screen falls back to the list. */
  onFailed: () => void;
};

class Boundary extends Component<{ onFailed: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailed();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const SIZE = 38;
const SIZE_SELECTED = 46;

/**
 * One place on the map: a round pin in the accent (a heart for one memory, the count for several). Drawn once and then
 * frozen (`tracksViewChanges` off) so a map of many pins stays smooth; drawn again for a moment when it is picked.
 */
function GroupMarker({ Marker, group, selected, onPress }: { Marker: ComponentType<Record<string, unknown>>; group: PinGroup; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const [drawnFor, setDrawnFor] = useState<boolean | null>(null);
  const tracking = drawnFor !== selected;
  useEffect(() => {
    const timer = setTimeout(() => setDrawnFor(selected), 800);
    return () => clearTimeout(timer);
  }, [selected]);
  const size = selected ? SIZE_SELECTED : SIZE;
  const count = group.memories.length;
  return (
    <Marker
      coordinate={{ latitude: group.lat, longitude: group.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 10 : 1}
      tracksViewChanges={tracking}
      accessibilityLabel={STORY_STRINGS.map.pinLabel(group.memories[0].title, count)}
      // A press picks the pin and opens its photo card; `onSelect` too, so the card follows however the system reports the tap.
      onPress={onPress}
      onSelect={onPress}>
      <View style={styles.pad}>
        <View style={[styles.pin, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primary, borderColor: selected ? theme.text : theme.onPrimary }]}>
          {count > 1 ? (
            <ThemedText type="label" themeColor="onPrimary" tabular>
              {count > 99 ? '99+' : String(count)}
            </ThemedText>
          ) : (
            <Icon name="heart" size={Math.round(size * 0.5)} color="onPrimary" filled />
          )}
        </View>
      </View>
    </Marker>
  );
}

function Canvas({ groups, region, selectedKey, onSelect, onDeselect }: Omit<MemoryMapCanvasProps, 'onFailed'>) {
  const scheme = useColorScheme();
  // Loaded here, not at the top: importing the library in a build without it would crash at launch, and a release export
  // loads every route in Node.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Maps = require('react-native-maps') as typeof import('react-native-maps');
  const { default: MapView, Marker } = Maps;
  const ref = useRef<MapViewType>(null);

  // New pins (a memory added or removed, the partner's sync): frame them all again.
  const framed = useRef(`${region.latitude},${region.longitude},${region.latitudeDelta},${region.longitudeDelta}`);
  useEffect(() => {
    const key = `${region.latitude},${region.longitude},${region.latitudeDelta},${region.longitudeDelta}`;
    if (framed.current === key) return;
    framed.current = key;
    ref.current?.animateToRegion(region, 400);
  }, [region]);

  return (
    <MapView
      ref={ref}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
      // Pins only come from stored memories: the phone's own location is never read or shown.
      showsUserLocation={false}
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      onPress={onDeselect}>
      {groups.map((group) => (
        <GroupMarker key={group.key} Marker={Marker as unknown as ComponentType<Record<string, unknown>>} group={group}
          selected={group.key === selectedKey}
          onPress={() => {
            // Glide the pin to the middle at the zoom the owner chose, so its bubble and card never sit on the edge.
            ref.current?.animateCamera({ center: { latitude: group.lat, longitude: group.lng } }, { duration: 300 });
            onSelect(group);
          }}
        />
      ))}
    </MapView>
  );
}

/**
 * The map behind the memory map screen: Apple Maps through react-native-maps, with a pin per place. Renders nothing where
 * it can't be drawn (Android without a Google key, a build without the native module): the screen lists the places.
 */
export function MemoryMapCanvas(props: MemoryMapCanvasProps) {
  if (!MAP_AVAILABLE) return null;
  const { onFailed, ...rest } = props;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Boundary onFailed={onFailed}>
        <Canvas {...rest} />
      </Boundary>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 4 },
  pin: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.3)' },
});
