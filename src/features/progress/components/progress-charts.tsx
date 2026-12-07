import { Fragment } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import type { ActivityPeriod, ExerciseHistoryPoint } from '@/features/progress/progress-types';
import { formatDuration, formatPeriodStart } from '@/features/progress/progress-format';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppText } from '@/shared/ui/app-text';

function abbreviateLabel(value: string): string {
  return value.length > 10 ? `${value.slice(0, 9)}…` : value;
}

export function BarChart({
  data,
  label,
}: {
  data: ActivityPeriod[];
  label: string;
}) {
  const { colors } = useAppTheme();
  if (data.length === 0) {
    return <AppText variant="caption">No activity in this range.</AppText>;
  }
  const max = Math.max(1, ...data.map((item) => item.workoutCount));
  const chartHeight = 180;
  const chartWidth = Math.max(260, data.length * 44);
  const barWidth = Math.max(12, (chartWidth - 28) / data.length - 10);
  return (
    <View accessibilityRole="image" accessibilityLabel={label}>
      <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel={label}>
        <Svg width={chartWidth} height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
          {data.map((item, index) => {
            const barHeight = (item.workoutCount / max) * 130;
            const x = 12 + index * ((chartWidth - 24) / data.length);
            const y = 150 - barHeight;
            return (
              <Fragment key={`${item.periodStart}-${index}`}>
                <Rect x={x} y={y} width={barWidth} height={barHeight} rx={5} fill={colors.primary} />
                <SvgText x={x + barWidth / 2} y={170} fill={colors.mutedText} fontSize="10" textAnchor="middle">
                  {abbreviateLabel(formatPeriodLabel(item.periodStart))}
                </SvgText>
                <SvgText x={x + barWidth / 2} y={y - 5} fill={colors.text} fontSize="11" textAnchor="middle">
                  {item.workoutCount}
                </SvgText>
              </Fragment>
            );
          })}
        </Svg>
      </ScrollView>
      <View style={styles.textAlternatives}>
        {data.map((item) => (
          <AppText key={item.periodStart} variant="caption">
            {formatPeriodLabel(item.periodStart)}: {item.workoutCount} workouts
          </AppText>
        ))}
      </View>
    </View>
  );
}

export function LineChart({
  values,
  labels,
  label,
  formatter,
}: {
  values: number[];
  labels: string[];
  label: string;
  formatter: (value: number) => string;
}) {
  const { colors } = useAppTheme();
  if (values.length === 0) {
    return <AppText variant="caption">No trend data in this range.</AppText>;
  }
  const chartWidth = Math.max(260, values.length * 44);
  const chartHeight = 180;
  const horizontalPadding = 32;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const points = values.map((value, index) => {
    const x = values.length === 1
      ? chartWidth / 2
      : horizontalPadding + index * ((chartWidth - horizontalPadding * 2) / (values.length - 1));
    const y = 150 - ((value - min) / range) * 130;
    return { x, y, value };
  });
  const polyline = points.map((point) => `${point.x},${point.y}`).join(' ');
  return (
    <View accessibilityRole="image" accessibilityLabel={label}>
      <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel={label}>
        <Svg width={chartWidth} height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
          <Line
            x1={horizontalPadding}
            y1="150"
            x2={chartWidth - horizontalPadding}
            y2="150"
            stroke={colors.border}
            strokeWidth="1"
          />
          {points.map((point, index) => (
            <Circle key={index} cx={point.x} cy={point.y} r="4" fill={colors.primary} />
          ))}
          <Polyline points={polyline} fill="none" stroke={colors.primary} strokeWidth="3" />
          {labels.map((item, index) => {
            if (index !== 0 && index !== labels.length - 1 && index % 3 !== 0) return null;
            const x = points[index]?.x ?? 18;
            return (
              <SvgText key={`${item}-${index}`} x={x} y="170" fill={colors.mutedText} fontSize="10" textAnchor="middle">
                {abbreviateLabel(item)}
              </SvgText>
            );
          })}
        </Svg>
      </ScrollView>
      <View style={styles.textAlternatives}>
        {values.map((value, index) => (
          <AppText key={`${labels[index]}-${index}`} variant="caption">
            {labels[index]}: {formatter(value)}
          </AppText>
        ))}
      </View>
    </View>
  );
}


export function ExerciseHistoryChart({
  points,
  performanceType,
}: {
  points: ExerciseHistoryPoint[];
  performanceType: string;
}) {
  const series: {
    title: string;
    key: keyof Pick<
      ExerciseHistoryPoint,
      'actualWeightKg' | 'actualReps' | 'actualDurationSeconds' | 'actualDistanceMeters'
    >;
    formatter: (value: number) => string;
  }[] = [];

  if (performanceType === 'weight_reps') {
    series.push(
      { title: 'Weight progression', key: 'actualWeightKg', formatter: (value) => `${value} kg` },
      { title: 'Repetition progression', key: 'actualReps', formatter: (value) => `${value} reps` },
    );
  } else if (performanceType === 'bodyweight_reps') {
    series.push({ title: 'Repetition progression', key: 'actualReps', formatter: (value) => `${value} reps` });
  } else if (performanceType === 'timed') {
    series.push({ title: 'Duration progression', key: 'actualDurationSeconds', formatter: formatDuration });
  } else if (performanceType === 'distance') {
    series.push({ title: 'Distance progression', key: 'actualDistanceMeters', formatter: (value) => `${value} m` });
  } else {
    series.push(
      { title: 'Duration progression', key: 'actualDurationSeconds', formatter: formatDuration },
      { title: 'Distance progression', key: 'actualDistanceMeters', formatter: (value) => `${value} m` },
    );
  }

  const trends = series.flatMap(({ title, key, formatter }) => {
    const data = points.flatMap((point) => {
      const value = point[key];
      return typeof value === 'number'
        ? [{ value, label: formatPeriodLabel(point.completedAt) }]
        : [];
    });
    return data.length > 0 ? [{ title, formatter, data }] : [];
  });

  if (trends.length === 0) return <AppText variant="caption">No trend data in this range.</AppText>;

  return (
    <View style={styles.trendSeries}>
      {trends.map((trend) => (
        <View key={trend.title} style={styles.trendSeries}>
          <AppText variant="caption">{trend.title}</AppText>
          <LineChart
            values={trend.data.map((point) => point.value)}
            labels={trend.data.map((point) => point.label)}
            label={trend.title}
            formatter={trend.formatter}
          />
        </View>
      ))}
    </View>
  );
}

function formatPeriodLabel(value: string): string {
  return formatPeriodStart(value);
}

const styles = StyleSheet.create({
  textAlternatives: { gap: 2 },
  trendSeries: { gap: 8 },
});
