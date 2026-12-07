import { render } from '@testing-library/react-native';

import type { ExerciseHistoryPoint } from '@/features/progress/progress-types';
import { ExerciseHistoryChart, LineChart } from '@/features/progress/components/progress-charts';
import { ThemeProvider } from '@/shared/theme/theme-provider';

const point: ExerciseHistoryPoint = {
  sessionId: 'session-1',
  logId: 'set-1',
  completedAt: '2026-11-29T12:00:00.000Z',
  setNumber: 1,
  actualReps: 8,
  actualWeightKg: 25,
  actualDurationSeconds: 60,
  actualDistanceMeters: 100,
  rpe: null,
  exerciseName: 'Test exercise',
  performanceType: 'weight_reps',
};

describe('exercise history charts', () => {
  it('shows both weight and repetition trends for weight-based exercises', async () => {
    const screen = await render(
      <ThemeProvider>
        <ExerciseHistoryChart points={[point]} performanceType="weight_reps" />
      </ThemeProvider>,
    );

    expect(screen.getByText('Weight progression')).toBeTruthy();
    expect(screen.getByText('Repetition progression')).toBeTruthy();
  });

  it('shows both duration and distance trends for distance-timed exercises', async () => {
    const screen = await render(
      <ThemeProvider>
        <ExerciseHistoryChart points={[point]} performanceType="distance_timed" />
      </ThemeProvider>,
    );

    expect(screen.getByText('Duration progression')).toBeTruthy();
    expect(screen.getByText('Distance progression')).toBeTruthy();
  });
});

describe('line charts', () => {
  it('keeps the first date label inside the chart bounds', async () => {
    const screen = await render(
      <ThemeProvider>
        <LineChart
          values={[70, 71]}
          labels={['12/07/2026', '12/08/2026']}
          label="Weight trend"
          formatter={(value) => `${value} kg`}
        />
      </ThemeProvider>,
    );

    const firstDateLabel = screen.container.queryAll((instance) => instance.type === 'RNSVGText')[0];
    expect(firstDateLabel?.props.x[0]).toBeGreaterThanOrEqual(32);
  });

  it('centers a single date label below its point', async () => {
    const screen = await render(
      <ThemeProvider>
        <LineChart
          values={[70]}
          labels={['12/07/2026']}
          label="Weight trend"
          formatter={(value) => `${value} kg`}
        />
      </ThemeProvider>,
    );

    const dateLabel = screen.container.queryAll((instance) => instance.type === 'RNSVGText')[0];
    expect(dateLabel?.props.x[0]).toBe(130);
  });
});
