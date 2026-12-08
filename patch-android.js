// Apres "npx cap add android" : permissions, numero de version et signature de l'AAB.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'android');
const manifestP = path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml');
const gradleP = fs.existsSync(path.join(root, 'app', 'build.gradle')) ? path.join(root, 'app', 'build.gradle') : path.join(root, 'app', 'build.gradle.kts');
const VC = process.env.VERSION_CODE || '1', VN = process.env.VERSION_NAME || '1.0.0';

// 1) AndroidManifest : camera, micro (chat vocal / photos) ; non obligatoires pour l'installation
let m = fs.readFileSync(manifestP, 'utf8');
const perms = ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'];
let add = '';
perms.forEach(p => { if (!m.includes(p)) add += `    <uses-permission android:name="${p}" />\n`; });
['android.hardware.camera', 'android.hardware.microphone'].forEach(f => { if (!m.includes(f)) add += `    <uses-feature android:name="${f}" android:required="false" />\n`; });
if (add) m = m.replace(/<\/manifest>\s*$/, add + '</manifest>\n');
fs.writeFileSync(manifestP, m);

// 2) build.gradle : version + signature (Groovy)
if (gradleP.endsWith('.kts')) { console.error('build.gradle.kts non pris en charge par ce script'); process.exit(1); }
let g = fs.readFileSync(gradleP, 'utf8');
if (!/versionCode\s+\d+/.test(g)) { console.error('versionCode introuvable dans build.gradle'); process.exit(1); }
g = g.replace(/versionCode\s+\d+/, `versionCode ${VC}`).replace(/versionName\s+"[^"]*"/, `versionName "${VN}"`);
if (!g.includes('signingConfigs.release')) {
  const signing = `    signingConfigs {
        release {
            if (System.getenv("KEYSTORE_PATH")) {
                storeFile file(System.getenv("KEYSTORE_PATH"))
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEY_PASSWORD")
            }
        }
    }
`;
  if (!/\n\s*buildTypes\s*\{/.test(g)) { console.error('bloc buildTypes introuvable'); process.exit(1); }
  g = g.replace(/\n(\s*)buildTypes\s*\{/, (all, sp) => '\n' + signing + sp + 'buildTypes {');
  if (!/release\s*\{/.test(g.split('buildTypes')[1] || '')) { console.error('bloc release introuvable'); process.exit(1); }
  g = g.replace(/(buildTypes\s*\{[\s\S]*?release\s*\{)/, '$1\n            signingConfig signingConfigs.release');
}
fs.writeFileSync(gradleP, g);
console.log('patch-android OK : versionCode', VC, 'versionName', VN);
