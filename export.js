/* Everything that leaves the engine: the web page, the website, the desktop app, the Android app and the iPhone app.
   createExports({ project(), html(head), icon(size, how), zip(files), esc }) */
function createExports(o) {
  const crlf = t => t.replace(/\r?\n/g, '\r\n'), P = () => o.project(), json = v => JSON.stringify(v, null, 2) + '\n';
  const plain = () => (P().name.normalize('NFKD').replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, ' ') || 'My Game').slice(0, 40), slug = () => plain().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-game';
  const appId = () => 'com.mygame.' + (slug().replace(/[^a-z0-9]/g, '').replace(/^[0-9]+/, '') || 'my') + 'app', ver = () => P().app.ver, title = t => t + '\n' + '='.repeat(t.length) + '\n\n', wide = () => P().view.w >= P().view.h;
  const color = '#142a2a';

  /* ---- a website: also for itch.io, and it can be installed on phones ---- */
  async function website() {
    const head = `<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="${color}"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black">\n<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));<\/script>`;
    const sw = `/* Keeps a copy of the game, so that it also starts without internet. A new upload replaces the copy. */
const KEEP = 'game-${slug()}-${Date.now()}', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(KEEP).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('game-${slug()}-') && k !== KEEP).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(KEEP).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))); });
`;
    return o.zip([['index.html', o.html(head)], ['manifest.webmanifest', json({ name: P().name, short_name: P().name.slice(0, 12), start_url: './', scope: './', display: 'fullscreen', orientation: wide() ? 'landscape' : 'portrait', background_color: '#000000', theme_color: color, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512-round.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] })], ['sw.js', sw], ['icon-192.png', await o.icon(192)], ['icon-512.png', await o.icon(512)], ['icon-512-round.png', await o.icon(512, 'safe')], ['READ ME.txt', crlf(title(P().name + ': your game as a website') + `ITCH.IO
  1. Make a free account on https://itch.io and choose "Upload new project".
  2. At "Kind of project" choose HTML.
  3. Upload this whole .zip file, without unpacking it.
  4. Tick "This file will be played in the browser".
  5. Set the size to ${P().view.w} x ${P().view.h}, tick "Fullscreen button" and save.

YOUR OWN WEBSITE
  Unpack the zip and upload all the files into one folder. They belong together.

INSTALL IT ON A PHONE
  Works when the game is on its own web address that starts with https
  (not inside itch.io). Open the address on the phone:
  Android, Chrome:  menu, then "Install app" or "Add to Home screen"
  iPhone, Safari:   Share, then "Add to Home Screen"
  After the first time it also starts without internet.
`)]]);
  }

  /* ---- Windows, Mac and Linux, with Electron ---- */
  const flow = (steps) => `# Lets GitHub make the app for you, for free, on its own computers.
name: Make my game
on: [push, workflow_dispatch]
permissions:
  contents: read
jobs:
${steps}`;
  async function desktop() {
    const d = slug() + '-desktop/', W = Math.min(1600, Math.max(480, P().view.w)), H = Math.round(W * P().view.h / P().view.w);
    const pack = { name: slug(), productName: plain(), version: ver(), private: true, description: plain(), author: 'Me', main: 'main.js', scripts: { start: 'electron .', app: 'electron-builder --publish never' }, devDependencies: { electron: '45.8.2', 'electron-builder': '26.18.0' }, build: { appId: appId(), publish: null, files: ['main.js', 'game/**'], directories: { output: 'finished' }, artifactName: '${productName}-${version}-${os}-${arch}.${ext}', win: { target: ['portable', 'nsis'] }, mac: { target: ['dmg', 'zip'], category: 'public.app-category.games' }, linux: { target: ['AppImage'], category: 'Game' }, portable: { artifactName: '${productName}-${version}-play.${ext}' }, nsis: { oneClick: false, allowToChangeInstallationDirectory: true, artifactName: '${productName}-${version}-setup.${ext}' } } };
    const main = `/* The window around your game. */
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
function open() {
  const w = new BrowserWindow({ width: ${W}, height: ${H}, useContentSize: true, backgroundColor: '#000000', title: ${JSON.stringify(P().name)}, icon: __dirname + '/game/icon.png' });
  /* controllers, MIDI, USB devices, boards and the microphone; the player chooses the device in a list */
  const s = w.webContents.session, may = ['midi', 'midiSysex', 'hid', 'serial', 'media', 'pointerLock', 'fullscreen', 'sensors', 'clipboard-sanitized-write', 'screen-wake-lock'];
  s.setPermissionRequestHandler((c, what, ok) => ok(may.includes(what))); s.setPermissionCheckHandler((c, what) => may.includes(what)); s.setDevicePermissionHandler(() => true);
  const choose = (names, done) => { if (!names.length) { dialog.showMessageBox(w, { message: 'No device found. Plug it in and try again.' }); return done(-1); } dialog.showMessageBox(w, { message: 'Which device?', buttons: [...names.slice(0, 12), 'Cancel'], cancelId: Math.min(names.length, 12) }).then(r => done(r.response < Math.min(names.length, 12) ? r.response : -1)); };
  s.on('select-hid-device', (e, d, ok) => { e.preventDefault(); choose(d.deviceList.map(k => k.name || 'USB device'), i => ok(i < 0 ? null : d.deviceList[i].deviceId)); });
  s.on('select-serial-port', (e, l, c, ok) => { e.preventDefault(); choose(l.map(k => k.displayName || k.portName), i => ok(i < 0 ? '' : l[i].portId)); });
  w.loadFile('game/index.html');
  /* F11 switches full screen */
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  /* web links open in the normal browser, never inside the game window */
  const out = u => { if (/^https?:/i.test(u)) shell.openExternal(u); };
  w.webContents.setWindowOpenHandler(({ url }) => { out(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, u) => { if (u.split(/[?#]/)[0] !== w.webContents.getURL().split(/[?#]/)[0]) { e.preventDefault(); out(u); } });
}
if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
app.whenReady().then(() => { open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); }); });
app.on('window-all-closed', () => app.quit());
`;
    const bat = `@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. Get it from https://nodejs.org , the version marked LTS.
  echo Then double-click this file again.
  pause
  exit /b
)
echo Step 1 of 2: getting the tools. The first time this takes a few minutes.
call npm install
if errorlevel 1 goto bad
echo Step 2 of 2: making the app.
call npm run app
if errorlevel 1 goto bad
echo.
echo Done. Your game is in the folder "finished".
start "" finished
pause
exit /b
:bad
echo.
echo Something went wrong. The red text above says what.
pause
`;
    const quick = `@echo off
rem Opens the game in its own window, with Microsoft Edge. Nothing to install.
start "" msedge --app="file:///%~dp0game/index.html"
if errorlevel 1 start "" "%~dp0game\\index.html"
`;
    const sh = `#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Node.js is not installed yet. Get it from https://nodejs.org , the version marked LTS."; exit 1; }
npm install && npm run app && echo "Done. Your game is in the folder: finished"
`;
    const yml = flow(`  app:
    strategy:
      fail-fast: false
      matrix:
        os: [windows-latest, macos-latest, ubuntu-latest]
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install
      - run: npm run app
        env:
          CSC_IDENTITY_AUTO_DISCOVERY: "false"
      - uses: actions/upload-artifact@v4
        with:
          name: \${{ matrix.os }}
          path: |
            finished/*.exe
            finished/*.dmg
            finished/*.zip
            finished/*.AppImage
`);
    return o.zip([[d + 'READ ME FIRST.txt', crlf(title(P().name + ': your game as a desktop app') + `First unpack this zip: right-click it and choose "Extract all".

JUST PLAY IT ON WINDOWS
  Double-click "Play on Windows.bat". The game opens in its own window.
  Nothing to install. This is not an .exe yet.

MAKE A REAL APP, WAY 1: ON YOUR OWN COMPUTER
  1. Install Node.js from https://nodejs.org (the version marked LTS).
  2. Windows:  double-click "Make the app (Windows).bat"
     Mac or Linux:  open a terminal in this folder and type
                    sh make-the-app.sh
  3. Wait. The first time takes a few minutes.
  Your app is then in the folder "finished".
  You get the kind that fits your computer: on Windows an .exe,
  on a Mac a .dmg, on Linux an .AppImage.
  Windows gives you two: "play" starts the game directly, and "setup"
  installs it with a Start menu entry.

` + cloud('all three at once: Windows, Mac and Linux') + `
GOOD TO KNOW
  - Windows may say "Windows protected your PC", because the app is not
    signed. Players click "More info", then "Run anyway".
  - A Mac blocks unsigned apps at first. The player opens System Settings,
    Privacy & Security, and clicks "Open Anyway". Getting rid of these
    warnings needs a paid certificate.
  - F11 switches full screen.
`)], [d + 'Play on Windows.bat', crlf(quick)], [d + 'Make the app (Windows).bat', crlf(bat)], [d + 'make-the-app.sh', sh, true], [d + 'package.json', json(pack)], [d + 'main.js', main], [d + 'game/index.html', o.html('')], [d + 'game/icon.png', await o.icon(256)], [d + 'build/icon.png', await o.icon(1024)], [d + '.github/workflows/make-my-game.yml', yml], [d + '.gitignore', 'node_modules/\nfinished/\n']]);
  }
  const cloud = what => `WAY 2: LET GITHUB MAKE IT, WITHOUT INSTALLING ANYTHING
  You get ${what}.
  1. Make a free account on https://github.com and a new repository.
  2. On its page click "uploading an existing file". Drag in everything that
     is inside this folder, also the folder ".github". Click "Commit changes".
     (On a Mac, press Cmd + Shift + . to see the folder ".github".)
  3. Open the tab "Actions" and wait for the green check mark.
  4. Click the finished run. Your files are at the bottom, under "Artifacts".
`;

  /* ---- Android, with Capacitor ---- */
  async function android() {
    const d = slug() + '-android/', files = [], sizes = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    for (const k in sizes) { files.push([d + `icons/mipmap-${k}/ic_launcher.png`, await o.icon(48 * sizes[k])], [d + `icons/mipmap-${k}/ic_launcher_round.png`, await o.icon(48 * sizes[k], 'round')], [d + `icons/mipmap-${k}/ic_launcher_foreground.png`, await o.icon(108 * sizes[k], 'front')]); }
    const [a, b, c] = ver().split('.').map(Number), code = a * 10000 + b * 100 + c;
    const setup = `/* Makes the Android project, and puts your icon, version and screen direction into it. */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process'), run = c => execSync(c, { stdio: 'inherit', cwd: __dirname });
process.chdir(__dirname);
if (!fs.existsSync('android')) run('npx cap add android'); else run('npx cap sync android');
const res = 'android/app/src/main/res', edit = (f, go) => { const was = fs.readFileSync(f, 'utf8'), now = go(was); if (now !== was) fs.writeFileSync(f, now); };
for (const d of fs.readdirSync('icons')) { fs.mkdirSync(path.join(res, d), { recursive: true }); for (const f of fs.readdirSync(path.join('icons', d))) fs.copyFileSync(path.join('icons', d, f), path.join(res, d, f)); }
edit(res + '/values/ic_launcher_background.xml', t => t.replace(/#[0-9A-Fa-f]{6,8}/, '${color}'));
edit('android/app/build.gradle', t => t.replace(/versionCode \\d+/, 'versionCode ${code}').replace(/versionName "[^"]*"/, 'versionName "${ver()}"'));
edit('android/app/src/main/AndroidManifest.xml', t => t.includes('screenOrientation') ? t : t.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\\n            android:screenOrientation="${wide() ? 'sensorLandscape' : 'sensorPortrait'}"'));
edit(res + '/values/styles.xml', t => t.includes('windowFullscreen') ? t : t.replace(/(<style name="AppTheme.NoActionBar(?:Launch)?"[^>]*>)/g, '$1\\n        <item name="android:windowFullscreen">true</item>'));
console.log('\\nThe Android project is ready.');
`;
    const yml = flow(`  apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - run: npm install
      - run: node setup.js
      - run: chmod +x gradlew && ./gradlew assembleDebug
        working-directory: android
      - uses: actions/upload-artifact@v4
        with:
          name: android-app
          path: android/app/build/outputs/apk/debug/app-debug.apk
`);
    return o.zip([[d + 'READ ME FIRST.txt', crlf(title(P().name + ': your game as an Android app') + `First unpack this zip: right-click it and choose "Extract all".

` + cloud('an .apk file for Android phones').replace('WAY 2: LET GITHUB MAKE IT, WITHOUT INSTALLING ANYTHING', 'WAY 1, THE EASY ONE: LET GITHUB MAKE THE APP') + `  5. Unpack the download and send the .apk file to your phone. Open it there.
     Android asks if this source is allowed: say yes for this one time.

WAY 2: ON YOUR OWN COMPUTER, WITH ANDROID STUDIO
  1. Install Node.js from https://nodejs.org (the version marked LTS), and
     Android Studio from https://developer.android.com/studio
  2. Windows:  double-click "Open in Android Studio (Windows).bat"
     Mac or Linux:  open a terminal in this folder and type
                    sh open-in-android-studio.sh
  3. In Android Studio wait until it is done loading, plug in your phone or
     choose a virtual one, and press the green Play button.

GOOD TO KNOW
  - This makes a test version, for you and your friends. The Google Play
    store needs a paid developer account and a signed app: in Android Studio
    use Build, "Generate Signed App Bundle".
  - For iPhones choose "iPhone and iPad" in the export screen.
  - A new version of the game: raise the version number in the export
    screen, export again and replace the files.
`)], [d + 'package.json', json({ name: slug(), version: ver(), private: true, scripts: { setup: 'node setup.js', studio: 'node setup.js && npx cap open android' }, dependencies: { '@capacitor/android': '7.6.11', '@capacitor/cli': '7.6.11', '@capacitor/core': '7.6.11' } })], [d + 'capacitor.config.json', json({ appId: appId(), appName: P().name, webDir: 'www', backgroundColor: '#000000' })], [d + 'setup.js', setup], [d + 'www/index.html', o.html('')], ...files, [d + 'Open in Android Studio (Windows).bat', crlf(`@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. Get it from https://nodejs.org , the version marked LTS.
  pause
  exit /b
)
call npm install
if errorlevel 1 goto bad
call npm run studio
if errorlevel 1 goto bad
pause
exit /b
:bad
echo.
echo Something went wrong. The text above says what.
pause
`)], [d + 'open-in-android-studio.sh', `#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Node.js is not installed yet. Get it from https://nodejs.org , the version marked LTS."; exit 1; }
npm install && npm run studio
`, true], [d + '.github/workflows/make-my-game.yml', yml], [d + '.gitignore', 'node_modules/\nandroid/\n']]);
  }

  /* ---- iPhone and iPad, with Capacitor. The last part needs Xcode, which only runs on a Mac; GitHub has Macs too ---- */
  async function ios() {
    const d = slug() + '-iphone/', [a, b, c] = ver().split('.').map(Number), code = a * 10000 + b * 100 + c;
    const setup = `/* Makes the Xcode project, and puts your icon, version and screen direction into it. */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process'), run = c => execSync(c, { stdio: 'inherit', cwd: __dirname });
process.chdir(__dirname);
const app = 'ios/App/App', proj = 'ios/App/App.xcodeproj', pics = app + '/Assets.xcassets';
/* "add" ends with a message about a Podfile. That is fine: this project does not use one, and "sync" finishes the work. */
if (!fs.existsSync('ios')) { try { execSync('npx cap add ios --packagemanager SPM', { cwd: __dirname, stdio: 'pipe' }); } catch (e) { if (!fs.existsSync('ios/App/CapApp-SPM/Package.swift')) { console.error(String(e.stdout || '') + String(e.stderr || '')); process.exit(1); } } }
run('npx cap sync ios');
const edit = (f, go) => { const was = fs.readFileSync(f, 'utf8'), now = go(was); if (now !== was) fs.writeFileSync(f, now); };
/* Apple refuses an icon that could be see-through, so that part is taken out of the picture */
const solid = f => { const z = require('zlib'), b = fs.readFileSync(f); let p = 8, W = 0, H = 0, T = 0; const d = []; while (p < b.length) { const n = b.readUInt32BE(p), k = b.toString('latin1', p + 4, p + 8); if (k === 'IHDR') { W = b.readUInt32BE(p + 8); H = b.readUInt32BE(p + 12); T = b[p + 17]; } else if (k === 'IDAT') d.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; } if (T !== 6) return b;
  const s = z.inflateSync(Buffer.concat(d)), L = W * 4, o = Buffer.alloc((W * 3 + 1) * H), c = Buffer.alloc(L * H); for (let y = 0; y < H; y++) { const f1 = s[y * (L + 1)]; for (let x = 0; x < L; x++) { const v = s[y * (L + 1) + 1 + x], A = x > 3 ? c[y * L + x - 4] : 0, B = y ? c[(y - 1) * L + x] : 0, C = x > 3 && y ? c[(y - 1) * L + x - 4] : 0, q = A + B - C, a = Math.abs(q - A), e = Math.abs(q - B), g = Math.abs(q - C); c[y * L + x] = v + (f1 === 1 ? A : f1 === 2 ? B : f1 === 3 ? A + B >> 1 : f1 === 4 ? a <= e && a <= g ? A : e <= g ? B : C : 0); } for (let x = 0; x < W; x++) c.copy(o, y * (W * 3 + 1) + 1 + x * 3, y * L + x * 4, y * L + x * 4 + 3); }
  const crc = u => { let r = -1; for (const v of u) { r ^= v; for (let k = 0; k < 8; k++) r = r >>> 1 ^ (r & 1 ? 0xEDB88320 : 0); } return (r ^ -1) >>> 0; }, part = (k, v) => { const u = Buffer.concat([Buffer.from(k), v]), n = Buffer.alloc(4), r = Buffer.alloc(4); n.writeUInt32BE(v.length); r.writeUInt32BE(crc(u)); return Buffer.concat([n, u, r]); }, h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2; return Buffer.concat([b.subarray(0, 8), part('IHDR', h), part('IDAT', z.deflateSync(o)), part('IEND', Buffer.alloc(0))]); };
fs.writeFileSync(pics + '/AppIcon.appiconset/AppIcon-512@2x.png', solid('icons/icon.png'));
for (const n of ['', '-1', '-2']) fs.copyFileSync('icons/start.png', pics + '/Splash.imageset/splash-2732x2732' + n + '.png');
edit(proj + '/project.pbxproj', t => t.replace(/MARKETING_VERSION = [^;]+;/g, 'MARKETING_VERSION = ${ver()};').replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, 'CURRENT_PROJECT_VERSION = ${code};'));
const list = (k, l) => '\\t<key>' + k + '</key>\\n\\t<array>\\n' + l.map(v => '\\t\\t<string>UIInterfaceOrientation' + v + '</string>\\n').join('') + '\\t</array>\\n', say = (k, v) => '\\t<key>' + k + '</key>\\n\\t<string>' + v + '</string>\\n', yes = k => '\\t<key>' + k + '</key>\\n\\t<true/>\\n', way = ${JSON.stringify(wide() ? ['LandscapeLeft', 'LandscapeRight'] : ['Portrait', 'PortraitUpsideDown'])};
edit(app + '/Info.plist', t => t.includes('NSMicrophoneUsageDescription') ? t : t
  .replace(/\\s*<key>UISupportedInterfaceOrientations(~ipad)?<\\/key>\\s*<array>[\\s\\S]*?<\\/array>/g, '')
  .replace(/<\\/dict>\\s*<\\/plist>\\s*$/, list('UISupportedInterfaceOrientations', way.filter(v => v !== 'PortraitUpsideDown')) + list('UISupportedInterfaceOrientations~ipad', way) + yes('UIRequiresFullScreen') + yes('UIStatusBarHidden')
    + say('NSMicrophoneUsageDescription', 'The game can listen to the microphone.') + say('NSCameraUsageDescription', 'The game can show the camera.') + say('NSLocationWhenInUseUsageDescription', 'The game can use the place where you are.') + say('NSMotionUsageDescription', 'The game can be steered by tilting.') + say('NSSpeechRecognitionUsageDescription', 'The game can react to words you say.')
    + '\\t<key>ITSAppUsesNonExemptEncryption</key>\\n\\t<false/>\\n</dict>\\n</plist>\\n'));
/* tells Xcode what to build */
const ref = '<BuildableReference BuildableIdentifier = "primary" BlueprintIdentifier = "504EC3031FED79650016851F" BuildableName = "App.app" BlueprintName = "App" ReferencedContainer = "container:App.xcodeproj"></BuildableReference>';
if (!fs.readFileSync(proj + '/project.pbxproj', 'utf8').includes('504EC3031FED79650016851F')) throw new Error('This kit does not fit the installed version of Capacitor.');
fs.mkdirSync(proj + '/xcshareddata/xcschemes', { recursive: true });
fs.writeFileSync(proj + '/xcshareddata/xcschemes/App.xcscheme', '<?xml version="1.0" encoding="UTF-8"?>\\n<Scheme LastUpgradeVersion = "1500" version = "1.7">\\n<BuildAction parallelizeBuildables = "YES" buildImplicitDependencies = "YES"><BuildActionEntries><BuildActionEntry buildForTesting = "YES" buildForRunning = "YES" buildForProfiling = "YES" buildForArchiving = "YES" buildForAnalyzing = "YES">' + ref + '</BuildActionEntry></BuildActionEntries></BuildAction>\\n<LaunchAction buildConfiguration = "Debug" selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle = "0" useCustomWorkingDirectory = "NO" ignoresPersistentStateOnLaunch = "NO" debugDocumentVersioning = "YES" allowLocationSimulation = "YES"><BuildableProductRunnable runnableDebuggingMode = "0">' + ref + '</BuildableProductRunnable></LaunchAction>\\n<ArchiveAction buildConfiguration = "Release" revealArchiveInOrganizer = "YES"></ArchiveAction>\\n</Scheme>\\n');
console.log('\\nThe iPhone project is ready.');
`;
    const yml = flow(`  ipa:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install
      - run: node setup.js
      - name: Build the app, not signed yet
        run: xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build
      - name: Pack it as an .ipa file
        run: |
          mkdir Payload
          cp -R build/Build/Products/Release-iphoneos/App.app Payload/
          zip -qry ${slug()}.ipa Payload
      - uses: actions/upload-artifact@v4
        with:
          name: iphone-app
          path: ${slug()}.ipa
`);
    return o.zip([[d + 'READ ME FIRST.txt', crlf(title(P().name + ': your game on iPhone and iPad') + `First unpack this zip.

Apple is strict about apps. Every app must be signed with an Apple Account,
and only a Mac can make one. So there are three ways. The first is the easiest.

WAY 1, THE EASY ONE: NO APP AT ALL
  1. In the export screen of the engine choose "Website" instead.
  2. Put it online on an address that starts with https, such as a free
     GitHub Pages site.
  3. Open that address in Safari on the iPhone. Press Share, then
     "Add to Home Screen".
  Your game gets its own icon, fills the screen and starts without internet.
  It costs nothing and never runs out.

WAY 2: WITH A MAC
  1. Install Xcode from the App Store of the Mac, and Node.js from
     https://nodejs.org (the version marked LTS).
  2. Open a terminal in this folder and type
       sh open-in-xcode.sh
  3. In Xcode click "App" at the top left, then "Signing & Capabilities".
     At "Team" add your Apple Account. A free one works.
     If Xcode says the name is taken, change "Bundle Identifier" a little.
  4. Connect the iPhone with a cable, choose it at the top, and press Play.
  5. On the iPhone you may have to turn on Developer Mode, and trust yourself
     under Settings, General, VPN & Device Management.
  With a free Apple Account the app stops opening after 7 days. Press Play in
  Xcode again to renew it.

WAY 3: WITHOUT A MAC, GITHUB MAKES THE APP FILE
  1. Make a free account on https://github.com and a new PUBLIC repository.
     Everyone can see what is in it. A private one works too, but Macs use up
     its free minutes quickly.
  2. On its page click "uploading an existing file". Drag in everything that
     is inside this folder, also the folder ".github". Click "Commit changes".
  3. Open the tab "Actions" and wait for the green check mark.
  4. Click the finished run. "iphone-app" is at the bottom, under "Artifacts".
  You now have an .ipa file that is not signed. An iPhone refuses it until it
  is signed with an Apple Account. Tools such as Sideloadly do that on
  Windows. They are not made by Apple and ask for your Apple Account, so use
  a separate account for this, not your main one. The 7 days count here too.

GOOD TO KNOW
  - The App Store and TestFlight need the paid Apple Developer Program,
    99 US dollars a year.
  - The app needs iOS 14 or newer.
  - MIDI, USB devices and Arduino boards do not work on iPhones, because
    Apple does not allow them in web views. Controllers over Bluetooth do.
  - A new version of the game: raise the version number in the export
    screen, export again and replace the files.
`)], [d + 'package.json', json({ name: slug(), version: ver(), private: true, scripts: { setup: 'node setup.js', xcode: 'node setup.js && npx cap open ios' }, dependencies: { '@capacitor/ios': '7.6.11', '@capacitor/cli': '7.6.11', '@capacitor/core': '7.6.11' } })], [d + 'capacitor.config.json', json({ appId: appId(), appName: P().name, webDir: 'www', backgroundColor: '#000000', ios: { contentInset: 'never', scrollEnabled: false } })], [d + 'setup.js', setup], [d + 'www/index.html', o.html('')], [d + 'icons/icon.png', await o.icon(1024)], [d + 'icons/start.png', await o.icon(1366, 'start')], [d + 'open-in-xcode.sh', `#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Node.js is not installed yet. Get it from https://nodejs.org , the version marked LTS."; exit 1; }
npm install && npm run xcode
`, true], [d + '.github/workflows/make-my-game.yml', yml], [d + '.gitignore', 'node_modules/\nios/\nbuild/\nPayload/\n']]);
  }
  return { website, desktop, android, ios, slug, appId };
}
