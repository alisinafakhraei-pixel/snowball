import { useRouter } from 'expo-router';
import { importState } from '../../lib/importState';
import { millions } from '../../lib/numbers';
import { Button, Header, Notice, Row, Screen, T, Tile } from '../../ui/kit';

export default function Result() {
  const r = useRouter();
  const res = importState.getResult();
  if (!res) return <Screen><Header title="Result" /><Button label="Back to Import" onPress={() => r.replace('/import')} /></Screen>;
  return (
    <Screen>
      <Header title="Result" />
      <Tile tone="blue"><T muted>{res.fileName}</T><T v="key">{res.matched}</T><T v="row" muted>of {res.fileRows} rows are already in your sheet</T></Tile>
      {res.skipped ? <Notice tone="warning" title={`${res.skipped} file rows could not be read`} body="They were skipped. Check dates and amounts." /> : null}
      {res.findings.length === 0 ? <Tile tone="green"><T v="tile">Nothing missing</T><T muted>Every readable row in the file is in your sheet.</T></Tile> : (
        <Tile>
          <T v="tile">Missing from your sheet</T>
          <T v="row" muted>Flagged only. Your totals did not change.</T>
          {res.findings.map((f, i) => <Row key={i} left={f.row.item || 'Row'} sub={f.row.date} right={millions(f.row.amount)} />)}
        </Tile>
      )}
      <Button label="Back to Coach" onPress={() => r.replace('/coach')} />
    </Screen>
  );
}
