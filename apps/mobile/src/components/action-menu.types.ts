export type MenuAction = { key: string; label: string; icon: 'arrow.up' | 'arrow.down' | 'camera' | 'trash'; run: () => void };

export interface ActionMenuProps {
  /** What the menu acts on, for VoiceOver ("Actions for Page 2"). */
  label: string;
  /** The item's name, appended to each button's label off iOS ("Remove, Page 2"). */
  title: string;
  actions: MenuAction[];
  onRemove: () => void;
}
