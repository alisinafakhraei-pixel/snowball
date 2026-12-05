import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { clearEntries } from '../../lib/db';
import { useStore } from '../../lib/store';
import { when } from '../../lib/useData';
import { Button, Header, Row, Screen, Segmented, T, Tile } from '../../ui/kit';
import { ACCENTS, useTheme, type AccentKey } from '../../ui/theme';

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
  const { state, update, sync, syncing, mode, session, signOut } = useStore();
  const sw = state.switches;
  const t = useTheme();
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <Screen>
      <Header title="Settings" />
      <Tile>
        <T v="tile">Appearance</T>
        <Segmented value={state.theme} onChange={(k) => update({ theme: k })} options={[{ key: 'dark', label: 'Dark' }, { key: 'light', label: 'Light' }, { key: 'system', label: 'System' }]} />
        <T v="row" muted>Accent colour</T>
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
          {(Object.keys(ACCENTS) as AccentKey[]).map((k) => {
            const on = state.accent === k;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${ACCENTS[k].label} accent`} accessibilityState={{ selected: on }} onPress={() => update({ accent: k })}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: state.theme === 'light' ? ACCENTS[k].light : ACCENTS[k].dark, borderWidth: on ? 3 : 0, borderColor: t.ink }} />
            );
          })}
        </View>
      </Tile>
      <Tile>
        <T v="tile">{mode === 'owner' ? 'Sheet' : 'Your data'}</T>
        <Row left={mode === 'owner' ? 'Your Google Sheet, read live' : 'Your saved copy'} sub={`Last updated ${when(state.syncedAt)}`} />
        {mode === 'user' && session?.user.email ? <Row left="Signed in as" right={session.user.email} /> : null}
        <Button kind="secondary" label="Sync now" busy={syncing} onPress={async () => { const ok = await sync(); if (!ok) r.push('/sync-problem'); }} />
        {mode === 'owner' ? <Button kind="secondary" label="Check data" onPress={() => r.push('/check-data')} /> : <Button kind="secondary" label="Bring in data again" onPress={() => r.push('/bring-data')} />}
      </Tile>
      <Tile><T v="tile">Currency</T><T>Toman</T><T v="meta" muted>Snowball only shows Toman.</T></Tile>
      <Tile>
        <T v="tile">Analysis</T>
        <Toggle label="Monthly review" value={sw.review} onChange={(v) => update({ switches: { ...sw, review: v } })} />
        <Toggle label="Tips" value={sw.tips} onChange={(v) => update({ switches: { ...sw, tips: v } })} />
        <Toggle label="Gemini review" hint="Totals by category, no item names or rows, go to Google. Falls back to simple rules if it fails." value={sw.gemini} onChange={(v) => update({ switches: { ...sw, gemini: v } })} />
        <Toggle label="Monthly note" value={sw.note} onChange={(v) => update({ switches: { ...sw, note: v } })} />
      </Tile>
      <Button kind="secondary" label="Compare a file with your sheet" onPress={() => r.push('/import')} />
      {mode === 'user' ? (
        <>
          {!confirmDelete ? <Button kind="secondary" label="Delete my saved data" onPress={() => setConfirmDelete(true)} /> : (
            <Tile tone="sand"><T>This deletes every row in your saved copy. Your original sheet or file is not touched.</T><Button kind="danger" label="Yes, delete my data" onPress={async () => { await clearEntries(); await sync(); setConfirmDelete(false); }} /><Button kind="secondary" label="Cancel" onPress={() => setConfirmDelete(false)} /></Tile>
          )}
          <Button kind="danger" label="Log out" onPress={async () => { await signOut(); r.replace('/login'); }} />
        </>
      ) : (
        <Button kind="danger" label="Remove owner access from this device" onPress={async () => { await signOut(); r.replace('/login'); }} />
      )}
      <T v="meta" muted>Snowball never changes your sheet.</T>
    </Screen>
  );
}
