/**
 * Ajusta o AndroidManifest.xml gerado pelo Capacitor adicionando as permissões
 * que o RigHub precisa: internet, gravação de áudio (Chat da Tropa) e câmera
 * (foto de perfil / anexos). Roda depois de `cap add android`.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const manifestPath = join(here, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');

const PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.CAMERA',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_VIDEO',
];

if (!existsSync(manifestPath)) {
  console.error(`[righub-android] AndroidManifest.xml não encontrado em ${manifestPath}`);
  process.exit(1);
}

let xml = readFileSync(manifestPath, 'utf8');

const missing = PERMISSIONS.filter((p) => !xml.includes(`android:name="${p}"`));
if (missing.length > 0) {
  const block = missing.map((p) => `    <uses-permission android:name="${p}" />`).join('\n');
  if (xml.includes('<application')) {
    xml = xml.replace('<application', `${block}\n\n    <application`);
  } else {
    console.warn('[righub-android] tag <application> não encontrada — permissões não inseridas.');
  }
  writeFileSync(manifestPath, xml);
  console.log(`[righub-android] permissões adicionadas: ${missing.join(', ')}`);
} else {
  console.log('[righub-android] manifest já contém as permissões necessárias.');
}
