import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.asistente.app',
  appName: 'Asistente',
  webDir: 'public',
  server: {
    url: 'https://asistente-self-omega.vercel.app',
    cleartext: true
  }
};

export default config;