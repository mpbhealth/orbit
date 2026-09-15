export {
  DEFAULT_DOCK_LAYOUT,
  DOCK_ACTION_DEFS,
  DOCK_PREFS_UPDATED_EVENT,
  isDockLayout,
  notifyDockPrefsUpdated,
  overlayDockIcons,
  readStoredDockLayout,
  withDockActionIcon,
  writeStoredDockLayout,
  type DockActionDef,
} from "./actions";
export { persistUserDockLayout } from "./persist";
export {
  DOCK_ICONS,
  isDockIcon,
  resolveDockIcon,
  type DockIconName,
} from "./icons";
