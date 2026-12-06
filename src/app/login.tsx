import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../lib/store';
import { Button, Field, LinkText, Notice, Screen, T } from '../ui/kit';

export default function LogIn() {
  const r = useRouter();
  const { signIn, claimOwner } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showOwner, setShowOwner] = useState(false);
  const [code, setCode] = useState('');
  const go = async () => {
    if (!email.trim() || !password) return setErr('Enter your email and password.');
    setBusy(true); setErr(null);
    const res = await signIn(email, password);
    setBusy(false);
    if (res.error) return setErr(res.error);
    r.replace('/');
  };
  const owner = async () => {
    setBusy(true); setErr(null);
    const ok = await claimOwner(code);
    setBusy(false);
    if (!ok) return setErr('That admin password did not work.');
    r.replace('/');
  };
  return (
    <Screen>
      <T v="title" accessibilityRole="header">Log in</T>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={go} />
      {err ? <Notice tone="danger" title={err} /> : null}
      <Button label="Log in" onPress={go} busy={busy} />
      <View style={{ alignItems: 'flex-start' }}>
        <LinkText label="Create an account" onPress={() => r.push('/signup')} />
        <LinkText label={showOwner ? 'Hide admin access' : 'Admin access'} onPress={() => setShowOwner(!showOwner)} />
      </View>
      {showOwner ? (
        <>
          <Field label="Admin password" value={code} onChangeText={setCode} secureTextEntry onSubmitEditing={owner} />
          <Button kind="secondary" label="Use admin access" onPress={owner} busy={busy} />
        </>
      ) : null}
      <T v="meta" muted>Snowball never changes a Google Sheet.</T>
    </Screen>
  );
}
