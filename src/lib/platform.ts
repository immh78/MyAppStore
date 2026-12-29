import type { Platform } from './types';

/** 화면에 표시하는 순서. */
export const PLATFORMS: Platform[] = ['android', 'windows'];

export const PLATFORM_INFO: Record<Platform, { name: string; file: string; extension: string; path: string }> = {
  android: { name: '안드로이드', file: 'APK', extension: '.apk', path: '/' },
  windows: { name: '윈도우', file: 'EXE', extension: '.exe', path: 'windows/' },
};
