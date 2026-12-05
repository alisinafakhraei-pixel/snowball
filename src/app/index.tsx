import { Redirect } from 'expo-router';
import { useStore } from '../lib/store';

export default function Index() {
  const { ready, state } = useStore();
  if (!ready) return null;
  const connected = !!state.sheetId || state.sample;
  return <Redirect href={connected ? '/home' : '/connect'} />;
}
