import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { parseMarkdownLite, type Span } from '../lib/markdown-lite';

export type ReplyTextProps = {
  text: string;
  /** Selectable so a line can be copied on its own. */
  selectable?: boolean;
};

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((span, index) =>
    span.bold ? (
      <ThemedText key={index} type="bodySemiBold">
        {span.text}
      </ThemedText>
    ) : (
      span.text
    ),
  );
}

/** Evy's chat reply: paragraphs, bold and simple lists (`lib/markdown-lite`). */
export function ReplyText({ text, selectable = true }: ReplyTextProps) {
  const blocks = parseMarkdownLite(text);
  return (
    <View style={styles.blocks}>
      {blocks.map((block, index) =>
        block.kind === 'paragraph' ? (
          <ThemedText key={index} selectable={selectable}>
            <Spans spans={block.spans} />
          </ThemedText>
        ) : (
          <View key={index} style={styles.item}>
            <ThemedText themeColor="textSecondary" style={styles.marker} tabular>
              {block.kind === 'bullet' ? '•' : block.marker}
            </ThemedText>
            <ThemedText selectable={selectable} style={styles.itemText}>
              <Spans spans={block.spans} />
            </ThemedText>
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: {
    gap: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  marker: {
    minWidth: 18,
  },
  itemText: {
    flex: 1,
  },
});
