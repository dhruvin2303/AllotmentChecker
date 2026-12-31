import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/src/components/Badge';
import { CompanyLogo } from '@/src/components/CompanyLogo';
import { getRegistrar } from '@/src/data/registrars';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import type { CompanyFinancials, FinancialMetricRow } from '@/src/services/financials';
import { fetchIpoFinancials } from '@/src/services/financialsApi';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { IpoStatus } from '@/src/types';
import { openOfficialPortal } from '@/src/utils/browser';
import {
  formatFullDate,
  formatInr,
  formatRelativeAllotment,
  getIpoStatusMeta,
} from '@/src/utils/validators';

function getUpperPrice(priceBand: string): number | null {
  const nums = priceBand.match(/\d+(?:\.\d+)?/g);
  if (!nums || !nums.length) return null;
  const max = Math.max(...nums.map(Number).filter(Number.isFinite));
  return max > 0 ? max : null;
}

export default function IpoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const {
    getIpoById,
    hydrated,
    liveFeed,
    watchedIpoIds,
    toggleWatchIpo,
    setIpoStatus,
    deleteCustomIpo,
    showToast,
  } = useApp();

  const ipo = id ? getIpoById(id) : undefined;
  const [financials, setFinancials] = useState<CompanyFinancials | null>(null);
  const [finLoading, setFinLoading] = useState(false);
  const [finError, setFinError] = useState<string | null>(null);

  useEffect(() => {
    if (!ipo || ipo.isCustom) {
      return;
    }
    const controller = new AbortController();
    let active = true;
    const load = async () => {
      setFinLoading(true);
      setFinError(null);
      setFinancials(null);
      try {
        const result = await fetchIpoFinancials(
          ipo.companyName,
          ipo.symbol,
          controller.signal
        );
        if (active) setFinancials(result);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setFinError(
          err instanceof Error ? err.message : 'Unable to load financial data.'
        );
      } finally {
        if (active) setFinLoading(false);
      }
    };
    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [ipo?.id, ipo?.companyName, ipo?.symbol, ipo?.isCustom]); // eslint-disable-line react-hooks/exhaustive-deps

  const minInvestment = useMemo(() => {
    if (!ipo) return null;
    const upper = getUpperPrice(ipo.priceBand);
    const qty = ipo.minimumQuantity ?? ipo.lotSize;
    if (!upper || !qty || qty <= 0) return null;
    return formatInr(upper * qty);
  }, [ipo]);

  const marketRows = useMemo<FinancialMetricRow[]>(() => {
    const m = financials?.market;
    if (!m) return [];
    const rows: FinancialMetricRow[] = [];
    if (m.currentPriceNse) rows.push({ label: 'NSE Price', value: m.currentPriceNse });
    if (m.currentPriceBse) rows.push({ label: 'BSE Price', value: m.currentPriceBse });
    if (m.change) rows.push({ label: 'Change', value: m.change });
    if (m.percentChange) rows.push({ label: 'Day Change', value: m.percentChange });
    if (m.dayOpen) rows.push({ label: 'Open', value: m.dayOpen });
    if (m.dayHigh) rows.push({ label: 'Day High', value: m.dayHigh });
    if (m.dayLow) rows.push({ label: 'Day Low', value: m.dayLow });
    if (m.previousClose) rows.push({ label: 'Previous Close', value: m.previousClose });
    if (m.volume) rows.push({ label: 'Volume', value: m.volume });
    if (m.latestTradingDay) rows.push({ label: 'Trading Day', value: m.latestTradingDay });
    if (m.marketCapCr) rows.push({ label: 'Market Cap', value: m.marketCapCr });
    if (m.yearHigh) rows.push({ label: '52W High', value: m.yearHigh });
    if (m.yearLow) rows.push({ label: '52W Low', value: m.yearLow });
    if (m.peRatio) rows.push({ label: 'P/E Ratio (TTM)', value: m.peRatio });
    if (m.sectorPeRatio) rows.push({ label: 'Sector P/E', value: m.sectorPeRatio });
    if (m.dividendYield) rows.push({ label: 'Dividend Yield', value: m.dividendYield });
    if (m.debtToEquity) rows.push({ label: 'Debt / Equity', value: m.debtToEquity });
    if (m.netIncomeCr) rows.push({ label: 'Net Income', value: m.netIncomeCr });
    if (m.fiscalYear) rows.push({ label: 'Fiscal Year', value: m.fiscalYear });
    return rows;
  }, [financials]);

  if (!ipo) {
    return (
      <View style={[styles.missingWrap, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.textMuted} />
        <Text style={[styles.missingTitle, { color: colors.text }]}>
          {!hydrated || liveFeed.loading ? 'Loading IPO…' : 'IPO unavailable'}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            Back to IPOs
          </Text>
        </Pressable>
      </View>
    );
  }

  const registrar = getRegistrar(ipo.registrarId);
  const statusMeta = getIpoStatusMeta(ipo.status);
  const watched = watchedIpoIds.includes(ipo.id);
  const sourceLabel = liveFeed.source === 'indianapi' ? 'IndianAPI' : 'Groww';

  const handleOpenDoc = async () => {
    if (!ipo.documentUrl) return;
    const ok = await openOfficialPortal(ipo.documentUrl);
    if (!ok) {
      showToast('Unable to open offer document', 'danger');
    }
  };

  const handleDeleteCustom = () => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Delete this IPO and its results?')) return;
      deleteCustomIpo(ipo.id);
      router.back();
      return;
    }
    Alert.alert(
      `Remove "${ipo.companyName}"?`,
      'This deletes the custom IPO and all logged allotment results for it.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteCustomIpo(ipo.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen
        options={{
          title: ipo.symbol || 'IPO Details',
          headerRight: () => (
            <Pressable onPress={() => toggleWatchIpo(ipo.id)} hitSlop={10}>
              <Ionicons
                name={watched ? 'notifications' : 'notifications-outline'}
                size={22}
                color={watched ? colors.primary : colors.text}
              />
            </Pressable>
          ),
        }}
      />

      {/* IPO Information Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.badges}>
          <Badge label={statusMeta.label} tone={statusMeta.tone} dot />
          <Badge
            label={ipo.category}
            tone={ipo.category === 'Mainboard' ? 'primary' : 'neutral'}
          />
          {ipo.isCustom ? <Badge label="Custom" tone="info" /> : null}
          {financials?.market?.averageRating ? (
            <Badge label={financials.market.averageRating} tone="info" />
          ) : null}
        </View>

        <View style={styles.headerTopRow}>
          <CompanyLogo
            id={ipo.id}
            name={ipo.companyName}
            logoUrl={ipo.logoUrl}
            size={56}
            radius={14}
            borderColor={colors.border}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.companyName, { color: colors.text }]}>
              {ipo.companyName}
            </Text>
            <Text style={[styles.registrarLine, { color: colors.textSecondary }]}>
              Registrar:{' '}
              <Text style={{ fontWeight: '700', color: colors.text }}>
                {registrar.isExchange ? 'Unconfirmed' : registrar.name}
              </Text>
            </Text>
            {financials?.market?.industry ? (
              <Text style={[styles.industryLine, { color: colors.textMuted }]}>
                {financials.market.industry}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Key Info Grid */}
        <View
          style={[
            styles.infoGrid,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <InfoCell label="Opens" value={formatFullDate(ipo.openDate)} />
          <InfoCell label="Closes" value={formatFullDate(ipo.closeDate)} />
          <InfoCell
            label="Allotment Date"
            value={formatRelativeAllotment(ipo.allotmentDate, ipo.status)}
          />
          <InfoCell label="Listing Date" value={formatFullDate(ipo.listingDate)} />
          <InfoCell label="Price Band" value={ipo.priceBand} />
          <InfoCell
            label="Lot Size"
            value={ipo.lotSize ? `${ipo.lotSize} shares` : 'TBA'}
          />
          <InfoCell label="Min. Investment" value={minInvestment || 'TBA'} />
          <InfoCell label="Issue Size" value={ipo.issueSize} />
          <InfoCell label="Subscription" value={ipo.subscriptionTotal || '—'} />
          <InfoCell label="Symbol" value={ipo.symbol || 'TBA'} />
        </View>

        {!ipo.isCustom && (
          <Text style={[styles.notes, { color: colors.textMuted }]}>
            {ipo.archived || !liveFeed.isLive
              ? `Cached ${sourceLabel} record`
              : `${sourceLabel} calendar`}{' '}
            • {formatFullDate(ipo.createdAt.slice(0, 10))}
          </Text>
        )}
        {ipo.notes ? (
          <Text style={[styles.notes, { color: colors.textMuted }]}>{ipo.notes}</Text>
        ) : null}

        {/* Status Override Switcher for Custom IPOs */}
        {ipo.isCustom && (
          <View style={styles.statusSwitchBlock}>
            <Text style={[styles.subLabel, { color: colors.textMuted }]}>
              UPDATE MANUAL DECLARATION STATUS
            </Text>
            <View style={styles.statusBtnRow}>
              {(
                [
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'awaiting', label: 'Awaiting' },
                  { id: 'declared', label: 'Allotment Out' },
                ] as { id: IpoStatus; label: string }[]
              ).map((opt) => {
                const active = ipo.status === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setIpoStatus(ipo.id, opt.id)}
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: active
                          ? opt.id === 'declared'
                            ? colors.success
                            : opt.id === 'awaiting'
                            ? colors.warning
                            : colors.info
                          : colors.surfaceSubtle,
                        borderColor: active ? 'transparent' : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: active ? '#0F1318' : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.linkRow}>
          <Pressable
            onPress={() =>
              router.navigate({
                pathname: '/(tabs)/allotment',
                params: { ipoId: ipo.id, section: 'check' },
              })
            }
            style={[
              styles.actionBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.border },
            ]}
          >
            <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>
              Allotment Checker
            </Text>
          </Pressable>

          {ipo.documentUrl ? (
            <Pressable
              onPress={handleOpenDoc}
              style={[
                styles.actionBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-text-outline" size={16} color={colors.text} />
              <Text style={[styles.actionBtnText, { color: colors.text }]}>
                RHP / DRHP
              </Text>
            </Pressable>
          ) : null}
        </View>

        {ipo.isCustom ? (
          <Pressable onPress={handleDeleteCustom} style={styles.deleteLink}>
            <Ionicons name="trash-outline" size={15} color={colors.danger} />
            <Text style={[styles.deleteLinkText, { color: colors.danger }]}>
              Remove Custom IPO
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Financial Data Section */}
      {!ipo.isCustom ? (
        <View style={styles.financialSection}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="stats-chart-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.text }]}>
              Financial Data
            </Text>
            {financials?.hasData ? (
              <Badge
                label={
                  financials.source === 'combined'
                    ? 'IndianAPI + Alpha Vantage'
                    : financials.source === 'alphavantage'
                      ? 'Alpha Vantage'
                      : 'IndianAPI'
                }
                tone="primary"
              />
            ) : null}
          </View>

          {finLoading ? (
            <View
              style={[
                styles.card,
                styles.centerBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.mutedCenter, { color: colors.textMuted }]}>
                Loading company financials…
              </Text>
            </View>
          ) : finError ? (
            <View
              style={[
                styles.card,
                styles.centerBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="cloud-offline-outline" size={24} color={colors.textMuted} />
              <Text style={[styles.mutedCenter, { color: colors.textMuted }]}>
                Could not load financials right now.
              </Text>
            </View>
          ) : financials?.hasData ? (
            <>
              {marketRows.length > 0 ? (
                <FinancialTableCard
                  title="Market & Valuation"
                  icon="trending-up-outline"
                  rows={marketRows}
                />
              ) : null}

              {financials.incomeStatement.length > 0 ? (
                <FinancialTableCard
                  title="Income Statement (Annual YoY)"
                  icon="receipt-outline"
                  rows={financials.incomeStatement}
                  subtitle="Values in ₹ Cr unless noted"
                />
              ) : null}

              {financials.balanceSheet.length > 0 ? (
                <FinancialTableCard
                  title="Balance Sheet"
                  icon="layers-outline"
                  rows={financials.balanceSheet}
                  subtitle="Values in ₹ Cr"
                />
              ) : null}

              {financials.cashFlow.length > 0 ? (
                <FinancialTableCard
                  title="Cash Flow"
                  icon="swap-horizontal-outline"
                  rows={financials.cashFlow}
                  subtitle="Values in ₹ Cr"
                />
              ) : null}
            </>
          ) : (
            <View
              style={[
                styles.card,
                styles.centerBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="bar-chart-outline" size={26} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Financial statements not yet available
              </Text>
              <Text style={[styles.mutedCenter, { color: colors.textMuted }]}>
                Detailed market and annual financial statements become available on IndianAPI once this company is listed and tracked.
                {ipo.documentUrl
                  ? ' Use RHP / DRHP above to read the official offer filing.'
                  : ''}
              </Text>
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.infoCell}>
      <Text style={[styles.infoCellLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoCellValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function FinancialTableCard({
  title,
  subtitle,
  icon,
  rows,
}: {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  rows: FinancialMetricRow[];
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.finCardHeader}>
        <View style={[styles.finIconBox, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.finCardTitle, { color: colors.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.finCardSub, { color: colors.textMuted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.finTable,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
        ]}
      >
        {rows.map((row, idx) => {
          const isLast = idx === rows.length - 1;
          return (
            <View
              key={row.label}
              style={[
                styles.finRow,
                !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
              ]}
            >
              <Text style={[styles.finLabel, { color: colors.textSecondary }]}>
                {row.label}
              </Text>
              <Text style={[styles.finValue, { color: colors.text }]}>
                {row.value}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: 44,
  },
  missingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Radii.pill,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  companyName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  registrarLine: {
    fontSize: 13.5,
  },
  industryLine: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.sm,
  },
  infoCell: {
    width: '50%',
    padding: Spacing.sm,
    gap: 2,
  },
  infoCellLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  infoCellValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  notes: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  statusSwitchBlock: {
    gap: 6,
  },
  subLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statusBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  deleteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingTop: 4,
  },
  deleteLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  financialSection: {
    gap: Spacing.md,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  mutedCenter: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 320,
  },
  finCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  finIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finCardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  finCardSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  finTable: {
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  finRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  finLabel: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  finValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
