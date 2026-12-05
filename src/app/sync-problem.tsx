import { useRouter } from 'expo-router';
import { toman } from '../lib/numbers';
import { ERROR_COPY } from '../lib/sync';
import { useStore } from '../lib/store';
import { sum } from '../lib/summary';
import { when } from '../lib/useData';
import { Button, Header, Notice, Screen, T, Tile } from '../ui/kit';

export default function SyncProblem() {
  const r = useRouter();
  const { state, sync, syncing } = useStore();
  const err = state.lastError;
  const has = state.entries.length > 0;
  return (
    <Screen>
      <Header title="Sync problem" />
      <Notice tone="danger" title={err ? ERROR_COPY[err] : 'Something went wrong.'} />
      {has ? <Tile tone="sand"><T muted>Last saved numbers</T><T>Total saved {toman(sum(state.entries.filter((e) => e.type === 'savings')))} Toman, from {when(state.syncedAt)}.</T></Tile> : null}
      <Button label="Try again" busy={syncing} onPress={async () => { if (await sync()) r.replace('/home'); }} />
      {err === 'unauthorized' ? <Button kind="secondary" label="Log in again" onPress={() => r.replace('/login')} /> : null}
      {has ? <Button kind="secondary" label="Use saved numbers" onPress={() => r.replace('/home')} /> : null}
    </Screen>
  );
}
