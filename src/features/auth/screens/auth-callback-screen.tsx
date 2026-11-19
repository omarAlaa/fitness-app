import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useAuth } from "@/features/auth/auth-provider";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { AuthScreen } from "@/features/auth/components/auth-screen";
import type { AuthLinkType } from "@/features/auth/auth-service";
import { useAuthActions } from "@/features/auth/use-auth-actions";
import { AppButton } from "@/shared/ui/app-button";
import { AppText } from "@/shared/ui/app-text";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isAuthLinkType(value: string | undefined): value is AuthLinkType {
  return value === "signup" || value === "email" || value === "recovery";
}

export function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ token_hash?: string | string[]; type?: string | string[]; code?: string | string[] }>();
  const router = useRouter();
  const authState = useAuth();
  const { verifyAuthLink, exchangeAuthCode, pendingAction, error } = useAuthActions();
  const started = useRef<string | null>(null);
  const [verifiedType, setVerifiedType] = useState<AuthLinkType | "code" | null>(null);
  const tokenHash = firstParam(params.token_hash);
  const code = firstParam(params.code);
  const type = firstParam(params.type);

  useEffect(() => {
    if (tokenHash && isAuthLinkType(type)) {
      const attemptKey = `token:${type}:${tokenHash}`;
      if (started.current === attemptKey) return;
      started.current = attemptKey;
      void verifyAuthLink(tokenHash, type).then((result) => {
        if (result.ok) setVerifiedType(type);
      });
      return;
    }
    if (code) {
      const attemptKey = `code:${code}`;
      if (started.current === attemptKey) return;
      started.current = attemptKey;
      void exchangeAuthCode(code).then((result) => {
        if (result.ok) setVerifiedType("code");
      });
    }
  }, [code, exchangeAuthCode, tokenHash, type, verifyAuthLink]);

  useEffect(() => {
    if ((verifiedType === "recovery" || verifiedType === "code") && authState.status === "recovering") {
      router.replace("/reset-password");
    } else if (verifiedType && verifiedType !== "recovery" && authState.status === "signed-in") {
      router.replace("/");
    }
  }, [authState.status, router, verifiedType]);

  const failure = (!tokenHash && !code) || (Boolean(tokenHash) && !isAuthLinkType(type));
  return (
    <AuthScreen title="Verifying email link" description="This link is checked securely before we continue.">
      <View>
        {error ? <AuthMessage>{error.message}</AuthMessage> : failure ? <AuthMessage>This link is missing information. Request a new email and try again.</AuthMessage> : <ActivityIndicator accessibilityLabel="Verifying link" />}
        {pendingAction === "verify-link" ? <AppText>Please wait…</AppText> : null}
        {(error || failure) && pendingAction !== "verify-link" ? <AppButton label="Return to sign in" onPress={() => router.replace("/sign-in")} /> : null}
      </View>
    </AuthScreen>
  );
}