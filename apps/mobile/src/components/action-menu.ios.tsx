import { Button as SwiftButton, Divider as SwiftDivider, Host, Menu } from '@expo/ui/swift-ui';
import { frame, labelStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { space, useColors } from '@/theme';
import type { ActionMenuProps } from './action-menu.types';

/** iOS: a native menu behind an ellipsis button. Remove sits last, after a divider, in destructive red. */
export function ActionMenu({ label, actions, onRemove }: ActionMenuProps) {
  const c = useColors();
  return (
    <Host style={{ width: space.rowHeight, height: space.rowHeight }}>
      <Menu
        label={label}
        systemImage="ellipsis.circle"
        modifiers={[labelStyle('iconOnly'), tint(c.brand), frame({ width: space.rowHeight, height: space.rowHeight })]}>
        {actions.map((a) => (
          <SwiftButton key={a.key} label={a.label} systemImage={a.icon} onPress={a.run} />
        ))}
        {actions.length ? <SwiftDivider /> : null}
        <SwiftButton label="Remove" systemImage="trash" role="destructive" onPress={onRemove} />
      </Menu>
    </Host>
  );
}
