import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { LocationMap } from "@/components/location-map";
import { Colors as DefaultColors } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { UserPost } from "@/lib/auth-api";
import { groupPostsByLocation } from "@/lib/post-location";

export function PostsMap({ posts, onPostPress }: { posts: UserPost[]; onPostPress: (id: number) => void }) {
  const Colors = useTheme();
  const groups = groupPostsByLocation(posts);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = groups.find((group) => group.id === selectedId);

  return (
    <View style={[styles.container, { borderColor: Colors.box.border }]}>
      <LocationMap
        points={groups.map((group) => ({
          id: group.id,
          coordinate: group.coordinate,
          title: group.posts.length > 1 ? `${group.posts.length} posts · ${group.posts[0].location}` : group.posts[0].content || group.posts[0].location || "View post",
          subtitle: group.posts.length > 1 ? "Tap to choose a post" : `${group.posts[0].author.displayName || group.posts[0].author.username} · ${new Date(group.posts[0].createdAt).toLocaleDateString()}`,
        }))}
        selectedId={selected?.id}
        onSelect={(id) => {
          const group = groups.find((item) => item.id === id);
          if (group?.posts.length === 1) onPostPress(group.posts[0].id);
          else setSelectedId(id);
        }}
      />
      {groups.length === 0 && (
        <View pointerEvents="none" style={styles.empty}>
          <Text style={[styles.emptyText, { color: Colors.interface.text, backgroundColor: Colors.box.background }]}>{posts.length ? "No posts with map locations yet." : "No posts match these filters."}</Text>
        </View>
      )}
      {selected && (
        <View style={[styles.selection, { backgroundColor: Colors.box.background, borderColor: Colors.box.border }]}>
          <View style={styles.selectionHeader}>
            <Text style={[styles.heading, { color: Colors.heading }]} numberOfLines={2}>{selected.posts[0].location || "Posts at this location"}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close location posts" onPress={() => setSelectedId(null)} style={styles.close}>
              <Text style={[styles.closeText, { color: Colors.heading }]}>×</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.postList} contentContainerStyle={styles.postListContent}>
            {selected.posts.map((post) => (
              <Pressable
                key={post.id}
                accessibilityRole="button"
                accessibilityLabel={`Open post by ${post.author.displayName || post.author.username}`}
                onPress={() => onPostPress(post.id)}
                style={[styles.post, { borderColor: Colors.box.border }]}
              >
                <Text style={[styles.author, { color: Colors.heading }]}>{post.author.displayName || post.author.username}</Text>
                <Text numberOfLines={3} style={styles.caption}>{post.content || "View post"}</Text>
                <Text style={[styles.date, { color: Colors.interface.text }]}>{new Date(post.createdAt).toLocaleString()}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: "100%", minHeight: 240, borderWidth: 2, borderColor: DefaultColors.box.border, overflow: "hidden" },
  empty: { position: "absolute", left: 16, right: 16, top: 16, padding: 12, backgroundColor: DefaultColors.box.background },
  emptyText: { color: DefaultColors.interface.text, textAlign: "center", fontSize: 14 },
  selection: { position: "absolute", bottom: 0, left: 0, right: 0, maxHeight: "55%", backgroundColor: DefaultColors.box.background, padding: 12, borderTopWidth: 2, borderColor: DefaultColors.box.border },
  selectionHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  heading: { flex: 1, color: DefaultColors.heading, fontSize: 17, fontWeight: "700" },
  close: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  closeText: { color: DefaultColors.heading, fontSize: 30 },
  postList: { flexShrink: 1 },
  postListContent: { paddingBottom: 120 },
  post: { paddingVertical: 12, gap: 4, borderBottomWidth: 1, borderColor: DefaultColors.box.border },
  author: { color: DefaultColors.heading, fontSize: 14, fontWeight: "600" },
  caption: { color: "#000000", fontSize: 14 },
  date: { color: DefaultColors.interface.text, fontSize: 12 },
});
