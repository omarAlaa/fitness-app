import { fireEvent, render, screen } from "@testing-library/react-native";
import { useVideoPlayer, VideoView } from "expo-video";

import { ExerciseMedia } from "@/features/exercises/components/exercise-media";
import type { ExerciseMediaRecord } from "@/features/exercises/exercise-types";
import { ThemeProvider } from "@/shared/theme/theme-provider";

jest.mock("expo-video", () => ({
  useVideoPlayer: jest.fn(() => ({ loop: false })),
  VideoView: jest.fn(() => null),
}));

const makeMedia = (
  id: string,
  mediaType: "image" | "video",
  signedUrl: string,
  altText: string,
): ExerciseMediaRecord & { signedUrl: string | null } => ({
  id,
  exercise_id: "exercise-1",
  media_type: mediaType,
  storage_path: null,
  external_url: signedUrl,
  alt_text: altText,
  sort_order: 0,
  created_at: "",
  attribution_text: "Illustration by Exercise Library contributor.",
  source_url: "https://wger.de",
  license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
  signedUrl,
});

beforeEach(() => jest.clearAllMocks());

describe("exercise media gallery", () => {
  it("shows all images with attribution and license links", async () => {
    const media = [
      makeMedia("image-1", "image", "https://media.test/start.png", "Starting position"),
      {
        ...makeMedia("image-2", "image", "https://media.test/end.png", "Finishing position"),
        attribution_text: "Image by another contributor.",
      },
    ];

    await render(
      <ThemeProvider>
        <ExerciseMedia media={media} />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText("Exercise media gallery")).toBeTruthy();
    expect(screen.getByLabelText("Starting position")).toBeTruthy();
    expect(screen.getByLabelText("Finishing position")).toBeTruthy();
    expect(screen.getByText("1 of 2")).toBeTruthy();
    expect(screen.getByText("Illustration by Exercise Library contributor.")).toBeTruthy();
    expect(screen.getByLabelText("Open media source")).toBeTruthy();
    expect(screen.getByLabelText("Open media license")).toBeTruthy();

    await fireEvent(screen.getByTestId("exercise-media-viewport"), "layout", {
      nativeEvent: { layout: { width: 320, height: 240, x: 0, y: 0 } },
    });
    await fireEvent(screen.getByTestId("exercise-media-gallery"), "momentumScrollEnd", {
      nativeEvent: {
        contentOffset: { x: 320, y: 0 },
        contentSize: { width: 640, height: 240 },
        layoutMeasurement: { width: 320, height: 240 },
      },
    });

    expect(screen.getByText("2 of 2")).toBeTruthy();
    expect(screen.getByText("Image by another contributor.")).toBeTruthy();
  });

  it("creates an inline player for video media", async () => {
    const video = makeMedia(
      "video-1",
      "video",
      "https://media.test/demonstration.mp4",
      "Exercise demonstration",
    );

    await render(
      <ThemeProvider>
        <ExerciseMedia media={[video]} />
      </ThemeProvider>,
    );

    expect(useVideoPlayer).toHaveBeenCalledWith(
      "https://media.test/demonstration.mp4",
      expect.any(Function),
    );
    expect(jest.mocked(VideoView).mock.calls[0]?.[0]).toMatchObject({
      accessibilityLabel: "Exercise demonstration",
      nativeControls: true,
      contentFit: "contain",
    });
  });
});
