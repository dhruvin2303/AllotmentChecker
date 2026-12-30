import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Badge, type BadgeTone } from './Badge';
import { useAppTheme } from '@/src/context/ThemeContext';
import { fetchUpstoxOrders, OrderError, type OrderOutcome } from '@/src/services/upstox';

const labels: Record<OrderOutcome, [string, BadgeTone]> = {
  allotted: ['Allotted', 'success'],
  not_allotted: ['Not allotted', 'danger'],
  pending: ['Pending', 'warning'],
  cancelled: ['Cancelled', 'neutral'],
  rejected: ['Rejected', 'danger'],
  unconfirmed: ['Unconfirmed', 'neutral'],
};

type Page = Awaited<ReturnType<typeof fetchUpstoxOrders>>;

function OrderAction({ title, onPress }: { title: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Text style={{ color: colors.primary, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

export function UpstoxOrders({ symbol }: { symbol?: string }) {
  const { colors } = useAppTheme();
  const token = useRef('');
  const request = useRef<AbortController | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const clear = useCallback(() => {
    request.current?.abort();
    request.current = null;
    token.current = '';
    input.current?.clear();
    setLoading(false);
    setPage(null);
    setError('');
  }, []);

  useFocusEffect(useCallback(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'background') clear();
    });
    return () => {
      listener.remove();
      clear();
    };
  }, [clear]));

  async function load(number: number) {
    if (request.current) return;
    if (!token.current.trim()) {
      setError('Enter your Upstox access token to retrieve your applications.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    setLoading(true);
    setError('');
    try {
      const next = await fetchUpstoxOrders(token.current, number, controller.signal);
      if (request.current === controller) setPage(next);
    } catch (err) {
      if (request.current !== controller) return;
      clear();
      setError(err instanceof OrderError ? err.message : 'Could not reach Upstox. Check your connection and retry.');
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  const target = symbol?.toUpperCase();
  const matches = page?.orders.filter(o => o.symbol.toUpperCase() === target) ?? [];
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={{ color: colors.primary, fontWeight: '700' }}>UPSTOX</Text>
      <Text style={{ color: colors.text, fontSize: 21, fontWeight: '800' }}>My IPO applications</Text>
      {!page && !loading && (
        <>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            For your own Upstox account, generate an access token in Upstox Developer Apps and enter it here. Only applications available to that account will appear.
          </Text>
          <TextInput ref={input} secureTextEntry autoCapitalize="none" autoCorrect={false}
            autoComplete="off" importantForAutofill="no" accessibilityLabel="Upstox access token"
            placeholder="Upstox access token" placeholderTextColor={colors.textMuted}
            onChangeText={text => { token.current = text; setError(''); }}
            onSubmitEditing={() => load(1)}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceElevated, borderColor: colors.borderStrong }]} />
          <Text style={[styles.body, { color: colors.textMuted }]}>
            The app sends the token directly to Upstox for a read-only lookup. Keep it private. Never enter a password, PAN or OTP here.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => load(1)}
            style={[styles.button, { backgroundColor: colors.primary }]}>
            <Text style={{ color: colors.primaryText, fontWeight: '800' }}>Fetch my allotments</Text>
          </Pressable>
        </>
      )}
      {!!error && <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{error}</Text>}
      {loading && <ActivityIndicator accessibilityLabel="Fetching applications" color={colors.primary} />}
      {page && !loading && (
        <>
          {page.partial && <Text style={{ color: colors.warning }}>Upstox returned incomplete records. Refresh to retry.</Text>}
          {page.orders.length === 0 && !page.partial && (
            <Text style={{ color: colors.textSecondary }}>No IPO applications returned for this account.</Text>
          )}
          {target && !matches.length && <Text style={{ color: colors.textSecondary }}>
            No {target} order on this page. Your allotment for this issue is unconfirmed.
          </Text>}
          {[...matches, ...page.orders.filter(o => !matches.includes(o))].map(order => (
            <View key={order.id} style={[styles.order, { borderColor: colors.border }]}>
              <View style={styles.row}>
                <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{order.symbol}</Text>
                <Badge label={labels[order.outcome][0]} tone={labels[order.outcome][1]} />
              </View>
              {!!order.issue && <Text style={{ color: colors.textSecondary, textTransform: 'capitalize' }}>{order.issue}</Text>}
              {order.shares !== undefined && <Text style={{ color: colors.success, fontWeight: '700' }}>
                {order.shares} {order.shares === 1 ? 'share' : 'shares'} allotted
              </Text>}
              <Text style={{ color: colors.textMuted }}>{order.submitted && order.submitted + ' • '}Order ending {order.id.slice(-5)}</Text>
            </View>
          ))}
          <View style={styles.row}>
            {page.page > 1 && <OrderAction title="Newer" onPress={() => load(page.page - 1)} />}
            {<OrderAction title="Refresh" onPress={() => load(page.page)} />}
            {page.more && <OrderAction title="Older" onPress={() => load(page.page + 1)} />}
          </View>
        </>
      )}
      {(loading || page) && <OrderAction title={loading ? 'Cancel' : 'Clear session'} onPress={clear} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: 18, borderWidth: 1 },
  input: { padding: 12, borderWidth: 1, borderRadius: 10, fontSize: 15 },
  button: { padding: 14, borderRadius: 12, alignItems: 'center' },
  body: { fontSize: 14, lineHeight: 20 },
  order: { borderTopWidth: 1, paddingTop: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  link: { minHeight: 42, justifyContent: 'center', alignItems: 'center' },
});
