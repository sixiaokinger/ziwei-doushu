'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, loadSettings, subscribeSettings } from './store';
export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => {
      setSettings(loadSettings());
      setReady(true);
    };
    read();
    return subscribeSettings(read);
  }, []);
  return { settings, ready };
}
