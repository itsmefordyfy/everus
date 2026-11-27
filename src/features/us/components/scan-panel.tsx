import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconTile } from '@/components/ui/icon-tile';
import { Notice } from '@/components/ui/notice';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { HeroInk, PhotoBackdrop, Radius, Spacing } from '@/constants/theme';
import { parseInviteCode } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';

import { US_STRINGS } from '../strings';

const L = US_STRINGS.link;

/** A QR that isn't an EverUs code is said for this long, then the camera keeps looking. */
const NOT_EVERUS_MS = 2500;
const CORNER = 28;
const CORNER_WIDTH = 3;

export type ScanPanelProps = {
  /** A scanned or typed invite code (64 hex): the screen goes on to "Connect with …?". */
  onCode: (code: string) => void;
};

/** Opens the app's page in the phone's Settings; never throws (some phones refuse). */
async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Nothing more to do: the words on screen say where to turn the camera on.
  }
}

/** The four corner marks of the viewfinder, white over the camera in both themes. */
function Viewfinder() {
  return (
    <View style={styles.finder} pointerEvents="none">
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
    </View>
  );
}

/**
 * Scan their code: the camera in a framed square that reads QR codes as soon as one is in view (no shutter), with the
 * permission's three states (not asked: a short reason and Continue; refused: Open Settings; allowed: the camera), and
 * "Enter code instead" for a phone whose camera can't be used. The camera runs only while this screen is in front.
 */
export function ScanPanel({ onCode }: ScanPanelProps) {
  const focused = useIsFocused();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // One code, one confirm screen: the camera reports the same code many times a second.
  const handled = useRef(false);

  // Back on this screen (after Not now on the confirm screen): ready for the next code.
  useEffect(() => {
    if (focused) handled.current = false;
  }, [focused]);

  // The camera turned on in Settings takes effect on return, without a restart.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), NOT_EVERUS_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const scanned = (data: string) => {
    if (handled.current) return;
    const code = parseInviteCode(data);
    if (!code) {
      setMessage(L.notEverUs);
      return;
    }
    handled.current = true;
    tapFeedback();
    onCode(code);
  };

  const submitTyped = () => {
    const code = parseInviteCode(typed);
    if (!code) {
      setTypedError(L.codeFieldError);
      return;
    }
    setTypedError(null);
    onCode(code);
  };

  if (typing) {
    return (
      <View style={styles.panel}>
        <TextField
          label={L.codeField}
          hint={L.codeFieldHint}
          error={typedError}
          value={typed}
          onChangeText={(value) => {
            setTyped(value);
            if (typedError) setTypedError(null);
          }}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={submitTyped}
        />
        <Button title={L.useCode} onPress={submitTyped} />
        <Button title={L.useCamera} variant="ghost" icon="scan-line" onPress={() => setTyping(false)} />
      </View>
    );
  }

  const enterCode = <Button title={L.enterCode} variant="ghost" icon="pencil" onPress={() => setTyping(true)} />;

  if (!permission) {
    return (
      <View style={styles.panel}>
        <SkeletonBlock height={280} radius={Radius.hero} />
        {enterCode}
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.panel}>
        <Card style={styles.primer}>
          <IconTile icon="camera" />
          <ThemedText type="body" style={styles.primerText}>
            {permission.canAskAgain ? L.cameraAsking : L.cameraDenied}
          </ThemedText>
        </Card>
        {permission.canAskAgain ? <Button title={L.cameraContinue} onPress={() => void requestPermission()} /> : <Button title={L.openSettings} icon="settings" onPress={() => void openAppSettings()} />}
        {enterCode}
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.centerText}>
        {L.scanLead.toUpperCase()}
      </ThemedText>
      <View style={styles.cameraFrame}>
        {focused && <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => scanned(data)} />}
        <Viewfinder />
      </View>
      {message ? (
        <Notice tone="warning" message={message} />
      ) : (
        <ThemedText type="secondary" themeColor="textSecondary" style={styles.centerText}>
          {L.scanHelp}
        </ThemedText>
      )}
      {enterCode}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.three,
  },
  primer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  primerText: {
    flex: 1,
  },
  cameraFrame: {
    aspectRatio: 1,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: PhotoBackdrop,
  },
  finder: {
    ...StyleSheet.absoluteFill,
    margin: Spacing.five,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: HeroInk.text,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: Radius.medium,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: Radius.medium,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: Radius.medium,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: Radius.medium,
  },
  centerText: {
    textAlign: 'center',
  },
});
