import { StyleSheet, View } from 'react-native';

import { Body, Label } from './kit';
import { color, space } from './theme';

/** Pip, a little carry-on. Drawn with native views so it also works offline. */
export function Pip({ message, happy = false }: { message: string; happy?: boolean }) {
  return (
    <View style={styles.row}>
      <View accessible={false} style={styles.case}>
        <View style={styles.handle} />
        <View style={[styles.eye, { left: 10 }]} /><View style={[styles.eye, { right: 10 }]} />
        <View style={[styles.smile, happy && { backgroundColor: color.ink, height: 7 }]} />
        <View style={[styles.wheel, { left: 7 }]} /><View style={[styles.wheel, { right: 7 }]} />
        <View style={styles.tag} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Label style={{ color: '#923C20' }}>Pip · Your travel coach</Label>
        <Body>{message}</Body>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.lg, backgroundColor: '#FFEBD9', borderRadius: 18 },
  case: { width: 42, height: 40, marginVertical: 9, borderRadius: 10, borderWidth: 2, borderColor: color.ink, backgroundColor: '#FF9656' },
  handle: { position: 'absolute', top: -10, left: 10, width: 18, height: 9, borderWidth: 2, borderBottomWidth: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  eye: { position: 'absolute', top: 12, width: 4, height: 6, borderRadius: 2, backgroundColor: color.ink },
  smile: { position: 'absolute', top: 21, left: 14, width: 10, height: 5, borderWidth: 2, borderTopWidth: 0, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  tag: { position: 'absolute', top: -4, right: -4, width: 10, height: 14, borderRadius: 3, borderWidth: 1.5, borderColor: color.ink, backgroundColor: '#8FDEC8', transform: [{rotate:'-24deg'}] },
  wheel: { position: 'absolute', width: 6, height: 5, backgroundColor: color.ink, bottom: -6, borderRadius: 2 },
});
