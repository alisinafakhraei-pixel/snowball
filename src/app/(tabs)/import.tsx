import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { importState } from '../../lib/importState';
import { Button, Header, Notice, Screen, T, Tile } from '../../ui/kit';

const MAX = 5 * 1024 * 1024;

export default function Import() {
  const r = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const pick = async () => {
    setErr(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '*/*'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    const name = a.name.toLowerCase();
    if (!/\.(csv|xlsx)$/.test(name)) return setErr('Unsupported file. Choose a CSV or Excel (.xlsx) file.');
    if ((a.size ?? 0) > MAX) return setErr('That file is too large. The limit is 5 MB.');
    importState.setPicked({ name: a.name, uri: a.uri, file: a.file, mime: a.mimeType });
    r.push('/analyzing');
  };
  return (
    <Screen>
      <Header title="Import" back />
      <T muted>Compare a file with your sheet. Missing rows are only flagged. Your totals never change.</T>
      {err ? <Notice tone="danger" title={err} /> : null}
      <Tile><T v="tile">CSV or Excel</T><T muted>Needs a date column and an amount column.</T><Button label="Choose a file" onPress={pick} /></Tile>
      <Tile><T v="tile">Google Sheet</T><T muted>Export it as CSV from Google Sheets, then choose the file above.</T></Tile>
      <Tile><T v="tile">PDF or photo</T><T muted>Not available. Reading them needs an AI service, which is off.</T></Tile>
      <T v="meta" muted>The file is read on your device and not stored.</T>
    </Screen>
  );
}
