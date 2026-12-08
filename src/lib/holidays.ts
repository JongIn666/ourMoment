import type { GroupMember } from "@/lib/auth-api";

export type Holiday = {
  id: string;
  name: string;
  emoji: string;
  type: "default" | "birthday" | "custom";
  month: number; // 1–12
  day: number;
};

export type UpcomingHoliday = Holiday & { date: Date };

// Thanksgiving (US) is the 4th Thursday of November.
function thanksgivingDay(year: number) {
  const weekdayOfNov1 = new Date(year, 10, 1).getDay(); // 0 = Sunday … 4 = Thursday
  const firstThursday = 1 + ((4 - weekdayOfNov1 + 7) % 7);
  return firstThursday + 21;
}

export function getDefaultHolidays(year: number): Holiday[] {
  return [
    {
      id: "new-years-day",
      name: "New Year's Day",
      emoji: "🎉",
      type: "default",
      month: 1,
      day: 1,
    },
    {
      id: "valentines-day",
      name: "Valentine's Day",
      emoji: "💝",
      type: "default",
      month: 2,
      day: 14,
    },
    {
      id: "halloween",
      name: "Halloween",
      emoji: "🎃",
      type: "default",
      month: 10,
      day: 31,
    },
    {
      id: "thanksgiving",
      name: "Thanksgiving",
      emoji: "🦃",
      type: "default",
      month: 11,
      day: thanksgivingDay(year),
    },
    {
      id: "christmas",
      name: "Christmas",
      emoji: "🎄",
      type: "default",
      month: 12,
      day: 25,
    },
  ];
}

export function getBirthdayHolidays(members: GroupMember[]): Holiday[] {
  return members.flatMap((member) => {
    const birthday = member.profile.birthday;
    if (!birthday || !member.profile.showBirthday) return [];
    // "YYYY-MM-DD": read the parts directly instead of new Date(birthday), which would
    // treat it as midnight UTC and land on the previous day in US time zones.
    const [, month, day] = birthday.split("-").map(Number);
    if (!month || !day) return [];
    const name = member.profile.displayName || member.username;
    return [
      {
        id: `birthday-${member.id}`,
        name: `${name}'s birthday`,
        emoji: "🎂",
        type: "birthday" as const,
        month,
        day,
      },
    ];
  });
}

export function getGroupHolidays(
  members: GroupMember[],
  year: number,
): Holiday[] {
  return [...getDefaultHolidays(year), ...getBirthdayHolidays(members)];
}

export function getHolidaysOn(date: Date, members: GroupMember[]): Holiday[] {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return getGroupHolidays(members, date.getFullYear()).filter(
    (holiday) => holiday.month === month && holiday.day === day,
  );
}

export function getUpcomingHolidays(
  members: GroupMember[],
  today = new Date(),
): UpcomingHoliday[] {
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const year = start.getFullYear();
  const nextYear = new Map(
    getGroupHolidays(members, year + 1).map((holiday) => [holiday.id, holiday]),
  );

  return getGroupHolidays(members, year)
    .map((holiday) => {
      const thisYearDate = new Date(year, holiday.month - 1, holiday.day);
      if (thisYearDate >= start) return { ...holiday, date: thisYearDate };
      const next = nextYear.get(holiday.id) ?? holiday;
      return { ...next, date: new Date(year + 1, next.month - 1, next.day) };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}
