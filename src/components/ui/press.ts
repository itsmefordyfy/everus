import type { PressableAndroidRippleConfig } from 'react-native';

const ANDROID = process.env.EXPO_OS === 'android';

/**
 * Android's touch ripple for a pressable (the brief: Android conventions, ripple feedback), in the theme's `ripple`.
 * Undefined on iOS, which uses the pressed fade instead.
 */
export function ripple(color: string, borderless = false): PressableAndroidRippleConfig | undefined {
  return ANDROID ? { color, borderless, foreground: true } : undefined;
}

/** Whether to draw the pressed fade or scale: iOS only, since Android shows the ripple. */
export function showsPressed(pressed: boolean): boolean {
  return pressed && !ANDROID;
}
