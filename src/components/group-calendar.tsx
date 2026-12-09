import type { GroupMember, UserPost } from "@/lib/auth-api";
import { Colors } from "@/constants/theme";
import { getHolidaysOn } from "@/lib/holidays";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function firstVisibleMonth(posts: UserPost[]) {
  const latestTimestamp = posts.reduce(
    (latest, post) => Math.max(latest, new Date(post.createdAt).getTime()),
    0,
  );
  const reference = latestTimestamp ? new Date(latestTimestamp) : new Date();
  return new Date(reference.getFullYear(), reference.getMonth(), 1);
}

export function GroupCalendar({
  posts,
  members,
  disabled = false,
  onSelectDate,
}: {
  posts: UserPost[];
  members: GroupMember[];
  disabled?: boolean;
  onSelectDate: (dateKey: string) => void;
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => firstVisibleMonth(posts));
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const countsByDate = new Map<string, number>();

  for (const post of posts) {
    const date = new Date(post.createdAt);
    const key = dateKey(date.getFullYear(), date.getMonth(), date.getDate());
    countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
  }

  const offset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cellCount }, (_, index) => {
    const day = index - offset + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });

  function moveMonth(amount: number) {
    setVisibleMonth(new Date(year, month + amount, 1));
  }

  return (
    <View style={styles.calendar}>
      <View style={styles.monthHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={disabled}
          onPress={() => moveMonth(-1)}
          style={styles.monthButton}
        >
          <Text style={styles.monthButtonText}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.monthTitle}>
          {visibleMonth.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          disabled={disabled}
          onPress={() => moveMonth(1)}
          style={styles.monthButton}
        >
          <Text style={styles.monthButtonText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {weekdays.map((weekday, index) => (
          <View key={`${weekday}-${index}`} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{weekday}</Text>
          </View>
        ))}
        {days.map((day, index) => {
          if (day === null) {
            return <View key={`blank-${index}`} style={styles.dayCell} />;
          }

          const key = dateKey(year, month, day);
          const postCount = countsByDate.get(key) ?? 0;
          const date = new Date(year, month, day);
          const holidays = getHolidaysOn(date, members);
          const formattedDate = date.toLocaleDateString(undefined, {
            month: "long",
            day: "numeric",
            year: "numeric",
          });

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${formattedDate}, ${postCount} ${postCount === 1 ? "post" : "posts"}${holidays.length ? `, ${holidays.map((holiday) => holiday.name).join(", ")}` : ""}`}
              accessibilityState={{ disabled: disabled || postCount === 0 }}
              disabled={disabled || postCount === 0}
              onPress={() => onSelectDate(key)}
              style={[
                styles.dayCell,
                styles.dateCell,
                postCount > 0 && styles.dateWithPosts,
              ]}
            >
              <Text
                style={[
                  styles.dayNumber,
                  postCount > 0 && styles.dayNumberWithPosts,
                ]}
              >
                {day}
              </Text>
              {holidays.length > 0 && (
                <Text numberOfLines={1} style={styles.holidayEmojis}>
                  {holidays.map((holiday) => holiday.emoji).join("")}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.hint}>
        Dates with posts are marked. Tap one to open its posts in the timeline.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: {
    alignSelf: "stretch",
    gap: 14,
    padding: 12,
    borderWidth: 2,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  monthButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  monthButtonText: {
    color: Colors.heading,
    fontSize: 30,
    lineHeight: 34,
  },
  monthTitle: {
    color: Colors.heading,
    fontSize: 19,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 5,
  },
  weekdayCell: {
    width: "13.5%",
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: {
    color: Colors.interface.text,
    fontSize: 12,
    fontWeight: "700",
  },
  dayCell: {
    width: "13.5%",
    height: 44,
    position: "relative",
  },
  dateCell: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  dateWithPosts: {
    borderColor: Colors.heading,
    backgroundColor: Colors.background,
  },
  dayNumber: {
    color: Colors.interface.text,
    fontSize: 14,
    textAlign: "center",
  },
  dayNumberWithPosts: {
    color: Colors.heading,
    fontWeight: "700",
  },
  holidayEmojis: {
    position: "absolute",
    right: 1,
    bottom: 2,
    left: 1,
    maxWidth: "100%",
    color: Colors.heading,
    fontSize: 10,
    lineHeight: 12,
    textAlign: "center",
  },
  hint: {
    color: Colors.interface.text,
    fontSize: 13,
    textAlign: "center",
  },
});
