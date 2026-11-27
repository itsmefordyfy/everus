import { useState } from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { ModalHeader } from '@/components/ui/modal-header';
import { PickerRow } from '@/components/ui/picker-row';
import { UI_STRINGS } from '@/components/ui/strings';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useRecentCurrencies } from '@/hooks/use-recent-currencies';
import { useTheme } from '@/hooks/use-theme';
import { currencyLabel, currencyName, currencySymbolOf, orderedCurrencies, searchCurrencies } from '@/lib/currencies';

export type CurrencyPickerProps = {
  label: string;
  /** The ISO code chosen ("PHP"). */
  value: string;
  onChange: (code: string) => void;
  /** The phone's currency, listed first. */
  phoneCurrency: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
};

const WORDS = UI_STRINGS.currency;

/**
 * Picking a currency (owner, 2026-11-23: every currency, chosen from a list, never typed): a row showing the choice
 * ("PHP · Philippine peso ₱") that opens a searchable sheet of every ISO 4217 currency, the phone's own first and the
 * couple's recent ones next. Used by every Money form and the plan form.
 */
export function CurrencyPicker({ label, value, onChange, phoneCurrency, error, hint, disabled }: CurrencyPickerProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const recent = useRecentCurrencies();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const list = orderedCurrencies([phoneCurrency, value, ...recent]);
  const shown = searchCurrencies(query, list);
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <PickerRow label={label} text={currencyLabel(value)} placeholder={WORDS.title} onPress={() => setOpen(true)} error={error} hint={hint} disabled={disabled} />
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <ModalHeader title={label} onClose={close} closeLabel={WORDS.close} />
          <View style={styles.search}>
            <TextField label={WORDS.search} labelHidden placeholder={WORDS.search} value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" returnKeyType="search" clearButtonMode="while-editing" />
          </View>
          <FlatList
            data={shown}
            keyExtractor={(code) => code}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={16}
            windowSize={9}
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.four }]}
            ListEmptyComponent={<ListRow title={WORDS.none} showChevron={false} />}
            renderItem={({ item: code }) => {
              const selected = code === value;
              const symbol = currencySymbolOf(code);
              return (
                <ListRow
                  title={currencyName(code)}
                  subtitle={symbol !== code ? `${code} · ${symbol}` : code}
                  selected={selected}
                  showChevron={false}
                  accessibilityLabel={`${currencyName(code)}, ${code}`}
                  trailing={selected ? <Icon name="check" size={18} color="primary" strokeWidth={2.25} /> : null}
                  onPress={() => {
                    onChange(code);
                    close();
                  }}
                />
              );
            }}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  search: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  list: { paddingHorizontal: Spacing.three },
});
