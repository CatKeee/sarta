import { mount } from "@app/desktop-ui"
import type { DesktopBridge } from "@app/desktop-ui/bridge"

mount((window as unknown as { desktop: DesktopBridge }).desktop)
