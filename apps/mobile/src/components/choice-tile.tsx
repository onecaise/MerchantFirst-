import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Omit for answers that are figures (price ranges): the label is then shown larger. */
  icon?: SymbolViewProps['name'];
  detail?: string;
}

/**
 * Large rounded answer tiles: 2 columns, or 1 when labels are long or Dynamic Type is large.
 * Selected = brand border + checkmark + selection haptic. `multiple` makes them checkboxes.
 */
export function ChoiceGrid<T extends string>({
  choices,
  selected,
  onToggle,
  multiple,
  columns = 2,
}: {
  choices: Choice<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  columns?: 1 | 2;
}) {
  const { fontScale } = useWindowDimensions();
  const oneColumn = columns === 1 || fontScale >= 1.35;
  return (
    <View
      accessibilityRole={multiple ? undefined : 'radiogroup'}
      style={[styles.grid, oneColumn && styles.column]}>
      {choices.map((ch) => (
        <ChoiceTile
          key={ch.value}
          choice={ch}
          selected={selected.includes(ch.value)}
          multiple={multiple}
          wide={oneColumn}
          onPress={() => onToggle(ch.value)}
        />
      ))}
    </View>
  );
}

function ChoiceTile<T extends string>({
  choice,
  selected,
  multiple,
  wide,
  onPress,
}: {
  choice: Choice<T>;
  selected: boolean;
  multiple?: boolean;
  wide: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const check = (
    <SymbolView
      name={selected ? 'checkmark.circle.fill' : 'circle'}
      size={24}
      tintColor={selected ? c.brand : c.line}
    />
  );
  return (
    <PressableScale
      haptic
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      accessibilityLabel={choice.detail ? `${choice.label}. ${choice.detail}` : choice.label}
      style={[
        wide ? styles.tileWide : styles.tile,
        { backgroundColor: c.surfaceRaised, borderColor: selected ? c.brand : 'transparent' },
      ]}>
      {wide ? (
        <>
          {choice.icon ? <SymbolView name={choice.icon} size={26} tintColor={selected ? c.brand : c.inkMuted} /> : null}
          <View style={styles.wideText}>
            <Text variant="headline">{choice.label}</Text>
            {choice.detail ? <Text variant="label" tone="inkMuted">{choice.detail}</Text> : null}
          </View>
          {check}
        </>
      ) : (
        <>
          <View style={styles.tileTop}>
            {choice.icon ? <SymbolView name={choice.icon} size={28} tintColor={selected ? c.brand : c.inkMuted} /> : <View />}
            {check}
          </View>
          <Text variant={choice.icon ? 'headline' : 'figureMd'}>{choice.label}</Text>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s3 },
  column: { flexDirection: 'column', flexWrap: 'nowrap' },
  // flexBasis just under half so two fit beside the gap; no fixed height so Dynamic Type can grow them.
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: space.s12 * 2,
    padding: space.s4,
    gap: space.s3,
    justifyContent: 'space-between',
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  tileWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s4,
    padding: space.s4,
    minHeight: space.s12 + space.s6,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  wideText: { flex: 1, gap: 2 },
});
