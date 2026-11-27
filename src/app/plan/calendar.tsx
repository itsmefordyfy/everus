import { CalendarScreen } from '@/features/plans';
import { PlusGate } from '@/features/subscription';

/** The plans calendar: plans, milestones, the anniversary and birthdays by month. EverUs Plus. */
export default function PlanCalendarRoute() {
  return (
    <PlusGate feature="calendar">
      <CalendarScreen />
    </PlusGate>
  );
}
