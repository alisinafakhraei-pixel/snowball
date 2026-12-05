import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askCoach, chatContext, type ChatMsg } from '../../lib/chat';
import { useStore } from '../../lib/store';
import { T } from '../../ui/kit';
import { font, radius, size, useTheme } from '../../ui/theme';

const IDEAS = ['How can I save more next month?', 'Am I on track for my goal?', 'Why was July negative?', 'What should I change first?'];
// Kept outside the component so the chat survives switching tabs.
let history: ChatMsg[] = [];

export default function Ask() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const { state, month } = useStore();
  const [msgs, setMsgs] = useState<ChatMsg[]>(history);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef<any>(null);
  const on = state.switches.gemini;

  const send = async (q: string) => {
    const v = q.trim();
    if (!v || busy || !on) return;
    const next: ChatMsg[] = [...msgs, { role: 'user', text: v }];
    history = next; setMsgs(next); setText(''); setBusy(true);
    const r = await askCoach(next, chatContext(state.entries, state.calendar, month));
    const done: ChatMsg[] = [...next, { role: 'assistant', text: r.ok ? r.text : r.error }];
    history = done; setMsgs(done); setBusy(false);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: ins.top + 48, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' }} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
        <T v="title" accessibilityRole="header">Ask</T>
        <T muted>Ask for tips and tricks about your own numbers.</T>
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
        {busy ? <T muted>Thinking</T> : null}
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
