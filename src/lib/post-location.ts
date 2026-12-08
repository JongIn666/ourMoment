export type PostLocation = {
  location: string;
  latitude: number | null;
  longitude: number | null;
};

export type Coordinate = { latitude: number; longitude: number };

export const emptyLocation: PostLocation = {
  location: "",
  latitude: null,
  longitude: null,
};

export function hasCoordinates(value: {
  latitude?: number | null;
  longitude?: number | null;
}): value is Coordinate {
  return typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180;
}

export function getPostLocation(value: Partial<PostLocation>): PostLocation {
  return {
    location: value.location ?? "",
    latitude: hasCoordinates(value) ? value.latitude : null,
    longitude: hasCoordinates(value) ? value.longitude : null,
  };
}

export function groupPostsByLocation<T extends Partial<PostLocation> & { id: number; isDraft: boolean }>(posts: T[]) {
  const groups = new Map<string, { id: string; coordinate: Coordinate; posts: T[] }>();
  for (const post of posts) {
    if (post.isDraft || !hasCoordinates(post)) continue;
    const id = `${post.latitude.toFixed(5)},${post.longitude.toFixed(5)}`;
    let group = groups.get(id);
    if (!group) {
      group = { id, coordinate: { latitude: post.latitude, longitude: post.longitude }, posts: [] };
      groups.set(id, group);
    }
    group.posts.push(post);
  }
  return Array.from(groups.values());
}
