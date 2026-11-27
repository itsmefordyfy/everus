import { MemoryMapScreen } from '@/features/story';
import { PlusGate } from '@/features/subscription';

/** The memory map (a plain push from Our Story). EverUs Pro: Free is taken to the paywall for it, so its content never shows. */
export default function MemoryMapRoute() {
  return (
    <PlusGate feature="memory_map">
      <MemoryMapScreen />
    </PlusGate>
  );
}
