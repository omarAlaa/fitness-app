import "react-native-url-polyfill/auto";
import "@/lib/supabase/crypto-polyfill";

import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import type { Database } from "@/lib/supabase/database.types";

import type { AppDatabase } from '@/features/workouts/workout-database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const secureSessionStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase =
  supabaseUrl && supabasePublishableKey
    ? createClient<Database & AppDatabase>(supabaseUrl, supabasePublishableKey, {
        auth: {
          ...(Platform.OS !== "web" ? { storage: secureSessionStorage } : {}),
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: "pkce",
        },
      })
    : null;
