import { PostMedia } from "@/components/post-media";
import { ReactionMenu } from "@/components/reaction-menu";
import { WhiteBox } from "@/components/white-box";
import { useTheme } from '@/hooks/use-theme';
import type { Media, Tag } from "@/lib/auth-api";
import type { Holiday } from "@/lib/holidays";
import { getWeatherOption } from "@/lib/weather";
import { useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type ViewProps,
} from "react-native";
import { EmojiCount } from "./emoji";
import { ReactButton } from "./react-button";

export type TimelinePostProps = ViewProps & {
  date: Date;
  startOfDate?: boolean;
  userIcon: ImageSourcePropType;
  excerpt: string;
  tags: Tag[];
  emojiReacts: Array<EmojiCount>;
  commentNum: number;
  isOwnPost?: boolean;
  onDelete?: () => Promise<void>;
  onEditPress?: () => void;
  onOpenPress?: () => void;
  media?: Media[];
  link?: string;
  weather?: string;
  location?: string;
  reactionEmojis?: string[];
  reactionCounts?: Record<string, number>;
  myReactions?: string[];
  onReact?: (emoji: string) => Promise<void>;
  holidays?: Holiday[];
};

export function TimelinePost({
  date,
  startOfDate,
  userIcon,
  excerpt,
  tags,
  emojiReacts,
  commentNum,
  isOwnPost = false,
  onDelete,
  onEditPress,
  onOpenPress,
  media = [],
  link = "",
  weather = "",
  location = "",
  reactionEmojis = [],
  reactionCounts = {},
  myReactions = [],
  onReact,
  holidays = [],
}: TimelinePostProps) {
  const Colors = useTheme();
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reactionError, setReactionError] = useState<string | null>(null);
  const dateLabel = date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
  });
  const timeLabel = date.toLocaleString("en-US", {
    hour12: true,
    hour: "numeric",
    minute: "2-digit",
  });
  const [posterName, ...excerptLines] = excerpt.split("\n");
  const postContent = excerptLines.join("\n");
  const postColor = tags[0]?.color || undefined;
  const holiday = holidays[0];

  async function handleReactionSelect(emoji: string) {
    if (!onReact) return;
    setReactionError(null);
    try {
      await onReact(emoji);
    } catch (error) {
      setReactionError(
        error instanceof Error
          ? error.message
          : "Could not save your reaction.",
      );
    }
  }

  return (
    <View style={styles.postContain}>
      <View style={styles.timeLabelContain}>
        {startOfDate && (
          <View style={styles.dateAndTimeLabel}>
            <Text style={[styles.dateLabel, { color: Colors.label }]} numberOfLines={1}>
              {dateLabel}
            </Text>
            <Text style={[styles.timeLabel, { color: Colors.label }]}>{timeLabel}</Text>
            {holiday && (
              <Text style={[styles.holidayLabel, { color: Colors.heading }]} numberOfLines={1}>
                {holiday.name}
              </Text>
            )}
          </View>
        )}

        {!startOfDate && <Text style={[styles.timeLabel, { color: Colors.label }]}>{timeLabel}</Text>}

        <View style={styles.timeCircleContain}>
          {holiday ? (
            <View
              accessibilityLabel={holiday.name}
              style={[styles.holidayMarker, { borderColor: Colors.button.primary.border, backgroundColor: Colors.box.background }]}
            >
              <Text style={styles.holidayEmoji}>{holiday.emoji}</Text>
            </View>
          ) : (
            <View style={[styles.timeCircle, { backgroundColor: Colors.timeCircle }]} />
          )}
        </View>
      </View>
      <WhiteBox
        style={[styles.post, postColor ? { backgroundColor: postColor } : null]}
      >
        <View style={styles.postRow1}>
          <Pressable
            accessibilityRole={onOpenPress ? "button" : undefined}
            accessibilityLabel={onOpenPress ? "Open post details" : undefined}
            disabled={!onOpenPress}
            onPress={onOpenPress}
            style={styles.postIdentity}
          >
            <Image source={userIcon} style={[styles.postUserIcon, { borderColor: Colors.box.border }]} />
            <Text style={styles.postText}>
              <Text style={[styles.posterName, { color: Colors.heading }]}>{posterName}</Text>
              {postContent ? `\n${postContent}` : ""}
            </Text>
          </Pressable>
          {isOwnPost && (onDelete || onEditPress) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showMoreActions ? "Less post actions" : "More post actions"
              }
              onPress={() => setShowMoreActions((visible) => !visible)}
              style={styles.moreButton}
            >
              <Text style={[styles.moreButtonText, { color: Colors.textLink }]}>
                {showMoreActions ? "Less" : "More"}
              </Text>
            </Pressable>
          )}
        </View>
        {isOwnPost && showMoreActions && (onDelete || onEditPress) && (
          <View style={styles.moreActions}>
            {onEditPress && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setShowMoreActions(false);
                  onEditPress();
                }}
                style={styles.moreButton}
              >
                <Text style={[styles.moreButtonText, { color: Colors.textLink }]}>Edit</Text>
              </Pressable>
            )}
            {onDelete && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setShowMoreActions(false);
                  setDeleteError(null);
                  setShowDeleteConfirmation(true);
                }}
                style={styles.deleteButton}
              >
                <Text style={[styles.deleteButtonText, {color: Colors.error.urgent}]}>Delete</Text>
              </Pressable>
            )}
          </View>
        )}
        {tags.length > 0 && (
          <View style={styles.postRowTags}>
            {tags.map((tag) => (
              <Text key={tag.id} style={[styles.postTag, { color: Colors.interface.text }]}>
                #{tag.name}
              </Text>
            ))}
          </View>
        )}
        {!!link && (
          <Pressable
            accessibilityRole="link"
            onPress={async () => {
              try {
                await Linking.openURL(link);
              } catch {
                Alert.alert("Could not open link", "Please try again.");
              }
            }}
          >
            <Text numberOfLines={2} style={[styles.postLink, { color: Colors.textLink }]}>
              {link}
            </Text>
          </Pressable>
        )}
        {!!location && <Text style={[styles.postLocation, { color: Colors.heading }]}>📍 {location}</Text>}
        {media.length > 0 && <PostMedia compact media={media} />}
        {!!weather && (
          <Text accessibilityLabel="Post weather" style={styles.weather}>
            {getWeatherOption(weather).emoji}
          </Text>
        )}
        <View style={styles.postRowReact}>
          {emojiReacts.map((emojiReact) => (
            <ReactButton
              key={emojiReact.emoji.name}
              type="emoji"
              count={emojiReact.count}
              emoji={emojiReact.emoji}
            />
          ))}
          {commentNum > 0 && <ReactButton type="comment" count={commentNum} />}
          {Object.entries(reactionCounts)
            .filter(([, count]) => count > 0)
            .map(([emoji, count]) => (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={`${emoji}, ${count} reactions`}
                onPress={() => handleReactionSelect(emoji)}
                style={[
                  styles.reactionCount,
                  { backgroundColor: Colors.interface.box },
                  myReactions.includes(emoji) && [styles.selectedReaction, { borderColor: Colors.button.primary.border }],
                ]}
              >
                <Text style={styles.reactionCountText}>
                  {emoji} {count}
                </Text>
              </Pressable>
            ))}
          <ReactionMenu
            emojis={reactionEmojis}
            counts={reactionCounts}
            selectedEmojis={myReactions}
            onSelect={handleReactionSelect}
          />
        </View>
        {reactionError && (
          <Text accessibilityRole="alert" style={[styles.deleteError, {color: Colors.error.urgent}]}>
            {reactionError}
          </Text>
        )}
      </WhiteBox>
      <Modal
        animationType="fade"
        transparent
        visible={showDeleteConfirmation}
        onRequestClose={() => {
          if (!isDeleting) setShowDeleteConfirmation(false);
        }}
      >
        <View style={[styles.confirmationOverlay, { backgroundColor: Colors.modalBG }]}>
          <View accessibilityRole="alert" style={[styles.confirmationDialog, { backgroundColor: Colors.box.background }]}>
            <Text style={[styles.confirmationTitle, { color: Colors.heading }]}>Delete this post?</Text>
            <Text style={[styles.confirmationMessage, { color: Colors.interface.text }]}>
              This post will be permanently deleted.
            </Text>
            {deleteError && (
              <Text accessibilityRole="alert" style={[styles.deleteError, {color: Colors.error.urgent}]}>
                {deleteError}
              </Text>
            )}
            <View style={styles.confirmationActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={() => setShowDeleteConfirmation(false)}
                style={styles.cancelButton}
              >
                <Text style={[styles.cancelButtonText, { color: Colors.interface.text }]}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={async () => {
                  if (!onDelete) return;
                  setIsDeleting(true);
                  setDeleteError(null);
                  try {
                    await onDelete();
                    setShowDeleteConfirmation(false);
                  } catch (error) {
                    setDeleteError(
                      error instanceof Error
                        ? error.message
                        : "Could not delete this post.",
                    );
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                style={[styles.confirmDeleteButton, {backgroundColor: Colors.button.danger.color}]}
              >
                <Text style={[styles.confirmDeleteButtonText, {color: Colors.button.danger.color}]}>
                  {isDeleting ? "Deleting…" : "Delete"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  timeLabelContain: {
    position: "relative",
    right: 90,
    top: 55,
    width: 80,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 5,
  },
  dateAndTimeLabel: {
    position: "relative",
    bottom: 7,
    alignItems: "center",
  },
  dateLabel: {fontSize: 16,
  },
  timeLabel: {fontSize: 10,
  },
  timeCircleContain: {
    width: 30,
    height: 25,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  timeCircle: {width: 8,
    height: 8,
    borderRadius: 100,
  },
  postsContain: {
    flexShrink: 1,
  },
  postContain: {
    width: "100%",
  },
  post: {
    padding: 12,
    gap: 7,
  },
  postRow1: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  postIdentity: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  moreActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 8,
  },
  moreButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  moreButtonText: {fontSize: 13,
    fontWeight: "600",
  },
  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  deleteButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  confirmationOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  confirmationDialog: {
    width: "100%",
    maxWidth: 400,
    gap: 12,
    padding: 22,
    borderRadius: 12,
  },
  confirmationTitle: {fontSize: 20,
    fontWeight: "700",
  },
  confirmationMessage: {fontSize: 15,
  },
  deleteError: {
    fontSize: 14,
  },
  confirmationActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 6,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelButtonText: {fontWeight: "600",
  },
  confirmDeleteButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6
  },
  confirmDeleteButtonText: {
    fontWeight: "700",
  },
  postText: {
    fontSize: 14,
    flex: 1,
  },
  posterName: {fontWeight: "700",
  },
  postUserIcon: {
    width: 32,
    height: 32,
    borderWidth: 2,
  },
  postRowTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  postTag: {},
  postLink: {fontSize: 14,
    textDecorationLine: "underline",
  },
  postLocation: {
    fontSize: 13,
  },
  weather: {
    alignSelf: "flex-start",
    fontSize: 20,
  },
  postRowReact: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 8,
  },
  reactionCount: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 16,
  },
  selectedReaction: {
    borderWidth: 1,
  },
  reactionCountText: {
    fontSize: 14,
  },
  holidayMarker: {
    width: 26,
    height: 26,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 13,
    borderWidth: 2,
  },
  holidayEmoji: {
    fontSize: 14,
  },
  holidayLabel: {
    fontSize: 10,
    fontWeight: "700",
    maxWidth: 70,
  },
});
