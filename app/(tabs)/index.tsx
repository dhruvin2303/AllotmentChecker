import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Share,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AddIpoModal } from '@/src/components/AddIpoModal';
import { useApp } from '@/src/context/AppContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Radii, Spacing } from '@/src/theme/tokens';
import type { IpoItem } from '@/src/types';
import {
  formatInr,
  formatRelativeAllotment,
  formatShortDate,
  daysUntil,
} from '@/src/utils/validators';

type TopTab = 'upcoming' | 'open_closed' | 'allotted';

const TOP_TABS: { id: TopTab; label: string }[] = [
  { id: 'open_closed', label: 'Open/Closed' },
  { id: 'allotted', label: 'Allotted/Listed' },
  { id: 'upcoming', label: 'Upcoming' },
];

const LOGO_COLORS = [
  { bg: '#262B33', fg: '#F1F5F9' },
  { bg: '#301F24', fg: '#FCA5A5' },
  { bg: '#1B2D24', fg: '#86EFAC' },
  { bg: '#1B2738', fg: '#7CC4FA' },
  { bg: '#2D2418', fg: '#FCD34D' },
  { bg: '#261F36', fg: '#C4B5FD' },
];

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getLogoPalette(id: string) {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) sum += id.charCodeAt(i);
  return LOGO_COLORS[sum % LOGO_COLORS.length]!;
}

function compactPriceBand(band: string): string {
  const cleaned = band.replace(/₹\s*/g, '').replace(/\s*[–-]\s*/g, '–').trim();
  return cleaned.toUpperCase() === 'TBA' ? 'TBA' : `₹${cleaned}`;
}

function formatSubBadge(sub: string | undefined, status: IpoItem['status']): string {
  if (sub && sub.trim()) {
    return sub.replace(/x$/i, '×');
  }
  return status === 'upcoming' ? 'Soon' : '—';
}

function computeMinAmount(priceBand: string, lotSize?: number): string {
  const nums = priceBand.replace(/,/g, "").match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0 || !lotSize || lotSize <= 0) return '—';
  const upper = Number.parseFloat(nums[nums.length - 1] ?? '0');
  if (!Number.isFinite(upper) || upper <= 0) return '—';
  return formatInr(Math.round(upper * lotSize));
}

function formatDateRange(openDate: string, closeDate: string): string {
  const o = formatShortDate(openDate);
  const c = formatShortDate(closeDate);
  if (o === c) return o;
  return `${o} – ${c}`;
}

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const {
    hydrated,
    ipos,
    liveFeed,
    refreshLiveIpos,
    watchedIpoIds,
    watchOnly,
    setWatchOnly,
    displayName,
    addCustomIpo,
    toggleWatchIpo,
    copyToClipboard,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<TopTab>('open_closed');
  const [segment, setSegment] = useState<'Mainboard' | 'SME'>('Mainboard');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const { groupedSections, mainboardCount, smeCount } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesSearch = (ipo: IpoItem) => {
      if (watchOnly && !watchedIpoIds.includes(ipo.id)) return false;
      if (!q) return true;
      return (
        ipo.companyName.toLowerCase().includes(q) ||
        (ipo.symbol?.toLowerCase().includes(q) ?? false) ||
        ipo.category.toLowerCase().includes(q) ||
        ipo.registrarId.toLowerCase().includes(q)
      );
    };

    const matchesTab = (ipo: IpoItem) => {
      if (activeTab === 'upcoming') return ipo.status === 'upcoming';
      if (activeTab === 'allotted') return ipo.status === 'declared';
      return ipo.status === 'awaiting';
    };

    const tabPool = ipos.filter((i) => matchesSearch(i) && matchesTab(i));
    const mbCount = tabPool.filter((i) => i.category === 'Mainboard').length;
    const smCount = tabPool.filter((i) => i.category === 'SME').length;
    const list = tabPool.filter((i) => i.category === segment);

    if (activeTab === 'upcoming') {
      return {
        mainboardCount: mbCount,
        smeCount: smCount,
        groupedSections: [{ title: 'Upcoming', items: list }],
      };
    }

    if (activeTab === 'allotted') {
      return {
        mainboardCount: mbCount,
        smeCount: smCount,
        groupedSections: [{ title: 'Allotted / Listed', items: list }],
      };
    }

    const isClosed = (i: IpoItem) => i.closed || (i.bidEnd
      ? i.bidEnd <= now : (daysUntil(i.closeDate) ?? 0) < 0);
    const awaiting = list.filter(i => !isClosed(i) && !i.archived && (!i.isCustom || i.closeDate));
    const undated = list.filter(i => !isClosed(i) && !awaiting.includes(i));
    const closed = list.filter(isClosed);
    const sections: { title: string; items: IpoItem[] }[] = [];
    if (awaiting.length > 0) sections.push({ title: 'Open', items: awaiting });
    if (undated.length) sections.push({ title: 'Awaiting updates', items: undated });
    if (closed.length > 0) sections.push({ title: 'Closed', items: closed });
    return { mainboardCount: mbCount, smeCount: smCount, groupedSections: sections };
  }, [activeTab, ipos, query, segment, watchedIpoIds, watchOnly, now]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshLiveIpos();
    setRefreshing(false);
  };

  if (!hydrated) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      {/* Top Header matching screenshot */}
      <View style={[styles.topHeader, { backgroundColor: colors.tabBar }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {displayName ? `Hey, ${displayName}!` : 'IPO Bar'}
        </Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setShowAddModal(true)}
            hitSlop={10}
            style={styles.headerIconBtn}
            accessibilityLabel="Add new IPO"
          >
            <Ionicons name="options-outline" size={22} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => {
              setSearchOpen((prev) => {
                if (prev) setQuery('');
                return !prev;
              });
            }}
            hitSlop={10}
            style={styles.headerIconBtn}
            accessibilityLabel="Search IPOs"
          >
            <Ionicons
              name={searchOpen ? 'close' : 'search'}
              size={22}
              color={colors.text}
            />
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={() => router.navigate({ pathname: '/(tabs)/allotment', params: { section: 'check' } })}
        style={{ backgroundColor: colors.primary, marginHorizontal: 16, marginVertical: 6,
          borderRadius: 12, padding: 12, alignItems: 'center' }}
      >
        <Text style={{ color: colors.primaryText, fontWeight: '800' }}>Check my IPO allotment</Text>
      </Pressable>

      {/* Optional collapsible Search bar */}
      {searchOpen ? (
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.tabBar, borderBottomColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search company, symbol, or SME..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              autoFocus
              autoCorrect={false}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Horizontal Underline Sub-Tabs */}
      <View
        style={[
          styles.tabStripWrap,
          { backgroundColor: colors.tabBar, borderBottomColor: colors.border },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabScroll}
          contentContainerStyle={styles.tabStrip}
        >
          {TOP_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={styles.tabBtn}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.tabIndicator,
                    { backgroundColor: active ? colors.primary : 'transparent' },
                  ]}
                />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Grouped IPO List matching screenshot */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* 2-Section Switcher: Mainboards | SMEs */}
        <View
          style={[
            styles.segmentBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {(
            [
              { id: 'Mainboard', label: 'Mainboards', count: mainboardCount },
              { id: 'SME', label: 'SMEs', count: smeCount },
            ] as const
          ).map((item) => {
            const active = segment === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSegment(item.id)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: colors.primarySoft },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
                <View
                  style={[
                    styles.segmentCount,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentCountText,
                      {
                        color: active ? colors.primaryText : colors.textMuted,
                      },
                    ]}
                  >
                    {item.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Calendar refresh and cache status */}
        <Pressable
          onPress={onRefresh}
          style={[
            styles.feedStrip,
            {
              backgroundColor: colors.surface,
              borderColor: liveFeed.isLive ? colors.success : colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.feedDot,
              {
                backgroundColor: liveFeed.loading
                  ? colors.warning
                  : liveFeed.isLive
                  ? colors.success
                  : colors.textMuted,
              },
            ]}
          />
          <Text style={[styles.feedText, { color: colors.textSecondary }]} numberOfLines={1}>
            {liveFeed.loading
              ? 'Refreshing Groww calendar…'
              : liveFeed.updatedDisplay
              ? `${liveFeed.isLive ? 'Groww • fetched' : 'Offline • cached'} ${liveFeed.updatedDisplay}`
              : 'Calendar unavailable • Tap to retry'}
          </Text>
          <Ionicons
            name="refresh"
            size={14}
            color={liveFeed.isLive ? colors.success : colors.primary}
          />
        </Pressable>
        {watchOnly && (
          <Pressable onPress={() => setWatchOnly(false)}>
            <Text style={{ color: colors.primary }}>Watching only • Show all IPOs</Text>
          </Pressable>
        )}
        {groupedSections.length === 0 ||
        groupedSections.every((s) => s.items.length === 0) ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="folder-open-outline" size={34} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {liveFeed.loading ? 'Loading IPOs…' : 'No matching IPOs'}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              Try another tab or add an IPO manually.
            </Text>
            <Pressable
              onPress={() => setShowAddModal(true)}
              style={[styles.emptyAddBtn, { backgroundColor: colors.primarySoft }]}
            >
              <Ionicons name="add" size={16} color={colors.primary} />
              <Text style={[styles.emptyAddText, { color: colors.primary }]}>
                Add IPO
              </Text>
            </Pressable>
          </View>
        ) : (
          groupedSections.map((section) => {
            if (section.items.length === 0) return null;
            const isOpenSection = section.title === 'Open';
            const isClosedSection = section.title === 'Closed';
            const isRichCardSection = isOpenSection || isClosedSection;

            return (
              <View key={section.title} style={styles.sectionBlock}>
                {/* Section Header matching screenshot: Title [count] ─── ● Action > */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeadingText, { color: colors.text }]}>
                    {section.title}
                  </Text>
                  <View
                    style={[
                      styles.sectionCountPill,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sectionCountPillText,
                        { color: colors.primary },
                      ]}
                    >
                      {section.items.length}
                    </Text>
                  </View>

                  {isRichCardSection ? (
                    <>
                      <View
                        style={[
                          styles.sectionDividerLine,
                          { backgroundColor: colors.border },
                        ]}
                      />
                      <Pressable
                        onPress={() =>
                          isClosedSection
                            ? router.navigate({ pathname: '/(tabs)/allotment', params: { section: 'check' } })
                            : onRefresh()
                        }
                        style={styles.sectionActionLink}
                      >
                        <View
                          style={[
                            styles.liveDotSmall,
                            {
                              backgroundColor: isOpenSection
                                ? '#FB7185'
                                : colors.success,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.sectionActionText,
                            { color: colors.primary },
                          ]}
                        >
                          {isOpenSection ? 'Refresh subscriptions' : 'Check allotment'}
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color={colors.primary}
                        />
                      </Pressable>
                    </>
                  ) : null}
                </View>

                {isRichCardSection ? (
                  <View style={{ gap: Spacing.md }}>
                    {section.items.map((ipo) => {
                      const logoTone = getLogoPalette(ipo.id);
                      const watched = watchedIpoIds.includes(ipo.id);
                      const minAmount = computeMinAmount(ipo.priceBand, ipo.minimumQuantity);
                      const isLive = isOpenSection;
                      const shareText = `${ipo.companyName} IPO (${ipo.category}) • Price: ${compactPriceBand(ipo.priceBand)} • Lot: ${ipo.lotSize ?? 'TBA'} • Issue: ${ipo.issueSize} • Subs: ${formatSubBadge(ipo.subscriptionTotal, ipo.status)}`;

                      return (
                        <Pressable
                          key={ipo.id}
                          onPress={() => router.push(`/ipo/${ipo.id}`)}
                          onLongPress={() => toggleWatchIpo(ipo.id)}
                          style={({ pressed }) => [
                            styles.richCard,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                              opacity: pressed ? 0.96 : 1,
                            },
                          ]}
                        >
                          {/* Top Header Row */}
                          <View style={styles.richTopRow}>
                            <View
                              style={[
                                styles.richLogoTile,
                                { backgroundColor: logoTone.bg },
                              ]}
                            >
                              <Text
                                style={[styles.richLogoText, { color: logoTone.fg }]}
                                numberOfLines={1}
                              >
                                {getInitials(ipo.companyName)}
                              </Text>
                            </View>

                            <View style={styles.richTitleCol}>
                              <View style={styles.titleRow}>
                                <Text
                                  style={[styles.richCompanyName, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {ipo.companyName}
                                </Text>
                                {ipo.category === 'SME' ? (
                                  <View
                                    style={[
                                      styles.smeBadge,
                                      { borderColor: colors.borderStrong },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.smeBadgeText,
                                        { color: colors.textSecondary },
                                      ]}
                                    >
                                      SME
                                    </Text>
                                  </View>
                                ) : null}
                              </View>

                              <View style={styles.richStatusRow}>
                                <View
                                  style={[
                                    styles.livePill,
                                    {
                                      backgroundColor: isLive
                                        ? 'rgba(248, 113, 113, 0.16)'
                                        : colors.successSoft,
                                    },
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.liveDotSmall,
                                      {
                                        backgroundColor: isLive
                                          ? '#F87171'
                                          : colors.success,
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[
                                      styles.livePillText,
                                      {
                                        color: isLive
                                          ? '#F87171'
                                          : colors.success,
                                      },
                                    ]}
                                  >
                                    {isLive ? 'Open' : 'Closed'}
                                  </Text>
                                </View>

                                <Ionicons
                                  name="time-outline"
                                  size={13}
                                  color={colors.textMuted}
                                />
                                <Text
                                  style={[
                                    styles.richDateText,
                                    { color: colors.textSecondary },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {isLive ? formatDateRange(ipo.openDate, ipo.closeDate)
                                    : `Allot ${formatShortDate(ipo.allotmentDate)} • List ${formatShortDate(ipo.listingDate)}`}
                                </Text>
                              </View>
                            </View>

                            <Pressable
                              onPress={(e) => {
                                e.stopPropagation();
                                if (Platform.OS === 'web') {
                                  copyToClipboard(shareText, 'IPO details');
                                } else {
                                  Share.share({ message: shareText }).catch(() => showToast('Sharing failed', 'danger'));
                                }
                              }}
                              hitSlop={8}
                              style={[
                                styles.shareCircleBtn,
                                { backgroundColor: colors.surfaceSubtle },
                              ]}
                              accessibilityLabel={Platform.OS === 'web' ? 'Copy IPO details' : 'Share IPO details'}
                            >
                              <Ionicons
                                name={Platform.OS === 'web' ? 'copy-outline' : 'share-social-outline'}
                                size={17}
                                color={watched ? colors.success : colors.primary}
                              />
                            </Pressable>
                          </View>

                          {/* Inner Metrics Grid Box */}
                          <View
                            style={[
                              styles.metricsBox,
                              { backgroundColor: colors.surfaceElevated },
                            ]}
                          >
                            {/* Row 1: Offer Price | Lot Size | Subs */}
                            <View style={styles.metricsRow}>
                              <View style={styles.metricCell}>
                                <Text
                                  style={[styles.metricLabel, { color: colors.textMuted }]}
                                >
                                  Offer Price
                                </Text>
                                <Text
                                  style={[styles.metricValue, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {compactPriceBand(ipo.priceBand)}
                                </Text>
                              </View>
                              <View style={styles.metricCell}>
                                <Text
                                  style={[styles.metricLabel, { color: colors.textMuted }]}
                                >
                                  Lot Size
                                </Text>
                                <Text
                                  style={[styles.metricValue, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {ipo.lotSize ?? 'TBA'}
                                </Text>
                              </View>
                              <View style={styles.metricCell}>
                                <Text
                                  style={[styles.metricLabel, { color: colors.textMuted }]}
                                >
                                  Subs
                                </Text>
                                <Text
                                  style={[styles.metricValue, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {formatSubBadge(ipo.subscriptionTotal, ipo.status)}
                                </Text>
                              </View>
                            </View>

                            {/* Row 2: Issue Size | Min. Amount | Apply/Check Yellow CTA */}
                            <View style={styles.metricsRowBottom}>
                              <View style={styles.metricCell}>
                                <Text
                                  style={[styles.metricLabel, { color: colors.textMuted }]}
                                >
                                  Issue Size
                                </Text>
                                <Text
                                  style={[styles.metricValue, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {ipo.issueSize}
                                </Text>
                              </View>
                              <View style={styles.metricCell}>
                                <Text
                                  style={[styles.metricLabel, { color: colors.textMuted }]}
                                >
                                  Min. Amount
                                </Text>
                                <Text
                                  style={[styles.metricValue, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {minAmount}
                                </Text>
                              </View>
                              <View style={styles.metricActionCell}>
                                {isLive ? (
                                  <View style={styles.metricCell}>
                                    <Text
                                      style={[styles.metricLabel, { color: colors.textMuted }]}
                                    >
                                      Allotment
                                    </Text>
                                    <Text
                                      style={[styles.metricValue, { color: colors.text }]}
                                      numberOfLines={1}
                                    >
                                      {formatShortDate(ipo.allotmentDate)}
                                    </Text>
                                  </View>
                                ) : (
                                  <Pressable
                                    onPress={(e) => {
                                      e.stopPropagation();
                                      router.navigate({ pathname: '/(tabs)/allotment', params: { section: 'check', ipoId: ipo.id } });
                                    }}
                                    style={styles.applyYellowBtn}
                                  >
                                    <Text style={styles.applyYellowText}>
                                      Check →
                                    </Text>
                                  </Pressable>
                                )}
                              </View>
                            </View>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.groupCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {section.items.map((ipo, idx) => {
                      const isLast = idx === section.items.length - 1;
                      const logoTone = getLogoPalette(ipo.id);
                      const watched = watchedIpoIds.includes(ipo.id);
                      const subText =
                        ipo.archived ? 'Saved record • No longer in calendar'
                          : ipo.status === 'awaiting' ? formatRelativeAllotment(ipo.allotmentDate, ipo.status)
                          : ipo.listed ? `Listed • ${formatShortDate(ipo.listingDate)}`
                          : ipo.status === 'declared' ? formatRelativeAllotment(ipo.allotmentDate, ipo.status)
                          : `Opens ${formatShortDate(ipo.openDate)} • Allot ${formatShortDate(ipo.allotmentDate)}`;

                      return (
                        <Pressable
                          key={ipo.id}
                          onPress={() => router.push(`/ipo/${ipo.id}`)}
                          onLongPress={() => toggleWatchIpo(ipo.id)}
                          style={({ pressed }) => [
                            styles.row,
                            !isLast && {
                              borderBottomWidth: 2,
                              borderBottomColor: colors.background,
                            },
                            pressed && { backgroundColor: colors.surfaceElevated },
                          ]}
                        >
                          <View
                            style={[
                              styles.logoTile,
                              { backgroundColor: logoTone.bg },
                            ]}
                          >
                            <Text
                              style={[styles.logoText, { color: logoTone.fg }]}
                              numberOfLines={1}
                            >
                              {getInitials(ipo.companyName)}
                            </Text>
                          </View>

                          <View style={styles.middleCol}>
                            <View style={styles.titleRow}>
                              <Text
                                style={[styles.companyName, { color: colors.text }]}
                                numberOfLines={2}
                              >
                                {ipo.companyName}
                              </Text>
                              {ipo.category === 'SME' ? (
                                <View
                                  style={[
                                    styles.smeBadge,
                                    { borderColor: colors.borderStrong },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.smeBadgeText,
                                      { color: colors.textSecondary },
                                    ]}
                                  >
                                    SME
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            <View style={styles.subRow}>
                              {watched ? (
                                <Ionicons
                                  name="notifications"
                                  size={12}
                                  color={colors.primary}
                                />
                              ) : null}
                              <Text
                                style={[styles.subtitleText, { color: colors.textMuted }]}
                                numberOfLines={1}
                              >
                                {subText}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.rightCol}>
                            <Text
                              style={[styles.priceBand, { color: colors.text }]}
                              numberOfLines={1}
                            >
                              {compactPriceBand(ipo.priceBand)}
                            </Text>

                            <View
                              style={[
                                styles.subPill,
                                { backgroundColor: colors.primarySoft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.subPillText,
                                  { color: colors.primary },
                                ]}
                              >
                                {formatSubBadge(ipo.subscriptionTotal, ipo.status)}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}

        {/* Subtle Add IPO Action at bottom of scroll */}
        <Pressable
          onPress={() => setShowAddModal(true)}
          style={[
            styles.addFooterBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={[styles.addFooterText, { color: colors.primary }]}>
            Track an IPO manually
          </Text>
        </Pressable>
      </ScrollView>

      <AddIpoModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={(input) => {
          const created = addCustomIpo(input);
          router.push(`/ipo/${created.id}`);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerIconBtn: {
    padding: 4,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  tabStripWrap: {
    borderBottomWidth: 1,
    flexGrow: 0,
    flexShrink: 0,
  },
  tabScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  tabStrip: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    gap: 6,
    alignItems: 'flex-end',
  },
  listScroll: {
    flex: 1,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingTop: 10,
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    paddingBottom: 10,
  },
  tabIndicator: {
    height: 3,
    width: '100%',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 96,
  },
  sectionBlock: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  groupCard: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 15,
    gap: 12,
  },
  logoTile: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  middleCol: {
    flex: 1,
    gap: 5,
    paddingRight: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  companyName: {
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 20,
    flexShrink: 1,
  },
  smeBadge: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  smeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subtitleText: {
    fontSize: 12.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
  },
  priceBand: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  subPill: {
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 4,
    minWidth: 62,
    alignItems: 'center',
  },
  subPillText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    marginTop: 4,
  },
  emptyAddText: {
    fontSize: 13,
    fontWeight: '700',
  },
  addFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  addFooterText: {
    fontSize: 14,
    fontWeight: '700',
  },
  feedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  feedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  segmentCount: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  segmentCountText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  sectionHeadingText: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionCountPill: {
    minWidth: 26,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCountPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  sectionDividerLine: {
    flex: 1,
    height: 1,
    marginHorizontal: 4,
  },
  sectionActionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sectionActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  liveDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  richCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 14,
  },
  richTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  richLogoTile: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  richLogoText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  richTitleCol: {
    flex: 1,
    gap: 6,
  },
  richCompanyName: {
    fontSize: 17,
    fontWeight: '800',
    flexShrink: 1,
    letterSpacing: -0.2,
  },
  richStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'nowrap',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  livePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  richDateText: {
    fontSize: 11.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  shareCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsBox: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricsRowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  metricActionCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  applyYellowBtn: {
    backgroundColor: '#FCD34D',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 94,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyYellowText: {
    color: '#111827',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
