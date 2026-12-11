import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { radius, space, useColors, useFontScale } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Grid tiles show it top-left. Row tiles don't use icons. */
  icon?: SymbolViewProps['name'];
  /** Row tiles show it under the label. */
  detail?: string;
}

const HEIGHT = {
  short: space.s12 * 2,
  regular: space.s12 * 2 + space.s4,
  tall: space.s12 * 3,
} as const;

/**
 * Answer tiles from the approved mockups.
 * - `layout="grid"` (Q1Type.png, Questions.png): 2 equal columns, icon top-left, label at the bottom,
 *   checkmark top-right when selected. Falls back to 1 column at very large Dynamic Type.
 * - `layout="rows"` (Q3Sale.png, Q6Priority.png): full-width rows, label + one-line detail, radio circle on the right.
 * Selected = brand border + selection haptic. `multiple` makes them checkboxes.
 */
export function ChoiceGrid<T extends string>({
  choices,
  selected,
  onToggle,
  multiple,
  layout = 'grid',
  height = 'regular',
}: {
  choices: Choice<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  layout?: 'grid' | 'rows';
  height?: keyof typeof HEIGHT;
}) {
  const fontScale = useFontScale();
  const oneColumn = layout === 'rows' || fontScale >= 1.35;
  const tile = (ch: Choice<T>) => {
    const props = { choice: ch, selected: selected.includes(ch.value), multiple, onPress: () => onToggle(ch.value) };
    return layout === 'rows' ? <RowTile key={ch.value} {...props} /> : <GridTile key={ch.value} {...props} minHeight={HEIGHT[height]} />;
  };
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} style={styles.column}>
      {oneColumn
        ? choices.map(tile)
        : pairs(choices).map(([a, b]) => (
            // Two equal columns: each tile is flex: 1 in its row, never sized to its label.
            // An odd last tile keeps the left column's width next to an empty spacer.
            <View key={a.value} style={styles.row2}>
              {tile(a)}
              {b ? tile(b) : <View style={styles.cell} />}
            </View>
          ))}
    </View>
  );
}

/** [a, b], [c, d], [e, undefined] */
export function pairs<T>(list: readonly T[]): Array<[T, T | undefined]> {
  const out: Array<[T, T | undefined]> = [];
  for (let i = 0; i < list.length; i += 2) out.push([list[i]!, list[i + 1]]);
  return out;
}

interface TileProps<T extends string> {
  choice: Choice<T>;
  selected: boolean;
  multiple?: boolean;
  onPress: () => void;
}

function tileA11y<T extends string>({ choice, selected, multiple }: TileProps<T>) {
  return {
    accessibilityRole: multiple ? ('checkbox' as const) : ('radio' as const),
    accessibilityState: multiple ? { checked: selected } : { selected },
    accessibilityLabel: choice.detail ? `${choice.label}. ${choice.detail}` : choice.label,
  };
}

function GridTile<T extends string>(p: TileProps<T> & { minHeight: number }) {
  const c = useColors();
  const a11y = tileA11y(p);
  return (
    <PressableScale
      haptic
      onPress={p.onPress}
      {...a11y}
      style={[
        styles.tile,
        styles.cell,
        { minHeight: p.minHeight, backgroundColor: c.surfaceRaised, borderColor: p.selected ? c.brand : 'transparent' },
      ]}>
      <View style={styles.tileTop}>
        {p.choice.icon ? <SymbolView name={p.choice.icon} size={26} tintColor={p.selected ? c.brand : c.inkMuted} /> : <View />}
        {p.selected ? <SymbolView name="checkmark.circle.fill" size={22} tintColor={c.brand} /> : null}
      </View>
      <Text variant="headline">{p.choice.label}</Text>
    </PressableScale>
  );
}

function RowTile<T extends string>(p: TileProps<T>) {
  const c = useColors();
  const a11y = tileA11y(p);
  return (
    <PressableScale
      haptic
      onPress={p.onPress}
      {...a11y}
      style={[styles.row, { backgroundColor: c.surfaceRaised, borderColor: p.selected ? c.brand : 'transparent' }]}>
      <View style={styles.rowText}>
        <Text variant="headline">{p.choice.label}</Text>
        {p.choice.detail ? <Text variant="label" tone="inkMuted">{p.choice.detail}</Text> : null}
      </View>
      <SymbolView
        name={p.selected ? 'checkmark.circle.fill' : 'circle'}
        size={24}
        tintColor={p.selected ? c.brand : c.line}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.s3 },
  row2: { flexDirection: 'row', gap: space.s3 },
  /** flexBasis 0 + grow 1: equal columns whatever the label length. */
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  // No fixed height anywhere: minHeight only, so Dynamic Type can grow the tiles.
  tile: { padding: space.s4, gap: space.s3, justifyContent: 'space-between', borderRadius: radius.lg, borderWidth: 2 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s4,
    paddingHorizontal: space.s4,
    paddingVertical: space.s4,
    minHeight: space.s12 + space.s6,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  rowText: { flex: 1, gap: 2 },
});
