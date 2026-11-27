import Svg, { Path, Rect } from 'react-native-svg';

import { Palette } from '@/constants/theme';

import { qrPath } from '../lib/qr-path';

export type QrCodeProps = { value: string; size: number; accessibilityLabel: string };

/** Scanners read dark squares on a light ground, so these two colors are fixed in both themes (not theme tokens). */
const QR_LIGHT = Palette.white;
const QR_DARK = Palette.charcoal;

/** A QR code drawn with SVG (Pawfetti's), dark on white in both themes. */
export function QrCode({ value, size, accessibilityLabel }: QrCodeProps) {
  const { path, size: units } = qrPath(value);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${units} ${units}`} accessible accessibilityLabel={accessibilityLabel} accessibilityRole="image">
      <Rect width={units} height={units} fill={QR_LIGHT} />
      <Path d={path} fill={QR_DARK} />
    </Svg>
  );
}
