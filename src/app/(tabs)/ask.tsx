import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askCoach, chatContext, type ChatMsg, type ProposedRow } from '../../lib/chat';
import { insertEntries } from '../../lib/db';
import { toman } from '../../lib/numbers';
import { useStore } from '../../lib/store';
import { T } from '../../ui/kit';
import { font, radius, size, useTheme } from '../../ui/theme';

const IDEAS = ['How can I save more next month?', 'Am I on track for my goal?', 'Why was July negative?', 'What should I change first?'];
// Kept outside the component so the chat survives switching tabs.
let history: ChatMsg[] = [];

export default function Ask() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const { state, month, mode, reloadData } = useStore();
  const [msgs, setMsgs] = useState<ChatMsg[]>(history);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<ProposedRow[] | null>(null);
  const canEdit = mode === 'user';
  const scroller = useRef<any>(null);
  const on = state.switches.gemini;

  const send = async (q: string) => {
    const v = q.trim();
    if (!v || busy || !on) return;
    const next: ChatMsg[] = [...msgs, { role: 'user', text: v }];
    history = next; setMsgs(next); setText(''); setBusy(true);
    const r = await askCoach(next, chatContext(state.entries, state.calendar, month, canEdit));
    const done: ChatMsg[] = [...next, { role: 'assistant', text: r.ok ? r.text : r.error }];
    history = done; setMsgs(done); setBusy(false);
    setProposal(r.ok && canEdit && r.actions.length ? r.actions : null);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
  };

  const confirm = async () => {
    if (!proposal) return;
    setBusy(true);
    const e = await insertEntries(proposal, 'chat');
    if (!e) await reloadData();
    const note: ChatMsg = { role: 'assistant', text: e ? 'I could not save those rows. Try again.' : `Added ${proposal.length} ${proposal.length === 1 ? 'row' : 'rows'} to your data.` };
    history = [...history, note]; setMsgs(history); setProposal(null); setBusy(false);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: ins.top + 48, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' }} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
        <T v="title" accessibilityRole="header">Ask</T>
        <T muted>{canEdit ? 'Ask for tips, or tell me to add something, like: add 2,000,000 spent on groceries yesterday.' : 'Ask for tips and tricks about your own numbers. Your data lives in your Google Sheet, so add new rows there.'}</T>
        {!on ? <View style={{ backgroundColor: t.warningSoft, borderRadius: radius.input, padding: 16 }}><T color={t.warning}>Turn on Gemini review in Settings to chat.</T></View> : null}
        {msgs.length === 0 && on ? (
          <View style={{ gap: 8 }}>
            {IDEAS.map((q) => (
              <Pressable key={q} accessibilityRole="button" onPress={() => send(q)} style={{ minHeight: 44, borderRadius: radius.pill, backgroundColor: t.surface, paddingHorizontal: 18, justifyContent: 'center' }}>
                <T v="row">{q}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        {msgs.map((m, i) => (
          <View key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: m.role === 'user' ? t.accent : t.surface, borderRadius: 20, padding: 14 }}>
            <T color={m.role === 'user' ? t.onPrimary : t.ink} selectable>{m.text}</T>
          </View>
        ))}
        {proposal ? (
          <View style={{ backgroundColor: t.surface, borderRadius: 20, padding: 16, gap: 8 }}>
            <T weight="medium">Add these to your data?</T>
            {proposal.map((p, i) => <T key={i} v="row">{p.date}, {p.type === 'savings' ? 'Saved' : 'Spent'} {toman(p.amount)}{p.item ? `, ${p.item}` : ''}{p.category ? `, ${p.category}` : ''}</T>)}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable accessibilityRole="button" onPress={confirm} disabled={busy} style={{ minHeight: 44, borderRadius: radius.pill, backgroundColor: t.primary, paddingHorizontal: 20, justifyContent: 'center' }}><T weight="medium" color={t.onPrimary}>Add</T></Pressable>
              <Pressable accessibilityRole="button" onPress={() => setProposal(null)} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: t.lineStrong, paddingHorizontal: 20, justifyContent: 'center' }}><T weight="medium">Cancel</T></Pressable>
            </View>
          </View>
        ) : null}
        {busy && !proposal ? <T muted>Thinking</T> : null}
        <View style={{ height: 120 }} />
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom, 12) + 84, alignItems: 'center', paddingHorizontal: 24 }}>
        <View style={{ flexDirection: 'row', gap: 8, width: '100%', maxWidth: 560, alignItems: 'center' }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={() => send(text)} editable={on} placeholder="Ask about your money" placeholderTextColor={t.inkMuted} returnKeyType="send"
            style={{ flex: 1, minHeight: 48, borderRadius: radius.pill, backgroundColor: t.surfaceRaised, borderWidth: 1, borderColor: t.lineStrong, paddingHorizontal: 18, color: t.ink, fontFamily: font.regular, fontSize: size.body }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={busy || !on || !text.trim()} onPress={() => send(text)}
            style={{ minHeight: 48, borderRadius: radius.pill, backgroundColor: t.primary, paddingHorizontal: 20, justifyContent: 'center', opacity: busy || !text.trim() ? 0.4 : 1 }}>
            <T weight="medium" color={t.onPrimary}>Send</T>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
