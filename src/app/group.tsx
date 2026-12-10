import { SafeAreaViewThemed } from "@/components/safe-area-themed";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { GroupThemeProvider } from '@/context/group-theme';
import { getGroupThemeColors } from '@/constants/theme';
import { useSavedGroupTheme } from '@/hooks/use-saved-group-theme';
import { faCalendar } from "@fortawesome/free-solid-svg-icons/faCalendar";
import { faFilter } from "@fortawesome/free-solid-svg-icons/faFilter";
import { faUserGroup } from "@fortawesome/free-solid-svg-icons/faUserGroup";
import { FontAwesomeIcon } from "@fortawesome/react-native-fontawesome";

import { AddButton } from "@/components/add-button";
import { BackButtonView } from "@/components/back-button-view";
import { CreatePostModal } from "@/components/create-post-modal";
import { HomeEntry } from "@/components/home-entry";
import { GroupCalendar } from "@/components/group-calendar";
import { PostsMap } from "@/components/posts-map";
import { Timeline } from "@/components/timeline";
import { TimelinePost } from "@/components/timeline-post";
import { useAuth } from "@/context/auth";
import * as authApi from "@/lib/auth-api";
import {
  getStoredGroupView,
  setStoredGroupView,
  type GroupView,
} from "@/lib/group-view-storage";

import { PostFilterMenu } from "@/components/post-filter-menu";
import {
  emptyFilters,
  filterPosts,
  hasActiveFilters,
  type PostFilters,
} from "@/lib/post-filters";

import { NewTagMenu } from "@/components/new-tag-menu";
import { TagColorMenu } from "@/components/tag-color-menu";
import { faPalette } from "@fortawesome/free-solid-svg-icons/faPalette";
import { faTag } from "@fortawesome/free-solid-svg-icons/faTag";
import { faMapLocationDot } from "@fortawesome/free-solid-svg-icons/faMapLocationDot";

import { HolidayMenu } from "@/components/holiday-menu";
import { getHolidaysOn } from "@/lib/holidays";
import { faGift } from "@fortawesome/free-solid-svg-icons/faGift";

function getLocalDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function Group() {
  const router = useRouter();
  const { groupId, theme: initialTheme } = useLocalSearchParams<{ groupId?: string; theme?: string }>();
  const { token, user } = useAuth();
  const [group, setGroup] = useState<authApi.UserGroup | null>(null);
  const [posts, setPosts] = useState<authApi.UserPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<PostFilters>(emptyFilters);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [creatingPost, setCreatingPost] = useState(false);
  const [tags, setTags] = useState<authApi.Tag[]>([]);
  const [isNewTagOpen, setIsNewTagOpen] = useState(false);
  const [isTagColorsOpen, setIsTagColorsOpen] = useState(false);
  const [view, setView] = useState<GroupView>("timeline");
  const isCalendarView = view === "calendar";
  const [isSavingView, setIsSavingView] = useState(false);
  const [isHolidaysOpen, setIsHolidaysOpen] = useState(false);
  const timelineScrollRef = useRef<ScrollView | null>(null);
  const pendingTimelineDate = useRef<string | null>(null);
  const groupTheme = useSavedGroupTheme(groupId, group?.id === Number(groupId) ? group.theme : initialTheme);
  const Colors = getGroupThemeColors(groupTheme);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const id = Number(groupId);
      const userId = user?.id;
      if (!token || !userId || !Number.isInteger(id) || id <= 0) {
        setError("This group could not be found.");
        setIsLoading(false);
        return () => {
          isActive = false;
        };
      }

      setIsLoading(true);
      setError(null);
      Promise.all([
        authApi.getGroup(token, id),
        authApi.getGroupPosts(token, id),
        authApi.getGroupTags(token, id),
        getStoredGroupView(userId, id).catch((): GroupView => "timeline"),
      ])
        .then(([currentGroup, currentPosts, currentTags, storedView]) => {
          if (isActive) {
            setGroup(currentGroup);
            setPosts(currentPosts);
            setTags(currentTags);
            setView(storedView);
          }
        })
        .catch((caughtError: unknown) => {
          if (isActive) {
            setError(
              caughtError instanceof Error
                ? caughtError.message
                : "Could not load this group.",
            );
          }
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, [groupId, token, user?.id]),
  );

  const visiblePosts = filterPosts(posts, filters);

  async function changeView(nextView: GroupView) {
    if (!user || !group || isSavingView) return;
    setIsSavingView(true);
    try {
      await setStoredGroupView(user.id, group.id, nextView);
      setView(nextView);
    } catch {
      pendingTimelineDate.current = null;
      Alert.alert("Could not save view", "Please try again.");
    } finally {
      setIsSavingView(false);
    }
  }

  function openTimelineDate(dateKey: string) {
    pendingTimelineDate.current = dateKey;
    void changeView("timeline");
  }

  function recordTimelineDateLayout(dateKey: string, y: number) {
    if (pendingTimelineDate.current !== dateKey) return;

    pendingTimelineDate.current = null;
    requestAnimationFrame(() => {
      timelineScrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    });
  }

  return (
    <GroupThemeProvider theme={groupTheme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.container}>
        <View style={styles.buttonHeader}>
          <BackButtonView />

          <View style={styles.groupControls}>
            <Pressable
              accessibilityLabel="Create a tag"
              hitSlop={8}
              onPress={() => setIsNewTagOpen(true)}
            >
              <FontAwesomeIcon
                icon={faTag}
                size={32}
                color={Colors.icon.darkLime}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Tag colors"
              hitSlop={8}
              onPress={() => setIsTagColorsOpen(true)}
            >
              <FontAwesomeIcon
                icon={faPalette}
                size={32}
                color={Colors.icon.darkLime}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Holidays"
              hitSlop={8}
              onPress={() => setIsHolidaysOpen(true)}
            >
              <FontAwesomeIcon
                icon={faGift}
                size={32}
                color={Colors.icon.darkLime}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isCalendarView ? "Show timeline" : "Show calendar"
              }
              accessibilityState={{ selected: isCalendarView }}
              disabled={isLoading || isSavingView || !group || !user}
              hitSlop={8}
              onPress={() => changeView(isCalendarView ? "timeline" : "calendar")}
            >
              <FontAwesomeIcon
                icon={faCalendar}
                size={32}
                color={
                  isCalendarView
                    ? Colors.button.primary.color
                    : Colors.icon.darkLime
                }
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={view === "map" ? "Show timeline" : "Show map"}
              accessibilityState={{ selected: view === "map" }}
              disabled={isLoading || isSavingView || !group || !user}
              hitSlop={8}
              onPress={() => changeView(view === "map" ? "timeline" : "map")}
            >
              <FontAwesomeIcon icon={faMapLocationDot} size={32} color={view === "map" ? Colors.button.primary.color : Colors.icon.darkLime} />
            </Pressable>

            <Pressable
              accessibilityLabel="Filter Posts"
              hitSlop={8}
              onPress={() => setIsFilterMenuOpen(true)}
            >
              <FontAwesomeIcon
                icon={faFilter}
                size={32}
                color={
                  hasActiveFilters(filters)
                    ? Colors.button.primary.color
                    : Colors.icon.darkLime
                }
              />
            </Pressable>

            <Pressable
              accessibilityLabel="View group members"
              hitSlop={8}
              onPress={() =>
                group &&
                router.push({
                  pathname: "/group-members",
                  params: { groupId: String(group.id), theme: groupTheme },
                })
              }
            >
              <FontAwesomeIcon
                icon={faUserGroup}
                size={32}
                color={Colors.icon.darkLime}
              />
            </Pressable>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.groupStatus}>
            <ActivityIndicator color={Colors.heading} />
          </View>
        ) : error ? (
          <Text style={[styles.groupError, { color: Colors.interface.text }]}>{error}</Text>
        ) : group ? (
          <HomeEntry
            imageSrc={require("@/assets/images/placeholder/chao-tales.jpg")}
            label={group.name}
            description={group.description}
            settingButton
            onSettingPress={() =>
              router.push({
                pathname: "/group-settings",
                params: { groupId: String(group.id), theme: groupTheme },
              })
            }
          />
        ) : null}

        {view === "map" && group && !isLoading && !error ? (
          <PostsMap
            posts={visiblePosts}
            onPostPress={(postId) => router.push({ pathname: "/post/[postId]", params: { postId: String(postId), groupId: String(group.id), theme: groupTheme } })}
          />
        ) : (
          <ScrollView
            key={isCalendarView ? "calendar" : "timeline"}
            ref={timelineScrollRef}
            contentContainerStyle={[
              styles.mainContainer,
              isCalendarView && styles.calendarContainer,
            ]}
            style={styles.mainContainerSelf}
          >
            {!isCalendarView && <Timeline />}

            <View style={styles.postsContain}>
              {isLoading ? (
                <View style={styles.postsState}>
                  <ActivityIndicator color={Colors.heading} />
                </View>
              ) : error ? (
                <Text style={styles.postsEmpty}>{error}</Text>
              ) : isCalendarView ? (
                <GroupCalendar
                  posts={visiblePosts}
                  members={group?.members ?? []}
                  disabled={isSavingView}
                  onSelectDate={openTimelineDate}
                />
              ) : posts.length === 0 ? (
                <Text style={styles.postsEmpty}>No posts in this group yet.</Text>
              ) : visiblePosts.length === 0 ? (
                <Text style={styles.postsEmpty}>
                  No posts match these filters.
                </Text>
              ) : (
                visiblePosts.map((post, index) => {
                  const postDate = new Date(post.createdAt);
                  const previousDate =
                    index > 0
                      ? new Date(visiblePosts[index - 1].createdAt)
                      : null;
                  const startsNewDate =
                    !previousDate ||
                    postDate.toDateString() !== previousDate.toDateString();
                  const postDateKey = getLocalDateKey(postDate);

                  return (
                    <View
                      key={post.id}
                      onLayout={startsNewDate
                        ? (event) => recordTimelineDateLayout(postDateKey, event.nativeEvent.layout.y)
                        : undefined}
                      style={styles.timelinePostEntry}
                    >
                      <TimelinePost
                        date={postDate}
                        startOfDate={startsNewDate}
                        userIcon={
                          post.author.profilePicUrl
                            ? { uri: post.author.profilePicUrl }
                            : require("@/assets/images/placeholder/jet-the-hmmmawk.png")
                        }
                        excerpt={`${post.author.displayName || post.author.username}\n${post.content}`}
                        media={post.media}
                        link={post.link}
                        weather={post.weather}
                        location={post.location}
                        holidays={group ? getHolidaysOn(postDate, group.members) : []}
                        tags={post.tags ?? []}
                        emojiReacts={[]}
                        reactionEmojis={group?.reactionEmojis ?? []}
                        reactionCounts={post.reactionCounts ?? {}}
                        myReactions={post.myReactions ?? []}
                        commentNum={0}
                        onOpenPress={() =>
                          router.push({
                            pathname: "/post/[postId]",
                            params: { postId: String(post.id), groupId: String(post.group), theme: groupTheme },
                          })
                        }
                        isOwnPost={post.author.id === user?.id}
                        onReact={async (emoji) => {
                          if (!token)
                            throw new Error("Please sign in again to react.");
                          const updatedPost = await authApi.setPostReaction(
                            token,
                            post.id,
                            emoji,
                            !post.myReactions.includes(emoji),
                          );
                          setPosts((currentPosts) =>
                            currentPosts.map((item) =>
                              item.id === updatedPost.id ? updatedPost : item,
                            ),
                          );
                        }}
                        onDelete={async () => {
                          if (!token)
                            throw new Error(
                              "Please sign in again to delete this post.",
                            );
                          await authApi.deletePost(token, post.id);
                          setPosts((currentPosts) =>
                            currentPosts.filter(({ id }) => id !== post.id),
                          );
                        }}
                        onEditPress={() => {
                          router.push({
                            pathname: "/edit-post",
                            params: {
                              postId: String(post.id),
                              groupId: String(post.group),
                              theme: groupTheme,
                              content: post.content,
                              createdAt: post.createdAt,
                            },
                          });
                        }}
                      />
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        )}
        {group && (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/group-drafts",
                  params: { groupId: String(group.id), theme: groupTheme },
                })
              }
              style={[styles.draftsButton, { borderColor: Colors.box.border, backgroundColor: Colors.box.background }]}
            >
              <Text style={[styles.draftsButtonText, { color: Colors.interface.text }]}>Drafts</Text>
            </Pressable>
            <AddButton
              accessibilityLabel="Create post"
              onPress={() => setCreatingPost(true)}
              style={styles.addPostButton}
            />
          </>
        )}
        <PostFilterMenu
          visible={isFilterMenuOpen}
          filters={filters}
          members={group ? group.members : []}
          onChange={setFilters}
          onClose={() => setIsFilterMenuOpen(false)}
        />
        <HolidayMenu
          visible={isHolidaysOpen}
          members={group?.members ?? []}
          onClose={() => setIsHolidaysOpen(false)}
        />
        <NewTagMenu
          visible={isNewTagOpen}
          onClose={() => setIsNewTagOpen(false)}
          onCreate={async (name) => {
            if (!token || !group)
              throw new Error("This group could not be found.");
            const tag = await authApi.createTag(token, group.id, name);
            setTags((current) => [...current, tag]);
          }}
        />
        <TagColorMenu
          visible={isTagColorsOpen}
          tags={tags}
          onClose={() => setIsTagColorsOpen(false)}
          onColorChange={async (tag, color) => {
            if (!token) throw new Error("Please sign in again.");
            const updated = await authApi.updateTag(token, tag.id, { color });
            setTags((current) =>
              current.map((t) => (t.id === updated.id ? updated : t)),
            );
            setPosts((current) =>
              current.map((post) => ({
                ...post,
                tags: (post.tags ?? []).map((t) =>
                  t.id === updated.id ? updated : t,
                ),
              })),
            );
          }}
        />
        {group && (
          <CreatePostModal
            visibleBoolean={creatingPost}
            closeFunction={() => setCreatingPost(false)}
            groupId={group.id}
            tags={tags}
            onCreated={async (createdPost, isDraft) => {
              if (isDraft || !token) return;
              try {
                const refreshedPosts = await authApi.getGroupPosts(
                  token,
                  group.id,
                );
                setPosts(refreshedPosts);
              } catch {
                setPosts((currentPosts) =>
                  [...currentPosts.filter(({ id }) => id !== createdPost.id), createdPost].sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime() ||
                      b.id - a.id,
                  ),
                );
                Alert.alert(
                  "Post published",
                  "The timeline could not refresh, so the new post was added in date order.",
                );
              }
            }}
          />
        )}
      </SafeAreaViewThemed>
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  buttonHeader: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-between",
  },
  groupControls: {
    flexDirection: "row",
    gap: 10,
  },
  addPostButton: {
    position: "absolute",
    right: 20,
    bottom: 20,
  },
  draftsButton: {
    position: "absolute",
    right: 20,
    bottom: 88,
    minWidth: 76,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderWidth: 2,
  },
  draftsButtonText: {fontSize: 14,
    fontWeight: "600",
  },
  mainContainer: {
    flexDirection: "row",
    gap: 10,
    paddingBottom: 80,
  },
  mainContainerSelf: {
    flex: 1,
    width: "100%",
  },
  calendarContainer: {
    flexDirection: "column",
    paddingBottom: 128,
  },
  postsContain: {
    flexGrow: 1,
    flexShrink: 1,
  },
  timelinePostEntry: {
    width: "100%",
  },
  postsState: {
    alignItems: "center",
    paddingVertical: 20,
  },
  postsEmpty: {padding: 16,
    textAlign: "center",
  },
  groupStatus: {
    alignItems: "center",
    paddingVertical: 18,
  },
  groupError: {
    alignSelf: "stretch", textAlign: "center",
  },
});
