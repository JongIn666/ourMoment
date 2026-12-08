import type { Coordinate } from "@/lib/post-location";

export type MapPoint = {
  id: string;
  coordinate: Coordinate;
  title: string;
  subtitle?: string;
};

export type LocationMapProps = {
  points: MapPoint[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  onChoose?: (coordinate: Coordinate) => void;
};
