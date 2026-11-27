import { useLocalSearchParams } from 'expo-router';

import { QuestionScreen } from '@/features/connect';

/** The daily question (`?day=YYYY-MM-DD` for yesterday's or a past one). */
export default function QuestionRoute() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  return <QuestionScreen day={typeof day === 'string' ? day : undefined} />;
}
