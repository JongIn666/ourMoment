import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'ourmoment.authToken';
let pending: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation, operation);
  pending = result.catch(() => undefined);
  return result;
}

async function readToken() {
  if (Platform.OS === 'web') {
    return window.localStorage.getItem(TOKEN_KEY);
  }

  return SecureStore.getItemAsync(TOKEN_KEY);
}

export function getStoredToken() {
  return serialize(readToken);
}

export function setStoredToken(token: string) {
  return serialize(async () => {
    if (Platform.OS === 'web') window.localStorage.setItem(TOKEN_KEY, token);
    else await SecureStore.setItemAsync(TOKEN_KEY, token);
  });
}

export function clearStoredToken(expectedToken?: string) {
  return serialize(async () => {
    if (expectedToken !== undefined && await readToken() !== expectedToken) return;
    if (Platform.OS === 'web') window.localStorage.removeItem(TOKEN_KEY);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  });
}
