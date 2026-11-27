import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { moodRuns, moodStats, type MoodPoint } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';

export type MoodChartProps = {
  /** One point per day, oldest first (`moodSeries`). */
  series: readonly MoodPoint[];
};

const S = PRIVATE_STRINGS.chart;
const CHART_HEIGHT = 112;
/** Room so the dots on the top and bottom lines aren't cut in half. */
const PAD = 6;
const DOT = 3.5;
const TODAY_DOT = 5;
const LINE_WIDTH = 2;

/**
 * The last 30 days as a soft line through the days checked in: five faint guides for the levels, one line per run of
 * consecutive days (a missed day breaks it, never bridges it) and a dot on every day. Screen readers hear a summary.
 */
export function MoodChart({ series }: MoodChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const stats = moodStats(series);
  const most = stats.most ? PRIVATE_STRINGS.mood.levels[stats.most] : null;
  const average = stats.average !== null ? `${stats.average.toFixed(1)} of 5` : null;
  const summary = S.summary(stats.logged, average, most);

  const plotWidth = Math.max(0, width - PAD * 2);
  const step = series.length > 1 ? plotWidth / (series.length - 1) : 0;
  const x = (index: number) => PAD + index * step;
  const y = (mood: number) => PAD + ((5 - mood) / 4) * (CHART_HEIGHT - PAD * 2);
  const runs = moodRuns(series);
  const lastIndex = series.length - 1;

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <ThemedText type="section" accessibilityRole="header">
          {S.title}
        </ThemedText>
        {stats.logged > 0 && (
          <ThemedText type="secondary" themeColor="textSecondary" tabular>
            {[S.logged(stats.logged), most && S.mostOften(most)].filter(Boolean).join(' · ')}
          </ThemedText>
        )}
      </View>
      {stats.logged === 0 ? (
        <ThemedText type="secondary" themeColor="textSecondary" accessibilityLabel={summary}>
          {S.empty}
        </ThemedText>
      ) : (
        <View style={styles.plotRow} accessible accessibilityRole="image" accessibilityLabel={summary}>
          <View style={styles.axis} importantForAccessibility="no-hide-descendants">
            <ThemedText type="caption" themeColor="textSecondary">
              {S.axisTop}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {S.axisBottom}
            </ThemedText>
          </View>
          <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && (
              <Svg width={width} height={CHART_HEIGHT}>
                {[1, 2, 3, 4, 5].map((level) => (
                  <Line key={level} x1={PAD} x2={width - PAD} y1={y(level)} y2={y(level)} stroke={theme.border} strokeWidth={1} />
                ))}
                {runs
                  .filter((run) => run.length > 1)
                  .map((run) => (
                    <Path
                      key={run[0].index}
                      d={run.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(point.index).toFixed(1)},${y(point.mood).toFixed(1)}`).join(' ')}
                      stroke={theme.primary}
                      strokeWidth={LINE_WIDTH}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  ))}
                {runs.flat().map((point) =>
                  point.index === lastIndex ? (
                    <Circle key={point.index} cx={x(point.index)} cy={y(point.mood)} r={TODAY_DOT} fill={theme.backgroundElement} stroke={theme.primary} strokeWidth={LINE_WIDTH} />
                  ) : (
                    <Circle key={point.index} cx={x(point.index)} cy={y(point.mood)} r={DOT} fill={theme.primary} />
                  ),
                )}
              </Svg>
            )}
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.half,
  },
  plotRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  axis: {
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
  },
  plot: {
    flex: 1,
    height: CHART_HEIGHT,
  },
});
