import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { useTheme } from "@/hooks/use-theme";
import type { LocationMapProps } from "./location-map.types";

export function LocationMap({ points, selectedId, onSelect, onChoose }: LocationMapProps) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const coordinates = JSON.stringify(points.map((point) => point.coordinate));
  const first = points[0]?.coordinate;

  useEffect(() => {
    if (!ready || onChoose) return;
    const locations = JSON.parse(coordinates);
    if (locations.length === 1) {
      map.current?.animateToRegion({ ...locations[0], latitudeDelta: 0.04, longitudeDelta: 0.04 }, 300);
    } else if (locations.length > 1) {
      map.current?.fitToCoordinates(locations, { edgePadding: { top: 90, right: 70, bottom: 80, left: 70 }, animated: true });
    }
  }, [coordinates, ready, onChoose]);

  return (
    <MapView
      ref={map}
      style={styles.map}
      initialRegion={first ? { ...first, latitudeDelta: 0.04, longitudeDelta: 0.04 } : {
        latitude: 39.8283, longitude: -98.5795, latitudeDelta: 45, longitudeDelta: 60,
      }}
      onMapReady={() => setReady(true)}
      onPress={onChoose ? (event) => onChoose(event.nativeEvent.coordinate) : undefined}
      showsUserLocation={false}
      showsMyLocationButton={false}
    >
      {points.map((point) => (
        <Marker
          key={point.id}
          coordinate={point.coordinate}
          anchor={{ x: 0.5, y: 1 }}
          draggable={!!onChoose}
          onDragEnd={onChoose ? (event) => onChoose(event.nativeEvent.coordinate) : undefined}
          onPress={() => onSelect?.(point.id)}
          accessibilityLabel={point.title}
        >
          <View style={styles.marker}>
            <View style={[styles.blurb, point.id === selectedId && styles.selected]}>
              <Text numberOfLines={2} style={styles.title}>{point.title}</Text>
              {!!point.subtitle && <Text numberOfLines={1} style={styles.subtitle}>{point.subtitle}</Text>}
            </View>
            <View style={styles.pin} />
          </View>
        </Marker>
      ))}
    </MapView>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  map: { flex: 1, width: "100%" },
  marker: { alignItems: "center", padding: 3 },
  blurb: { width: 154, padding: 8, gap: 3, backgroundColor: Colors.box.background, borderColor: Colors.box.border, borderWidth: 2, borderRadius: 6 },
  selected: { borderColor: Colors.button.primary.border },
  title: { color: Colors.heading, fontSize: 13, fontWeight: "700" },
  subtitle: { color: Colors.interface.text, fontSize: 11 },
  pin: { width: 12, height: 12, backgroundColor: Colors.icon.darkLime, borderRadius: 6, borderWidth: 2, borderColor: Colors.box.background },
});
