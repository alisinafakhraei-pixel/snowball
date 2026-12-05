import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { sampleEntries } from '../lib/sample';
import { extractSheetId } from '../lib/sheet';
import { ERROR_COPY } from '../lib/sync';
import { useStore } from '../lib/store';
import { Button, Field, LinkText, Notice, Screen, T, Tile } from '../ui/kit';

const STEPS = ['Open your sheet and tap Share.', 'Open General access.', 'Choose Anyone with the link, keep the role as Viewer.', 'Copy the link and paste it below.'];
const LINK_ERR = {
  empty: 'Paste your sheet link first.',
  not_url: 'That does not look like a link.',
  wrong_host: 'Only links that start with docs.google.com work.',
  no_id: 'That is not a Google Sheets link.',
} as const;

export default function Connect() {
  const r = useRouter();
  const { state, connect, syncing, useSample } = useStore();
  const [url, setUrl] = useState(state.sheetUrl ?? '');
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    const res = extractSheetId(url);
    if (!res.ok) return setErr(LINK_ERR[res.reason]);
    setErr(null);
    const ok = await connect(url.trim(), res.id, state.mapping);
    if (ok) r.replace('/check-data');
    else {
      // state.lastError is set by the store; read it back through the ref on next render
      r.replace('/sync-problem');
    }
  };
  return (
    <Screen>
      <T v="title" accessibilityRole="header">First, make your sheet public</T>
      <Tile>
        {STEPS.map((s, i) => <T key={s}>{i + 1}. {s}</T>)}
      </Tile>
      <Notice tone="warning" title="Anyone who has this link can see your savings and spending. Do not post or forward it." />
      <Field label="Sheet link" value={url} onChangeText={setUrl} placeholder="https://docs.google.com/spreadsheets/d/..." error={err ?? undefined} keyboardType="url" />
      <Button label="Connect sheet" onPress={go} busy={syncing} />
      <View style={{ alignItems: 'flex-start' }}>
        <LinkText label="Look around with sample data" onPress={() => { useSample(sampleEntries()); r.replace('/home'); }} />
      </View>
      <T v="meta" muted>Snowball never changes your sheet.</T>
      {state.lastError && !state.sheetId ? <Notice tone="danger" title={ERROR_COPY[state.lastError]} /> : null}
    </Screen>
  );
}
