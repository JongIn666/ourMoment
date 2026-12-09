import { BackButtonView } from "@/components/back-button-view";
import { PostVideo } from "@/components/post-media";
import { SafeAreaViewThemed } from "@/components/safe-area-themed";
import { API_URL } from "@/constants/api";
import { useAuth } from "@/context/auth";
import { GroupThemeProvider } from '@/context/group-theme';
import { getGroupThemeColors } from '@/constants/theme';
import * as authApi from "@/lib/auth-api";
import { getWeatherOption } from "@/lib/weather";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

function getMediaSource(media: authApi.Media, token: string | null) {
  return {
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
}

export default function PostDetail() {
  const { postId, theme: initialTheme } = useLocalSearchParams<{ postId?: string; theme?: string }>();
  const { token } = useAuth();
  const { width, height } = useWindowDimensions();
  const [post, setPost] = useState<authApi.UserPost | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeMedia, setActiveMedia] = useState<authApi.Media | null>(null);
  const [groupTheme, setGroupTheme] = useState(initialTheme ?? 'mintyMemories');
  const Colors = getGroupThemeColors(groupTheme);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const id = Number(postId);
      if (!token || !Number.isInteger(id) || id <= 0) {
        setError("This post could not be found.");
        setIsLoading(false);
        return () => {
          isActive = false;
        };
      }

      setIsLoading(true);
      setError(null);
      authApi
        .getPost(token, id)
        .then((currentPost) => {
          if (isActive) {
            setPost(currentPost);
            if (currentPost.group && !initialTheme) {
              authApi.getGroup(token, currentPost.group)
                .then((currentGroup) => {
                  if (isActive) setGroupTheme(currentGroup.theme);
                })
                .catch(() => {});
            }
          }
        })
        .catch((caughtError: unknown) => {
          if (isActive) {
            setError(
              caughtError instanceof Error
                ? caughtError.message
                : "Could not load this post.",
            );
          }
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, [postId, token, initialTheme]),
  );

  const postDate = post ? new Date(post.createdAt) : null;
  const postColor = post?.tags?.[0]?.color || undefined;

  return (
    <GroupThemeProvider theme={groupTheme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <View style={styles.header}>
          <BackButtonView />
          <Text style={[styles.heading, { color: Colors.heading }]}>Post</Text>
          <View style={styles.headerSpacer} />
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.heading} style={styles.status} />
        ) : error || !post ? (
          <Text accessibilityRole="alert" style={[styles.message, { color: Colors.interface.text }]}>
            {error ?? "This post could not be found."}
          </Text>
        ) : (
          <ScrollView
            style={styles.contentScroll}
            contentContainerStyle={[
              styles.content,
              postColor ? { backgroundColor: postColor } : null,
            ]}
          >
            <View style={styles.authorRow}>
              <Image
                source={
                  post.author.profilePicUrl
                    ? { uri: post.author.profilePicUrl }
                    : require("@/assets/images/placeholder/jet-the-hmmmawk.png")
                }
                style={styles.avatar}
              />
              <View style={styles.authorInfo}>
                <Text style={[styles.authorName, { color: Colors.heading }]}>
                  {post.author.displayName || post.author.username}
                </Text>
                <Text style={[styles.date, { color: Colors.interface.text }]}>
                  {postDate?.toLocaleDateString()} ·{" "}
                  {postDate?.toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            </View>

                {!!post.location && <Text style={[styles.location, { color: Colors.heading }]}>📍 {post.location}</Text>}

            {!!post.content && (
              <Text style={[styles.caption, {color: Colors.text.normal}]}>{post.content}</Text>
            )}

            {(post.tags ?? []).length > 0 && (
              <View style={styles.tags}>
                {post.tags.map((tag) => (
                  <Text key={tag.id} style={[styles.tag, { color: Colors.interface.text }]}>
                    #{tag.name}
                  </Text>
                ))}
              </View>
            )}

            {post.media.length > 0 && (
              <View style={styles.mediaGrid}>
                {post.media.map((media) =>
                  media.type === "image" ? (
                    <Pressable
                      key={media.id}
                      accessibilityRole="button"
                      accessibilityLabel="Enlarge photo"
                      onPress={() => setActiveMedia(media)}
                      style={[styles.mediaTile, {backgroundColor: Colors.mediaTile}]}
                    >
                      <Image
                        source={getMediaSource(media, token)}
                        style={styles.thumbnail}
                        resizeMode="cover"
                      />
                    </Pressable>
                  ) : (
                    <View key={media.id} style={[styles.mediaTile, {backgroundColor: Colors.mediaTile}]}>
                      <PostVideo
                        source={getMediaSource(media, token)}
                        tapToFullscreen
                        contentFit="cover"
                      />
                    </View>
                  ),
                )}
              </View>
            )}

            {!!post.link && (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  Linking.openURL(post.link).catch(() =>
                    setError("Could not open this link."),
                  )
                }
              >
                <Text style={[styles.link, { color: Colors.textLink }]}>{post.link}</Text>
              </Pressable>
            )}

            {!!post.weather && (
              <Text
                accessibilityLabel={`Weather: ${getWeatherOption(post.weather).label}`}
                style={styles.weather}
              >
                {getWeatherOption(post.weather).emoji}
              </Text>
            )}

            {Object.entries(post.reactionCounts ?? {}).some(
              ([, count]) => count > 0,
            ) && (
              <View style={styles.reactions}>
                {Object.entries(post.reactionCounts)
                  .filter(([, count]) => count > 0)
                  .map(([emoji, count]) => (
                    <Text key={emoji} style={[styles.reaction, { color: Colors.interface.text }]}>
                      {emoji} {count}
                    </Text>
                  ))}
              </View>
            )}
          </ScrollView>
        )}

        <Modal
          visible={activeMedia !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setActiveMedia(null)}
        >
          <View style={[styles.viewer, {backgroundColor: Colors.mediaBG}]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close media viewer"
              onPress={() => setActiveMedia(null)}
              style={[styles.viewerClose, { backgroundColor: Colors.modalBG }]}
            >
              <Text style={[styles.viewerCloseText, {color: Colors.text.darkBG}]}>×</Text>
            </Pressable>
            {activeMedia?.type === "image" && (
              <Image
                source={getMediaSource(activeMedia, token)}
                style={{ width: width, height: height * 0.85 }}
                resizeMode="contain"
              />
            )}
          </View>
        </Modal>
      </SafeAreaViewThemed>
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "stretch",
  },
  heading: {fontSize: 22,
    fontWeight: "700",
  },
  headerSpacer: {
    width: 32,
  },
  status: {
    flex: 1,
  },
  contentScroll: {
    flex: 1,
    alignSelf: "stretch",
    width: "100%",
  },
  message: {padding: 18,
  },
  content: {
    flexGrow: 1,
    alignSelf: "stretch",
    gap: 16,
    padding: 14,
    paddingBottom: 32,
    borderWidth: 2,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 48,
    height: 48,
  },
  authorInfo: {
    flex: 1,
    gap: 3,
  },
  authorName: {fontSize: 17,
    fontWeight: "700",
  },
  date: {fontSize: 13,
  },
  caption: {
    fontSize: 17,
    lineHeight: 25,
  },
  location: {
    fontSize: 15,
  },
  mediaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  mediaTile: {
    width: "48%",
    aspectRatio: 1,
    position: "relative",
    overflow: "hidden"
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  link: {textDecorationLine: "underline",
  },
  weather: {
    fontSize: 28,
  },
  reactions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  reaction: {fontSize: 15,
  },
  viewer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  viewerClose: {
    position: "absolute",
    zIndex: 2,
    top: 48,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerCloseText: {
    fontSize: 34,
    lineHeight: 38,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {fontSize: 15,
  },
});
