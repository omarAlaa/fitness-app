/* eslint-disable @typescript-eslint/no-require-imports */
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react-native";

import TodayRoute from "@/app/(app)/today";

jest.mock("@/features/auth/use-auth-actions", () => ({
  useAuthActions: () => ({ pendingAction: null, error: null, signOut: jest.fn() }),
}));

jest.mock("@/features/workouts/workout-session-queries", () => ({
  useActiveWorkoutSession: () => ({ data: null, isPending: false, isError: false, refetch: jest.fn() }),
}));

jest.mock("expo-router", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    useRouter: () => ({ push: jest.fn() }),
    Link: ({ href, children }: { href: string; children: ReactNode }) =>
      React.createElement(
        View,
        { testID: href === "/(app)/workouts" ? "workout-programs-link" : undefined },
        children,
      ),
  };
});

jest.mock("@/shared/theme/theme-provider", () => ({
  useAppTheme: () => ({
    colors: { background: "#fff", text: "#111", mutedText: "#666", primary: "#176B55", onPrimary: "#fff" },
    spacing: { lg: 16 },
    radius: { md: 8 },
  }),
}));

jest.mock("@/shared/ui/app-screen", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    AppScreen: ({ children }: { children: ReactNode }) => React.createElement(View, null, children),
  };
});

describe("Today workout navigation", () => {
  it("links to the workout programs screen", async () => {
    await render(<TodayRoute />);

    expect(screen.getByTestId("workout-programs-link")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Workout programs" })).toBeTruthy();
  });
});