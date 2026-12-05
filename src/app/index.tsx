import { Redirect } from 'expo-router';
import { useStore } from '../lib/store';

export default function Index() {
  const { ready, state, mode, syncing } = useStore();
  if (!ready) return null;
  if (mode === 'none') return <Redirect href="/login" />;
  if (mode === 'user' && state.entries.length === 0 && !syncing && state.syncedAt) return <Redirect href="/bring-data" />;
  return <Redirect href="/home" />;
}
