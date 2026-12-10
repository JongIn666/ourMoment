import { API_URL } from "@/constants/api";
import type { GroupThemeName } from "@/constants/theme";
import { File } from "expo-file-system";
import type { ImagePickerAsset } from "expo-image-picker";
import { emptyLocation, type PostLocation } from "@/lib/post-location";
import { ApiError, invalidateSession, isSessionInvalidated } from "@/lib/auth-session";
import { getGroupThemeRevision, rememberGroupTheme } from "@/lib/group-theme-store";

export type Profile = {
  username: string;
  email: string;
  displayName: string;
  birthday: string | null;
  showAge: boolean;
  showBirthday: boolean;
  profilePicUrl: string;
  bio: string;
};

export type AuthUser = {
  id: number;
  username: string;
  email: string;
  profile: Profile;
};

export type UserGroup = {
  id: number;
  name: string;
  description: string;
  theme: GroupThemeName;
  owner: number | null;
  reactionEmojis: string[];
  inviteCode: string;
  members: GroupMember[];
  createdAt: string;
  myPermissions: string[];
};

export type UserPost = PostLocation & {
  id: number;
  author: {
    id: number;
    username: string;
    displayName: string;
    profilePicUrl: string;
  };
  group: number;
  createdAt: string;
  content: string;
  link: string;
  weather: string;
  isDraft: boolean;
  editedAt: string | null;
  media: Media[];
  reactionCounts: Record<string, number>;
  myReactions: string[];
  tags: Tag[];
};

export type Media = {
  id: number;
  type: "image" | "video";
  url: string;
};

export type GroupMember = {
  id: number;
  username: string;
  profile: {
    displayName: string;
    profilePicUrl: string;
    bio: string;
    birthday: string | null;
    showAge: boolean;
    showBirthday: boolean;
  };
};

export type Tag = {
  id: number;
  name: string;
  color: string;
};

type AuthResponse = {
  token: string;
  user: AuthUser;
};

type ApiErrorBody = {
  detail?: string;
  non_field_errors?: string[];
  [key: string]: unknown;
};

function authHeaders(token?: string, isFormData = false) {
  return {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Token ${token}` } : {}),
  };
}

function readApiError(body: ApiErrorBody) {
  if (body.detail) return body.detail;
  if (body.non_field_errors?.length) return body.non_field_errors[0];

  const firstFieldError = Object.values(body).find(
    (value): value is string | string[] =>
      typeof value === "string" ||
      (Array.isArray(value) && typeof value[0] === "string"),
  );
  if (Array.isArray(firstFieldError)) return firstFieldError[0];
  return firstFieldError ?? "Something went wrong. Please try again.";
}

async function readApiBody(response: Response) {
  try {
    return (await response.json()) as ApiErrorBody;
  } catch {
    return null;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  if (token && isSessionInvalidated(token)) {
    throw new ApiError("Your session has expired. Please log in again.", 401);
  }
  const controller = new AbortController();
  const abort = () => controller.abort();
  const isFormData = options.body instanceof FormData;
  let timedOut = false;
  const timeout = setTimeout(
    () => {
      timedOut = true;
      controller.abort();
    },
    isFormData ? 120000 : 15000,
  );
  const timeoutMessage =
    "The server took too long to respond. Check your connection and try again.";
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener("abort", abort, { once: true });

  try {
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          ...authHeaders(token, isFormData),
          ...options.headers,
        },
      });
    } catch {
      throw new Error(
        timedOut
          ? timeoutMessage
          : "Unable to reach the server. Check your connection and try again.",
      );
    }

    if (response.status === 401 && token) {
      invalidateSession(token);
      throw new ApiError("Your session has expired. Please log in again.", 401);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const data = await readApiBody(response);
    if (timedOut) throw new Error(timeoutMessage);
    if (!data) {
      throw new Error("Something went wrong. Please try again.");
    }

    if (!response.ok) {
      throw new ApiError(readApiError(data), response.status);
    }

    return data as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}

export function login(identifier: string, password: string) {
  return apiFetch<AuthResponse>("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
}

export function register(
  username: string,
  email: string,
  password: string,
  confirmPassword: string,
  displayName: string,
) {
  return apiFetch<AuthResponse>("/api/auth/register/", {
    method: "POST",
    body: JSON.stringify({
      username,
      email,
      password,
      confirmPassword,
      displayName,
    }),
  });
}

export function resetPassword(
  identifier: string,
  password: string,
  confirmPassword: string,
) {
  return apiFetch<{ detail: string }>("/api/auth/reset-password/", {
    method: "POST",
    body: JSON.stringify({ identifier, password, confirmPassword }),
  });
}

export function checkResetIdentifier(identifier: string) {
  return apiFetch<{ detail: string }>("/api/auth/reset-password/check/", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });
}

export function googleLogin(idToken: string) {
  return apiFetch<AuthResponse>("/api/auth/google/", {
    method: "POST",
    body: JSON.stringify({ idToken }),
  });
}

export function googleLoginWithCode(
  code: string,
  codeVerifier: string,
  redirectUri: string,
  clientId: string,
) {
  return apiFetch<AuthResponse>("/api/auth/google/", {
    method: "POST",
    body: JSON.stringify({ code, codeVerifier, redirectUri, clientId }),
  });
}

export function getCurrentUser(token: string) {
  return apiFetch<AuthUser>("/api/auth/me/", {}, token);
}

export function getProfile(token: string) {
  return apiFetch<Profile>("/api/profile/", {}, token);
}

export function getGroups(token: string) {
  const revision = getGroupThemeRevision();
  return apiFetch<UserGroup[]>("/api/groups/", {}, token)
    .then((groups) => groups.map((group) => rememberGroupTheme(group, revision)));
}

export function createGroup(
  token: string,
  group: Pick<UserGroup, "name" | "description">,
) {
  return apiFetch<UserGroup>(
    "/api/groups/",
    {
      method: "POST",
      body: JSON.stringify(group),
    },
    token,
  ).then((group) => rememberGroupTheme(group));
}

export function getGroup(token: string, groupId: number) {
  const revision = getGroupThemeRevision();
  return apiFetch<UserGroup>(`/api/groups/${groupId}/`, {}, token)
    .then((group) => rememberGroupTheme(group, revision));
}

export function joinGroup(token: string, inviteCode: string) {
  const revision = getGroupThemeRevision();
  return apiFetch<UserGroup>(
    "/api/groups/join/",
    {
      method: "POST",
      body: JSON.stringify({ inviteCode }),
    },
    token,
  ).then((group) => rememberGroupTheme(group, revision));
}

export function getGroupPosts(token: string, groupId: number) {
  return apiFetch<UserPost[]>(`/api/groups/${groupId}/posts/`, {}, token);
}

export function getMyPosts(token: string) {
  return apiFetch<UserPost[]>("/api/posts/mine/", {}, token);
}

export async function getGroupDrafts(token: string, groupId: number) {
  const posts = await getMyPosts(token);
  return posts.filter((post) => post.group === groupId && post.isDraft);
}

export function getGroupTags(token: string, groupId: number) {
  return apiFetch<Tag[]>(`/api/groups/${groupId}/tags/`, {}, token);
}

export function createTag(token: string, groupId: number, name: string) {
  return apiFetch<Tag>(
    `/api/groups/${groupId}/tags/`,
    { method: "POST", body: JSON.stringify({ name }) },
    token,
  );
}

export function updateTag(
  token: string,
  tagId: number,
  updates: Partial<Pick<Tag, "name" | "color">>,
) {
  return apiFetch<Tag>(
    `/api/tags/${tagId}/`,
    { method: "PATCH", body: JSON.stringify(updates) },
    token,
  );
}

export function getPost(token: string, postId: number) {
  return apiFetch<UserPost>(`/api/posts/${postId}/`, {}, token);
}

export function createPost(
  token: string,
  groupId: number,
  post: Pick<UserPost, "content" | "createdAt">,
  media: ImagePickerAsset[] = [],
  link = "",
  isDraft = false,
  weather = "",
  tagIds: number[] = [],
  location: PostLocation = emptyLocation,
) {
  const body = new FormData();
  body.append("content", post.content);
  body.append("createdAt", post.createdAt);
  body.append("link", link);
  body.append("weather", weather);
  body.append("tagIds", JSON.stringify(tagIds));
  body.append("isDraft", String(isDraft));
  appendPostLocation(body, location);
  media.forEach((asset) => {
    body.append("uploads", asset.file ?? new File(asset.uri));
  });
  return apiFetch<UserPost>(
    `/api/groups/${groupId}/posts/`,
    {
      method: "POST",
      body,
    },
    token,
  );
}

export function deletePost(token: string, postId: number) {
  return apiFetch<void>(
    `/api/posts/${postId}/`,
    {
      method: "DELETE",
    },
    token,
  );
}

export function setPostReaction(
  token: string,
  postId: number,
  emoji: string,
  active: boolean,
) {
  return apiFetch<UserPost>(
    `/api/posts/${postId}/reactions/`,
    {
      method: active ? "POST" : "DELETE",
      body: JSON.stringify({ emoji }),
    },
    token,
  );
}

export function updatePost(
  token: string,
  postId: number,
  content: string,
  createdAt: string,
  media: ImagePickerAsset[] = [],
  removedMedia: number[] = [],
  link?: string,
  isDraft?: boolean,
  weather?: string,
  tagIds?: number[],
  location?: PostLocation,
) {
  const body = new FormData();
  body.append("content", content);
  body.append("createdAt", createdAt);
  if (link !== undefined) body.append("link", link);
  if (isDraft !== undefined) body.append("isDraft", String(isDraft));
  if (weather !== undefined) body.append("weather", weather);
  if (tagIds !== undefined) body.append("tagIds", JSON.stringify(tagIds));
  if (location !== undefined) appendPostLocation(body, location);
  media.forEach((asset) =>
    body.append("uploads", asset.file ?? new File(asset.uri)),
  );
  removedMedia.forEach((id) => body.append("removedMedia", String(id)));
  return apiFetch<UserPost>(
    `/api/posts/${postId}/`,
    {
      method: "PATCH",
      body,
    },
    token,
  );
}

function appendPostLocation(body: FormData, value: PostLocation) {
  body.append("location", value.location.trim());
  body.append("latitude", value.latitude === null ? "" : String(value.latitude));
  body.append("longitude", value.longitude === null ? "" : String(value.longitude));
}

export function updateGroup(
  token: string,
  groupId: number,
  updates: Partial<Pick<UserGroup, "name" | "description" | "theme">>,
) {
  const revision = getGroupThemeRevision();
  return apiFetch<UserGroup>(
    `/api/groups/${groupId}/`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    },
    token,
  ).then((group) => rememberGroupTheme(group, updates.theme ? undefined : revision));
}

export function updateGroupReactionEmojis(
  token: string,
  groupId: number,
  reactionEmojis: string[],
) {
  return apiFetch<{ reactionEmojis: string[] }>(
    `/api/groups/${groupId}/reaction-emojis/`,
    {
      method: "PATCH",
      body: JSON.stringify({ reactionEmojis }),
    },
    token,
  );
}

export function registerPushToken(token: string, pushToken: string) {
  return apiFetch<void>(
    "/api/notifications/push-token/",
    { method: "POST", body: JSON.stringify({ token: pushToken }) },
    token,
  );
}

export type JoinNotification = {
  id: number;
  message: string;
};

export function getJoinNotifications(
  token: string,
  after?: number,
  signal?: AbortSignal,
) {
  const query = after === undefined ? "" : `?after=${after}`;
  return apiFetch<{ notifications: JoinNotification[]; cursor: number }>(
    `/api/notifications/${query}`,
    { signal },
    token,
  );
}

export function getGroupNotifications(token: string, groupId: number) {
  return apiFetch<{ notificationsEnabled: boolean }>(
    `/api/groups/${groupId}/notifications/`,
    {},
    token,
  );
}

export function updateGroupNotifications(
  token: string,
  groupId: number,
  notificationsEnabled: boolean,
) {
  return apiFetch<{ notificationsEnabled: boolean }>(
    `/api/groups/${groupId}/notifications/`,
    { method: "PATCH", body: JSON.stringify({ notificationsEnabled }) },
    token,
  );
}

export function deleteGroup(token: string, groupId: number) {
  return apiFetch<void>(
    `/api/groups/${groupId}/`,
    {
      method: "DELETE",
    },
    token,
  );
}

export function leaveGroup(token: string, groupId: number) {
  return apiFetch<void>(
    `/api/groups/${groupId}/members/me/`,
    {
      method: "DELETE",
    },
    token,
  );
}

export function removeGroupMember(
  token: string,
  groupId: number,
  userId: number,
) {
  return apiFetch<void>(
    `/api/groups/${groupId}/members/${userId}/`,
    { method: "DELETE" },
    token,
  );
}

export function transferGroupOwnership(
  token: string,
  groupId: number,
  userId: number,
) {
  const revision = getGroupThemeRevision();
  return apiFetch<UserGroup>(
    `/api/groups/${groupId}/owner/`,
    { method: "POST", body: JSON.stringify({ userId }) },
    token,
  ).then((group) => rememberGroupTheme(group, revision));
}

export type GroupPermissions = {
  available: { key: string; label: string }[];
  members: { userId: number; permissions: string[] }[];
};

export function getGroupPermissions(token: string, groupId: number) {
  return apiFetch<GroupPermissions>(
    `/api/groups/${groupId}/permissions/`,
    {},
    token,
  );
}

export function setMemberPermissions(
  token: string,
  groupId: number,
  userId: number,
  permissions: string[],
) {
  return apiFetch<{ userId: number; permissions: string[] }>(
    `/api/groups/${groupId}/members/${userId}/permissions/`,
    { method: "PUT", body: JSON.stringify({ permissions }) },
    token,
  );
}

export function updateProfile(
  token: string,
  profile: Pick<
    Profile,
    "username" | "displayName" | "birthday" | "showAge" | "showBirthday" | "bio"
  >,
) {
  return apiFetch<Profile>(
    "/api/profile/",
    {
      method: "PATCH",
      body: JSON.stringify(profile),
    },
    token,
  );
}

export function updateUsername(token: string, username: string) {
  return apiFetch<Profile>(
    "/api/profile/",
    {
      method: "PATCH",
      body: JSON.stringify({ username }),
    },
    token,
  );
}

export function updateProfilePicture(
  token: string,
  image: { base64: string; name: string; type: string },
) {
  return apiFetch<Profile>(
    "/api/profile/picture/",
    {
      method: "POST",
      body: JSON.stringify(image),
    },
    token,
  );
}

export function updateEmail(token: string, email: string) {
  return apiFetch<{ email: string }>(
    "/api/auth/email/",
    {
      method: "PATCH",
      body: JSON.stringify({ email }),
    },
    token,
  );
}

export function updatePassword(
  token: string,
  password: string,
  confirmPassword: string,
) {
  return apiFetch<{ detail: string }>(
    "/api/auth/password/",
    {
      method: "PATCH",
      body: JSON.stringify({ password, confirmPassword }),
    },
    token,
  );
}

export function logout(token: string) {
  return apiFetch<void>("/api/auth/logout/", { method: "POST" }, token);
}
