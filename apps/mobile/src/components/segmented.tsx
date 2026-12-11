import { Host, Picker } from '@expo/ui';
import type { SegmentedProps } from './segmented.types';

/** Android and web: the universal picker. iOS uses the native segmented control (segmented.ios.tsx). */
export function Segmented<T extends string>({ value, onChange, options, accessibilityLabel }: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <Picker<T> selectedValue={value} onValueChange={onChange} accessibilityLabel={accessibilityLabel}>
        {options.map((o) => (
          <Picker.Item key={o.value} label={o.label} value={o.value} />
        ))}
      </Picker>
    </Host>
  );
}
