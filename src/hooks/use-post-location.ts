import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";

import { emptyLocation, type PostLocation } from "@/lib/post-location";

async function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Could not get your location. Try again or choose a spot on the map.")), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function usePostLocation(autoFill = false) {
  const [location, setValue] = useState<PostLocation>(emptyLocation);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const request = useRef(0);
  const hasChosenLocation = useRef(false);

  const setLocation = useCallback((value: PostLocation) => {
    request.current += 1;
    hasChosenLocation.current = true;
    setValue(value);
    setIsLocating(false);
    setLocationError(null);
  }, []);

  const resetLocation = useCallback(() => {
    request.current += 1;
    hasChosenLocation.current = false;
    setValue(emptyLocation);
    setIsLocating(false);
    setLocationError(null);
  }, []);

  const locate = useCallback(async (askPermission: boolean, existingPermission?: Location.LocationPermissionResponse) => {
    if (!askPermission && hasChosenLocation.current) return;
    if (askPermission) hasChosenLocation.current = true;
    const currentRequest = ++request.current;
    try {
      const permission = existingPermission ?? await withTimeout(
        askPermission ? Location.requestForegroundPermissionsAsync() : Location.getForegroundPermissionsAsync(),
        15000,
      );
      if (currentRequest !== request.current) return;
      setLocationError(null);
      if (!permission.granted) {
        if (askPermission) setLocationError("Location access is off. You can choose a spot on the map instead.");
        return;
      }
      setIsLocating(true);
      const position = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 12000);
      if (currentRequest !== request.current) return;
      const { latitude, longitude } = position.coords;
      let name = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      try {
        const [address] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), 3000);
        if (address) {
          name = Array.from(new Set([address.name, address.city, address.region, address.country].filter(Boolean))).join(", ") || name;
        }
      } catch {}
      if (currentRequest === request.current) {
        hasChosenLocation.current = true;
        setValue({ location: name.slice(0, 255), latitude, longitude });
      }
    } catch (error) {
      if (currentRequest === request.current && askPermission) {
        setLocationError(error instanceof Error ? error.message : "Could not get your location. Choose a spot on the map instead.");
      }
    } finally {
      if (currentRequest === request.current) setIsLocating(false);
    }
  }, []);

  useEffect(() => {
    if (autoFill) {
      const currentRequest = request.current;
      withTimeout(Location.getForegroundPermissionsAsync(), 15000)
        .then((permission) => {
          if (currentRequest === request.current && permission.granted) void locate(false, permission);
        })
        .catch(() => {});
    }
    return () => {
      request.current += 1;
      setIsLocating(false);
    };
  }, [autoFill, locate]);

  return { location, setLocation, resetLocation, isLocating, locationError, useCurrentLocation: () => locate(true) };
}
