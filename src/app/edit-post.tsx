import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BackButtonView } from "@/components/back-button-view";
import { DateTimeFields } from "@/components/date-time-fields";
import { LoginButton } from "@/components/login-button";
import { PostMedia } from "@/components/post-media";
import { PostLocationField } from "@/components/post-location-field";
import { SafeAreaViewThemed } from "@/components/safe-area-themed";
import { TagPicker } from "@/components/tag-picker";
import { TextInputThemed } from "@/components/text-input-themed";
import { WeatherMenu } from "@/components/weather-menu";
import { useAuth } from "@/context/auth";
import { usePostMedia } from "@/hooks/use-post-media";
import { usePostLocation } from "@/hooks/use-post-location";
import { GroupThemeProvider } from '@/context/group-theme';
import { getGroupThemeColors } from '@/constants/theme';
import * as authApi from "@/lib/auth-api";
import { parsePostLink } from "@/lib/post-link";
import { getPostLocation } from "@/lib/post-location";

export default function EditPost() {
  const router = useRouter();
  const {
    postId,
    content: initialContent,
    createdAt,
    theme: initialTheme,
  } = useLocalSearchParams<{
    postId?: string;
    content?: string;
    createdAt?: string;
    theme?: string;
  }>();
  const { token } = useAuth();
  const postLocation = usePostLocation();
  const setLocation = postLocation.setLocation;
  const { media, setMedia, isPicking, mediaError, handlePickMedia } =
    usePostMedia();
  const [loadedPost, setPost] = useState<authApi.UserPost | null>(null);
  const [removedMedia, setRemovedMedia] = useState<number[]>([]);
  const [content, setContent] = useState(initialContent ?? "");
  const [link, setLink] = useState("");
  const [weather, setWeather] = useState("");
  const [postDate, setPostDate] = useState(() => {
    const parsedDate = createdAt ? new Date(createdAt) : null;
    return parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate
      : new Date();
  });
  const [tags, setTags] = useState<authApi.Tag[]>([]);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groupTheme, setGroupTheme] = useState(initialTheme ?? 'mintyMemories');
  const Colors = getGroupThemeColors(groupTheme);
  const post = loadedPost?.id === Number(postId) ? loadedPost : null;

  useEffect(() => {
    let isActive = true;
    if (!token) return;

    authApi
      .getPost(token, Number(postId))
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
          setContent(currentPost.content);
          setLink(currentPost.link);
          setWeather(currentPost.weather ?? "");
          setLocation(getPostLocation(currentPost));
          setTagIds(currentPost.tags.map((tag) => tag.id));
          if (currentPost.group) {
            authApi
              .getGroupTags(token, currentPost.group)
              .then((groupTags) => {
                if (isActive) setTags(groupTags);
              })
              .catch(() => {});
          }
          setPostDate(new Date(currentPost.createdAt));
          setMedia([]);
          setRemovedMedia([]);
          setError(null);
        }
      })
      .catch((caughtError: unknown) => {
        if (isActive) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Could not load the post.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [postId, token, setMedia, setLocation, initialTheme]);

  const attachments = [
    ...(post?.media ?? []).filter((item) => !removedMedia.includes(item.id)),
    ...media.map((asset) => ({
      id: asset.uri,
      type: asset.type === "video" ? ("video" as const) : ("image" as const),
      url: asset.uri,
    })),
  ];

  async function handleSave() {
    const trimmedContent = content.trim();
    const trimmedLink = link.trim();
    if (!token || !post || isSaving || isPicking) {
      setError("This post could not be found.");
      return;
    }
    if (!trimmedContent && !trimmedLink && attachments.length === 0) {
      setError("Write a moment or add media or a link.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const postLink = parsePostLink(trimmedLink);
      await authApi.updatePost(
        token,
        post.id,
        trimmedContent,
        postDate.toISOString(),
        media,
        removedMedia,
        postLink,
        undefined,
        weather,
        post.group ? tagIds : undefined,
        postLocation.location,
      );
      if (router.canGoBack()) {
        router.back();
      } else if (post.group) {
        router.replace({
          pathname: "/group",
          params: { groupId: String(post.group), theme: groupTheme },
        });
      } else {
        router.replace("/profile");
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not update the post.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <GroupThemeProvider theme={groupTheme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <BackButtonView />
        <View style={styles.heading}>
          <Text style={[styles.eyebrow, { color: Colors.heading }]}>YOUR MOMENT</Text>
          <Text style={[styles.title, { color: Colors.heading }]}>Edit post</Text>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.formArea}
        >
          <ScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
          >
            <LoginButton
              text="Upload images / video"
              type="secondary"
              disabled={!post || isSaving || isPicking}
              onPress={handlePickMedia}
              style={styles.uploadButton}
              labelStyle={styles.uploadLabel}
            />
            {!post && !error && <ActivityIndicator color={Colors.heading} />}
            {mediaError && (
              <Text accessibilityRole="alert" style={[styles.error, {color: Colors.error.urgent}]}>
                {mediaError}
              </Text>
            )}
            {attachments.length > 0 && (
              <PostMedia
                compact
                media={attachments}
                onRemove={
                  isSaving || isPicking
                    ? undefined
                    : (id) => {
                        if (typeof id === "number") {
                          setRemovedMedia((current) => [...current, id]);
                        } else {
                          setMedia((current) =>
                            current.filter((asset) => asset.uri !== id),
                          );
                        }
                      }
                }
              />
            )}

            <Text style={[styles.label, { color: Colors.heading }]}>caption</Text>
            <TextInputThemed
              autoFocus
              editable={!!post && !isSaving}
              maxLength={100}
              multiline
              onChangeText={setContent}
              placeholder="Write a moment for this group"
              style={styles.contentInput}
              textAlignVertical="top"
              value={content}
            />
            <Text style={[styles.label, { color: Colors.heading }]}>link</Text>
            <TextInputThemed
              accessibilityLabel="External link"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!!post && !isSaving && !isPicking}
              keyboardType="url"
              maxLength={2048}
              onChangeText={setLink}
              placeholder="https://example.com"
              returnKeyType="done"
              value={link}
            />

            <PostLocationField
              value={postLocation.location}
              onChange={setLocation}
              onUseCurrent={postLocation.useCurrentLocation}
              isLocating={postLocation.isLocating}
              error={postLocation.locationError}
              disabled={!post || isSaving || isPicking}
            />
            <View style={styles.weatherSection}>
              <Text style={[styles.label, { color: Colors.heading }]}>Weather</Text>
              <WeatherMenu
                value={weather}
                onChange={setWeather}
                disabled={!post || isSaving || isPicking}
              />
            </View>

            {post?.group ? (
              <View style={styles.tagSection}>
                <Text style={[styles.label, { color: Colors.heading }]}>Tags</Text>
                <TagPicker
                  tags={tags}
                  selectedIds={tagIds}
                  onChange={setTagIds}
                  disabled={isSaving || isPicking}
                />
              </View>
            ) : null}

            <View style={styles.dateTimeSection}>
              <Text style={[styles.label, { color: Colors.heading }]}>Post time</Text>
              <DateTimeFields value={postDate} onChange={setPostDate} />
            </View>

            {error && (
              <Text accessibilityRole="alert" style={[styles.error, {color: Colors.error.urgent}]}>
                {error}
              </Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        <View style={styles.actions}>
          <LoginButton
            text={isSaving ? "Saving…" : "Save changes"}
            type="primary"
            disabled={!post || isSaving || isPicking}
            onPress={handleSave}
          />
        </View>
      </SafeAreaViewThemed>
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: "stretch",
    gap: 10,
  },
  heading: {
    gap: 2,
    paddingBottom: 8,
  },
  eyebrow: {fontSize: 12,
    fontWeight: "700",
  },
  title: {fontSize: 28,
    fontWeight: "700",
  },
  formArea: {
    flex: 1,
  },
  form: {
    gap: 12,
    paddingBottom: 20,
  },
  label: {fontSize: 16,
    fontWeight: "600",
  },
  contentInput: {
    height: 60,
  },
  uploadButton: {
    alignSelf: "flex-start",
    width: "auto",
    height: 44,
    paddingHorizontal: 12,
  },
  uploadLabel: {
    fontSize: 16,
  },
  dateTimeSection: {
    gap: 10,
    marginTop: 6,
  },
  weatherSection: {
    gap: 8,
    zIndex: 10,
  },
  tagSection: {
    gap: 8,
  },
  error: {
    fontSize: 14,
  },
  actions: {
    alignItems: "center",
    paddingTop: 8,
  },
});
