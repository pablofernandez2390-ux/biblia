// Lo ejecuta Capacitor solo, al sincronizar. Declara el servicio del narrador y sus permisos.
const fs = require('fs'), path = require('path');
const p = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(p)) {
  let s = fs.readFileSync(p, 'utf8');
  if (!s.includes('NarradorServicio')) {
    if (!s.includes('</application>') || !s.includes('</manifest>')) throw new Error('El manifiesto no tiene la forma esperada');
    s = s.replace('</application>', `
        <service android:name=".NarradorServicio" android:exported="false" android:foregroundServiceType="mediaPlayback" />
    </application>`);
    s = s.replace('</manifest>', `
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <queries>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
    </queries>
</manifest>`);
    fs.writeFileSync(p, s);
    console.log('Manifiesto: narrador en segundo plano y acceso a las voces del teléfono');
  }
}
