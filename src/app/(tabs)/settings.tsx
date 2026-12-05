import { useRouter } from 'expo-router';
import { Pressable, Switch, View } from 'react-native';
import { useStore } from '../../lib/store';
import { when } from '../../lib/useData';
import { Button, CalendarToggle, Header, Row, Screen, T, Tile } from '../../ui/kit';
import { useTheme } from '../../ui/theme';

function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}><T v="row">{label}</T>{hint ? <T v="meta" muted>{hint}</T> : null}</View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: t.accent, false: t.surfaceHover }} />
    </Pressable>
  );
}

export default function Settings() {
  const r = useRouter();
  const { state, update, sync, syncing, disconnect } = useStore();
  const sw = state.switches;
  return (
    <Screen>
      <Header title="Settings" back />
      <Tile>
        <T v="tile">Sheet</T>
        <Row left={state.sample ? 'Sample data' : state.sheetId ? 'Connected by public link' : 'Not connected'} sub={`Last synced ${when(state.syncedAt)}`} />
        <Button kind="secondary" label="Sync now" busy={syncing} disabled={!state.sheetId} onPress={async () => { const ok = await sync(); if (!ok) r.push('/sync-problem'); }} />
        <Button kind="secondary" label="Check data" onPress={() => r.push('/check-data')} />
        <Button kind="secondary" label={state.sheetId ? 'Change sheet' : 'Connect a sheet'} onPress={() => r.push('/connect')} />
      </Tile>
      <Tile><T v="tile">Calendar</T><CalendarToggle /></Tile>
      <Tile><T v="tile">Currency</T><T>Toman</T><T v="meta" muted>Snowball only shows Toman.</T></Tile>
      <Tile>
        <T v="tile">Analysis</T>
        <Toggle label="Monthly review" value={sw.review} onChange={(v) => update({ switches: { ...sw, review: v } })} />
        <Toggle label="Tips" value={sw.tips} onChange={(v) => update({ switches: { ...sw, tips: v } })} />
        <Toggle label="Monthly note" value={sw.note} onChange={(v) => update({ switches: { ...sw, note: v } })} />
        <Toggle label="Gemini review" hint="Off by default. Sends monthly totals by category, no item names or rows, to Google. Only turn on where Gemini is available to you." value={sw.gemini} onChange={(v) => update({ switches: { ...sw, gemini: v } })} />
        <T v="meta" muted>{sw.gemini ? 'Reviews use Gemini and fall back to simple rules if it fails.' : 'Reviews run on your device with simple rules. Nothing is sent to an AI service.'}</T>
      </Tile>
      <Button kind="secondary" label="Compare a file with your sheet" onPress={() => r.push('/import')} />
      <Button kind="danger" label="Disconnect and clear saved data" onPress={() => { disconnect(); r.replace('/connect'); }} />
      <T v="meta" muted>Snowball never changes your sheet.</T>
    </Screen>
  );
}
