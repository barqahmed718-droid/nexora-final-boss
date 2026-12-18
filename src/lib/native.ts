import { Capacitor } from '@capacitor/core';

export const isNative = (): boolean => Capacitor.isNativePlatform();

type AndroidBackHandler = () => boolean;
let backHandler: AndroidBackHandler | null = null;

/** Register what the Android hardware back button should do on the current screen. */
export function setAndroidBackHandler(handler: AndroidBackHandler | null): void {
  backHandler = handler;
}

function browserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Save a generated report (CSV or PDF).
 * In the browser it triggers a normal download. Inside the Android shell the
 * WebView cannot download blobs, so the file is written to app cache storage
 * and handed to the Android share sheet, where it can be saved to Downloads.
 */
export async function saveReportFile(blob: Blob, filename: string): Promise<void> {
  if (!isNative()) {
    browserDownload(blob, filename);
    return;
  }
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const data = await blobToBase64(blob);
  const written = await Filesystem.writeFile({
    path: filename,
    data,
    directory: Directory.Cache,
    recursive: true,
  });
  await Share.share({
    title: filename,
    text: filename,
    url: written.uri,
    dialogTitle: 'Save or share your report',
  });
}

/** Sync native status bar color and icon contrast with active dark/light theme. */
export async function syncNativeTheme(theme: 'dark' | 'light'): Promise<void> {
  if (!isNative()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#090306' : '#FAF6F7',
    });
  } catch {
    // status bar styling is cosmetic
  }
}

/** Status bar, splash screen and hardware back button. Does nothing on the web. */
export async function initNativeShell(): Promise<void> {
  if (!isNative()) return;

  await syncNativeTheme('dark');

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch {
    // splash may already be gone
  }

  try {
    const { App: CapacitorApp } = await import('@capacitor/app');
    await CapacitorApp.addListener('backButton', () => {
      if (backHandler && backHandler()) return;
      void CapacitorApp.minimizeApp().catch(() => CapacitorApp.exitApp());
    });
  } catch {
    // not running inside the Android shell
  }
}
