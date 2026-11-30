import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { listenNotificationTaps } from './notify'

/** Ajustes solo para la app nativa (Android/iOS). En el navegador no hace nada. */
export function setupNative() {
  if (!Capacitor.isNativePlatform()) return
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {})
  listenNotificationTaps()
  const sync = () => {
    const dark = document.documentElement.style.colorScheme === 'dark'
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#FBF8F6'
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {})
    StatusBar.setBackgroundColor({ color: bg }).catch(() => {})
  }
  sync()
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
}
