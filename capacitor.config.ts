import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.musholamu.app',
  appName: 'Manajemen Musholamu',
  webDir: 'dist',
  android: {
    // Everything ships inside the APK; no remote content is loaded.
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      // edge-to-edge with correct env(safe-area-inset-*) values (Capacitor 8 core plugin)
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      launchShowDuration: 700,
      launchAutoHide: true,
      backgroundColor: '#0f3d24',
      showSpinner: false,
    },
  },
}

export default config
