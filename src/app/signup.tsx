import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../lib/store';
import { Button, Field, LinkText, Notice, Screen, T } from '../ui/kit';

export default function SignUp() {
  const r = useRouter();
  const { signUp } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setNote(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Enter a valid email.');
    if (password.length < 8) return setErr('Use at least 8 characters for the password.');
    setBusy(true); setErr(null);
    const res = await signUp(email, password);
    setBusy(false);
    if (res.error) return setErr(res.error);
    if (res.needsConfirm) return setNote('Check your email and tap the link to confirm, then log in.');
    r.replace('/');
  };
  return (
    <Screen>
      <T v="title" accessibilityRole="header">Create an account</T>
      <T muted>You give Snowball your data once. It keeps your own copy, and only you can see it.</T>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Field label="Password, 8 or more characters" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" onSubmitEditing={go} />
      {err ? <Notice tone="danger" title={err} /> : null}
      {note ? <Notice tone="accent" title={note} /> : null}
      <Button label="Sign up" onPress={go} busy={busy} />
      <View style={{ alignItems: 'flex-start' }}><LinkText label="I already have an account" onPress={() => r.replace('/login')} /></View>
    </Screen>
  );
}
