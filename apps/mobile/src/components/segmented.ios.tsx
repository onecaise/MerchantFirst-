import { Host, Picker, Text as SwiftText } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import type { SegmentedProps } from './segmented.types';

/** iOS: the native segmented control (design system: segmented control for 2–4 short options). */
export function Segmented<T extends string>({ value, onChange, options }: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <Picker<T> selection={value} onSelectionChange={onChange} modifiers={[pickerStyle('segmented')]}>
        {options.map((o) => (
          <SwiftText key={o.value} modifiers={[tag(o.value)]}>{o.label}</SwiftText>
        ))}
      </Picker>
    </Host>
  );
}
