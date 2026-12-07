import { useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";

import type { ExerciseMediaRecord } from "@/features/exercises/exercise-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type ExerciseMediaItem = ExerciseMediaRecord & { signedUrl: string | null };
type Props = { media: ExerciseMediaItem[] };

export function ExerciseMedia({ media }: Props) {
  const { colors, radius, spacing } = useAppTheme();
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [galleryWidth, setGalleryWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [linkError, setLinkError] = useState(false);
  const availableMedia = media.filter((item) => item.signedUrl);
  const selectedIndex = Math.min(activeIndex, availableMedia.length - 1);
  const selectedItem = availableMedia[selectedIndex];

  if (!selectedItem?.signedUrl) {
    return (
      <View
        accessibilityLabel="No exercise media available"
        style={[
          styles.placeholder,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
          },
        ]}
      >
        <AppText style={{ color: colors.mutedText, fontSize: 32 }}>+</AppText>
        <AppText variant="caption">Media coming soon</AppText>
      </View>
    );
  }

  const openLink = (url: string) => {
    setLinkError(false);
    void Linking.openURL(url).catch(() => setLinkError(true));
  };

  const onGalleryScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (galleryWidth > 0) {
      setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / galleryWidth));
    }
  };

  return (
    <View
      testID="exercise-media-viewport"
      style={{ gap: spacing.xs }}
      onLayout={(event) => setGalleryWidth(event.nativeEvent.layout.width)}
    >
      <View
        style={[
          styles.gallery,
          { backgroundColor: colors.surface, borderRadius: radius.lg },
        ]}
      >
        <ScrollView
          accessibilityLabel="Exercise media gallery"
          accessibilityHint={
            availableMedia.length > 1 ? "Swipe horizontally to browse exercise media." : undefined
          }
          testID="exercise-media-gallery"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onGalleryScrollEnd}
        >
          {availableMedia.map((item, index) => {
            const url = item.signedUrl!;
            const failed = failedUrls.includes(url);
            return (
              <View
                key={item.id}
                style={[styles.page, { width: galleryWidth || 1 }]}
              >
                {item.media_type === "video" ? (
                  index === selectedIndex ? (
                    <ExerciseVideo url={url} altText={item.alt_text} />
                  ) : (
                    <View style={styles.videoPlaceholder}>
                      <AppText variant="caption" style={{ color: colors.mutedText }}>
                        Video demonstration
                      </AppText>
                    </View>
                  )
                ) : failed ? (
                  <MediaUnavailable />
                ) : (
                  <Image
                    accessibilityLabel={item.alt_text ?? "Exercise demonstration"}
                    source={{ uri: url }}
                    contentFit="contain"
                    transition={150}
                    onError={() =>
                      setFailedUrls((failedItems) =>
                        failedItems.includes(url) ? failedItems : [...failedItems, url],
                      )
                    }
                    style={styles.image}
                  />
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>

      {availableMedia.length > 1 ? (
        <AppText variant="caption" style={[styles.pageCount, { color: colors.mutedText }]}>
          {selectedIndex + 1} of {availableMedia.length}
        </AppText>
      ) : null}

      {selectedItem.attribution_text || selectedItem.source_url || selectedItem.license_url ? (
        <View style={styles.attribution}>
          {selectedItem.attribution_text ? (
            <AppText variant="caption">{selectedItem.attribution_text}</AppText>
          ) : null}
          <View style={styles.links}>
            {selectedItem.source_url ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open media source"
                onPress={() => openLink(selectedItem.source_url!)}
              >
                <AppText variant="caption" style={{ color: colors.primary }}>Source</AppText>
              </Pressable>
            ) : null}
            {selectedItem.license_url ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open media license"
                onPress={() => openLink(selectedItem.license_url!)}
              >
                <AppText variant="caption" style={{ color: colors.primary }}>License</AppText>
              </Pressable>
            ) : null}
          </View>
          {linkError ? (
            <AppText variant="caption" style={{ color: colors.danger }}>
              Could not open the media information.
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function ExerciseVideo({ url, altText }: { url: string; altText: string | null }) {
  const player = useVideoPlayer(url, (videoPlayer) => {
    videoPlayer.loop = false;
  });

  return (
    <VideoView
      accessibilityLabel={altText ?? "Exercise demonstration video"}
      testID="exercise-video-player"
      player={player}
      nativeControls
      contentFit="contain"
      style={styles.video}
    />
  );
}

function MediaUnavailable() {
  const { colors } = useAppTheme();
  return (
    <View style={styles.unavailable}>
      <AppText variant="caption" style={{ color: colors.mutedText }}>
        This media could not be loaded.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: {
    height: 240,
    overflow: "hidden",
  },
  page: {
    height: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholder: {
    minHeight: 210,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
  image: { width: "100%", height: 240 },
  video: { width: "100%", height: 240 },
  unavailable: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  videoPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  pageCount: { textAlign: "right" },
  attribution: { gap: 4 },
  links: { flexDirection: "row", gap: 16 },
});
