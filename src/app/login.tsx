import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth';

import { BackButtonView } from '@/components/back-button-view';
import { GoogleLoginButton } from '@/components/google-login-button';
import { LoginButton } from '@/components/login-button';
import { LoginError, LoginHeader, LoginPanel } from '@/components/other-login-ui';
import { SafeAreaViewThemed } from '@/components/safe-area-themed';
import { TextInputThemed } from '@/components/text-input-themed';
import { useTheme } from '@/hooks/use-theme';

export default function LogIn() {
    const Colors = useTheme();
    const auth = useAuth();
    const router = useRouter(); 

    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const trimmedIdentifier = identifier.trim();
    const isLoginComplete = trimmedIdentifier.length > 0 && password.length > 0;
    const canSubmit =
        !isSubmitting &&
        isLoginComplete;
    const displayedError = error;

    useEffect(() => {
        if (!auth.isLoading && auth.user) {
            router.replace('/home');
        }
    }, [auth.isLoading, auth.user, router]);

    async function handleSubmit() {
        setError(null);

        if (!canSubmit) {
            setError('Fill out every field.');
            return;
        }

        setIsSubmitting(true);

        try {
            await auth.signIn(trimmedIdentifier, password);
            router.replace('/home');
        } catch (caughtError) {
            setError(caughtError instanceof Error ? caughtError.message : 'Unable to sign in.');
        } finally {
            setIsSubmitting(false);
        }
    }

    if (auth.isLoading || auth.user) {
        return (
            <SafeAreaProvider>
                <SafeAreaViewThemed>
                    <ActivityIndicator />
                </SafeAreaViewThemed>
            </SafeAreaProvider>
        );
    }

    return (
        <SafeAreaProvider>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
                style={styles.keyboardView}
            >
                <SafeAreaViewThemed style={ styles.container }>
                    <BackButtonView/>

                    <LoginHeader text="Welcome back to your moment!"/>

                    <LoginPanel>
                        <TextInputThemed
                            autoCapitalize="none"
                            autoCorrect={false}
                            onChangeText={setIdentifier}
                            placeholder="Username or email"
                            value={identifier}
                        />

                        <TextInputThemed
                            autoCapitalize="none"
                            autoComplete="password"
                            onChangeText={setPassword}
                            placeholder="Password"
                            secureTextEntry={true}
                            value={password}
                        />

                        {displayedError && (
                            <LoginError>
                                {displayedError}
                            </LoginError>
                        )}

                        <Link style={ [styles.forgotLink, { color: Colors.textLink }] } href="/forgot-password">Forgot password?</Link>
                    </LoginPanel>

                    <LoginButton
                        text={isSubmitting ? 'Logging in…' : 'Login'}
                        type="primary"
                        labelStyle={{fontSize: 32}}
                        disabled={!canSubmit}
                        onPress={handleSubmit}
                    />

                    <GoogleLoginButton/>
                </SafeAreaViewThemed>
            </KeyboardAvoidingView>
        </SafeAreaProvider>
    )
}

const styles = StyleSheet.create({
    container: {
       gap: 24 
    },
    keyboardView: {
        flex: 1,
        alignItems: 'center',
    },
    forgotLink: {fontSize: 16
    }
});
