import { PostVideo } from "@/components/post-media";
import { API_URL } from "@/constants/api";
import { useAuth } from "@/context/auth";
import type { GroupMember, UserPost } from "@/lib/auth-api";
import { getGroupHolidays, getHolidaysOn } from "@/lib/holidays";
import { useTheme } from '@/hooks/use-theme';
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

export function MonthlyMedia({
  posts,
  onPostPress,
  members = [],
}: {
  posts: UserPost[];
  onPostPress: (postId: number) => void;
  members?: GroupMember[];
}) {
  const Colors = useTheme();
  const { token } = useAuth();
  const months = new Map<
    string,
    { label: string; year: number; month: number; posts: UserPost[] }
  >();

  for (const post of [...posts].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )) {
    if (post.media.length === 0) continue;
    const date = new Date(post.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    let month = months.get(key);
    if (!month) {
      month = {
        label: date.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        }),
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        posts: [],
      };
      months.set(key, month);
    }
    month.posts.push(post);
  }

  if (months.size === 0) {
    return <Text style={[styles.empty, { color: Colors.interface.text }]}>No images or videos to display.</Text>;
  }

  return (
    <View style={styles.months}>
      {Array.from(months, ([key, month]) => (
        <View key={key} style={styles.month}>
          <Text accessibilityRole="header" style={[styles.heading, { color: Colors.heading }]}>
            {month.label}
          </Text>
          {getGroupHolidays(members, month.year)
            .filter((holiday) => holiday.month === month.month)
            .sort((a, b) => a.day - b.day)
            .map((holiday) => (
              <Text key={holiday.id} style={[styles.holidayLine, { color: Colors.interface.text }]}>
                {holiday.emoji} {holiday.name} · {month.label.split(" ")[0]}{" "}
                {holiday.day}
              </Text>
            ))}
          <View style={styles.grid}>
            {month.posts.flatMap((post) =>
              post.media.map((media) => {
                const holiday = getHolidaysOn(
                  new Date(post.createdAt),
                  members,
                )[0];
                const source = {
                  uri: media.url,
                  ...(token && media.url.startsWith(`${API_URL}/api/media/`)
                    ? {
                        headers: {
                          Authorization: `Token ${token}`,
                          "ngrok-skip-browser-warning": "true",
                        },
                      }
                    : {}),
                };

                return media.type === "video" ? (
                  <View key={media.id} style={[styles.tile, { backgroundColor: Colors.mediaTile }]}>
                    <PostVideo
                      source={source}
                      tapToFullscreen
                      contentFit="cover"
                    />
                    {holiday && (
                      <Text style={styles.holidayBadge}>{holiday.emoji}</Text>
                    )}
                  </View>
                ) : (
                  <Pressable
                    key={media.id}
                    accessibilityRole="button"
                    accessibilityLabel="Open photo post"
                    onPress={() => onPostPress(post.id)}
                    style={[styles.tile, { backgroundColor: Colors.mediaTile }]}
                  >
                    <Image
                      source={source}
                      style={styles.image}
                      resizeMode="cover"
                    />
                    {holiday && (
                      <Text style={styles.holidayBadge}>{holiday.emoji}</Text>
                    )}
                  </Pressable>
                );
              }),
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  months: {
    gap: 24,
  },
  month: {
    gap: 10,
  },
  heading: {fontSize: 20,
    fontWeight: "700",
  },
  holidayLine: {
    color: Colors.interface.text,
    fontSize: 14,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: "2%",
    rowGap: 8,
  },
  tile: {
    width: "32%",
    aspectRatio: 1,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  holidayBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    paddingHorizontal: 4,
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
  },
  empty: {
    padding: 16,
    textAlign: "center",
  },
});
