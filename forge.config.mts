import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { PublisherGitHub } from '@electron-forge/publisher-github';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    // No extension: the packager adds .icns on macOS and .ico on Windows.
    // https://www.electronforge.io/guides/create-and-add-icons
    icon: './assets/icon',
    // Re-sign after packaging edits Info.plist; macOS silently refuses the
    // camera prompt for an app whose signature no longer matches.
    // https://www.electronforge.io/guides/code-signing/code-signing-macos
    // Signed with a self-signed certificate kept in the login keychain (and as
    // a secret in CI). Every build signed with it gets the same designated
    // requirement, so the macOS updater accepts the next version and the
    // camera, mic and screen recording grants carry over. An ad-hoc signature
    // ('-') changed it on every build. The certificate must never change:
    // installed apps reject updates signed with another one.
    // identityValidation is off because macOS does not trust a self-signed
    // certificate, so it is not listed as a valid identity.
    // Hardened Runtime is off because self-signed code has no Team ID, so
    // library validation would refuse to load Electron Framework. Use a
    // Developer ID identity with hardenedRuntime on (+ notarization) before
    // distributing to users outside the team.
    // https://developer.apple.com/documentation/technotes/tn3127-inside-code-signing-requirements
    osxSign: {
      identity:
        process.env.PAIRKIT_MACOS_BUILD_CHECK === 'true'
          ? '-'
          : 'PairKit Self-Signed',
      identityValidation: false,
      optionsForFile: () => ({ hardenedRuntime: false }),
    },
    // macOS shows these strings in the camera/mic consent prompt.
    // https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesaskformediaaccessmediatype-macos
    extendInfo: {
      NSCameraUsageDescription: 'PairKit uses the camera for video calls.',
      NSMicrophoneUsageDescription:
        'PairKit uses the microphone for video calls.',
      // Required on macOS 14.2+ for system audio in a screen share (the
      // CoreAudio tap). Without it the audio track arrives already ended.
      // https://www.electronjs.org/docs/latest/api/desktop-capturer#macos-versions-142-or-higher
      NSAudioCaptureUsageDescription:
        'PairKit shares your computer sound when you share your screen.',
    },
  },
  rebuildConfig: {},
  makers: [
    // Windows installer (Setup.exe). Builds only on Windows or Linux with
    // mono and wine, so it runs in CI (.github/workflows/windows.yml).
    // https://www.electronforge.io/config/makers/squirrel.windows
    new MakerSquirrel({ setupIcon: './assets/icon.ico' }),
    // Has no platform dependencies, so a Windows zip also builds on macOS.
    // https://www.electronforge.io/config/makers/zip
    new MakerZIP({}, ['darwin', 'win32']),
    new MakerRpm({ options: { icon: './assets/icon.png' } }),
    new MakerDeb({ options: { icon: './assets/icon.png' } }),
  ],
  // `npm run release` uploads the made files to the GitHub Release tagged
  // v<version> (made by release-please), where the app's updater finds them.
  // A missing Release is created as a draft, which the updater ignores.
  // https://www.electronforge.io/config/publishers/github
  publishers: [
    new PublisherGitHub({
      repository: { owner: 'Grit03', name: 'pairkit' },
    }),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.ts',
          config: 'vite.main.config.mts',
          target: 'main',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.mts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      // Off while builds are only ad-hoc signed: on macOS this fuse needs the
      // Keychain, which re-prompts for every new signature and blocks all of
      // the app's networking until answered. PairKit stores no cookies.
      // Turn back on together with Developer ID signing.
      // https://www.electronjs.org/docs/latest/tutorial/fuses#cookieencryption
      [FuseV1Options.EnableCookieEncryption]: false,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
