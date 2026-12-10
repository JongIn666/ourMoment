import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'expo-router';

import * as authApi from '@/lib/auth-api';
import { JoinNotificationBanner } from '@/components/join-notification-banner';
import { useJoinNotifications } from '@/hooks/use-join-notifications';
import { useNotifications } from '@/hooks/use-notifications';
import { clearStoredToken, getStoredToken, setStoredToken } from '@/lib/token-storage';
import { invalidateSession, isUnauthorizedError, subscribeToInvalidSession } from '@/lib/auth-session';

type AuthContextValue = {
  isLoading: boolean;
  token: string | null;
  user: authApi.AuthUser | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signInWithGoogleCode: (
    code: string,
    codeVerifier: string,
    redirectUri: string,
    clientId: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  signUp: (
    username: string,
    email: string,
    password: string,
    confirmPassword: string,
    displayName: string,
  ) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<authApi.AuthUser | null>(null);
  const tokenRef = useRef<string | null>(null);
  const operationRef = useRef(0);
  const stopNotifications = useNotifications(token);
  const { notification, dismissNotification, stopJoinNotifications } = useJoinNotifications(token);

  const clearSession = useCallback(async (expectedToken: string | null) => {
    if (tokenRef.current !== expectedToken) return;
    operationRef.current++;
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setIsLoading(false);
    stopJoinNotifications();
    await Promise.all([
      clearStoredToken(expectedToken ?? undefined),
      stopNotifications(),
    ]);
  }, [stopNotifications, stopJoinNotifications]);

  useEffect(() => subscribeToInvalidSession((rejectedToken) => {
    if (tokenRef.current !== rejectedToken) return;
    void clearSession(rejectedToken).catch(() => undefined);
    router.replace('/login');
  }), [clearSession, router]);

  useEffect(() => {
    let isMounted = true;
    const operation = operationRef.current;
    let savedToken: string | null = null;
    const isCurrent = () => isMounted && operationRef.current === operation;

    getStoredToken()
      .then(async (storedToken) => {
        if (!storedToken || !isCurrent()) return;
        savedToken = storedToken;
        tokenRef.current = storedToken;
        const currentUser = await authApi.getCurrentUser(storedToken);
        if (isCurrent()) {
          setToken(storedToken);
          setUser(currentUser);
        }
      })
      .catch(async (error) => {
        if (!isCurrent()) return;
        tokenRef.current = null;
        if (savedToken && isUnauthorizedError(error)) await clearStoredToken(savedToken);
      })
      .finally(() => {
        if (isCurrent()) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const applyAuthResponse = useCallback(async (
    response: { token: string; user: authApi.AuthUser },
    operation: number,
  ) => {
    if (operationRef.current !== operation) throw new Error('Sign-in was cancelled. Please try again.');
    tokenRef.current = response.token;
    await setStoredToken(response.token);
    if (operationRef.current !== operation) {
      await clearStoredToken(response.token);
      throw new Error('Sign-in was cancelled. Please try again.');
    }
    setToken(response.token);
    setUser(response.user);
    setIsLoading(false);
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const operation = ++operationRef.current;
      const response = await authApi.login(identifier, password);
      await applyAuthResponse(response, operation);
    },
    [applyAuthResponse],
  );

  const signInWithGoogle = useCallback(
    async (idToken: string) => {
      const operation = ++operationRef.current;
      const response = await authApi.googleLogin(idToken);
      await applyAuthResponse(response, operation);
    },
    [applyAuthResponse],
  );

  const signInWithGoogleCode = useCallback(
    async (
      code: string,
      codeVerifier: string,
      redirectUri: string,
      clientId: string,
    ) => {
      const operation = ++operationRef.current;
      const response = await authApi.googleLoginWithCode(
        code,
        codeVerifier,
        redirectUri,
        clientId,
      );
      await applyAuthResponse(response, operation);
    },
    [applyAuthResponse],
  );

  const signUp = useCallback(
    async (
      username: string,
      email: string,
      password: string,
      confirmPassword: string,
      displayName: string,
    ) => {
      const operation = ++operationRef.current;
      const response = await authApi.register(
        username,
        email,
        password,
        confirmPassword,
        displayName,
      );
      await applyAuthResponse(response, operation);
    },
    [applyAuthResponse],
  );

  const signOut = useCallback(async () => {
    const activeToken = tokenRef.current;
    await clearSession(activeToken);
    if (activeToken) {
      await authApi.logout(activeToken).catch(() => undefined);
      invalidateSession(activeToken);
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      isLoading,
      signIn,
      signInWithGoogle,
      signInWithGoogleCode,
      signOut,
      signUp,
      token,
      user,
    }),
    [isLoading, signIn, signInWithGoogle, signInWithGoogleCode, signOut, signUp, token, user],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <JoinNotificationBanner notification={notification} onDismiss={dismissNotification} />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
