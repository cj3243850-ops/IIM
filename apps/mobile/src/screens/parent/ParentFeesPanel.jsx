import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const ParentFeesPanel = ({ fees, profile, theme }) => {
  const hasRecords = Boolean(fees?.has_records || (fees?.breakdown && fees.breakdown.length > 0));
  const breakdownList = fees?.breakdown || [];
  const totalDueAmount = fees?.totalDue ?? 0;
  const isPaid = (fees?.status || '').toUpperCase() === 'PAID';

  return (
    <View style={localStyles.wrapper}>
      {/* 1. Header Status Card */}
      <View
        style={[
          localStyles.card,
          {
            backgroundColor: theme.cardBg,
            borderColor: !hasRecords ? theme.border : isPaid ? theme.success : theme.danger,
          },
        ]}
      >
        <View style={localStyles.headerRow}>
          <Text style={[localStyles.title, { color: theme.text }]}>
            Ward Fee Status
          </Text>
          <View
            style={[
              localStyles.badge,
              {
                backgroundColor: !hasRecords
                  ? theme.tagBg
                  : isPaid
                  ? (theme.isDark ? 'rgba(16, 185, 129, 0.15)' : '#dcfce7')
                  : '#fee2e2',
                borderColor: !hasRecords ? theme.border : isPaid ? theme.success : theme.danger,
              },
            ]}
          >
            <Text
              style={[
                localStyles.badgeText,
                {
                  color: !hasRecords ? theme.subText : isPaid ? theme.success : theme.danger,
                },
              ]}
            >
              {!hasRecords ? 'NO RECORDS' : isPaid ? 'PAID' : 'DUE'}
            </Text>
          </View>
        </View>

        <Text style={[localStyles.sub, { color: theme.subText }]}>
          {!hasRecords
            ? `No fee invoices or payment ledger entries found in the institutional database for ${profile?.name || 'Ward'} (Roll: ${profile?.roll_number || '-'}).`
            : isPaid
            ? `All semester fees for ${profile?.name || 'Ward'} are fully cleared in college records.`
            : `Outstanding balance of ₹${totalDueAmount.toLocaleString()} pending payment.`}
        </Text>
      </View>

      {/* 2. Breakdown OR Empty State */}
      <Text style={[localStyles.sectionLabel, { color: theme.subText }]}>
        INSTITUTE LEDGER RECORDS ({breakdownList.length})
      </Text>

      {hasRecords ? (
        <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: 4 }]}>
          {breakdownList.map((item, idx) => {
            const itemPaid = (item.status || '').toUpperCase() === 'PAID';
            const isLast = idx === breakdownList.length - 1;

            return (
              <View
                key={idx}
                style={[
                  localStyles.row,
                  { borderBottomColor: theme.border },
                  isLast && { borderBottomWidth: 0 },
                ]}
              >
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[localStyles.rowTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[localStyles.rowSub, { color: itemPaid ? theme.success : theme.danger }]}>
                    Status: {item.status} • Mode: {item.payment_mode || 'N/A'}
                  </Text>
                  {item.txn_ref !== 'N/A' && (
                    <Text style={{ fontSize: 10, color: theme.subText, marginTop: 2 }}>
                      Txn Ref: {item.txn_ref}
                    </Text>
                  )}
                </View>
                <Text style={[localStyles.rowAmount, { color: theme.text }]}>{item.amount}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={[localStyles.emptyCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="receipt-outline" size={32} color={theme.subText} style={{ marginBottom: 6 }} />
          <Text style={[localStyles.emptyTitle, { color: theme.text }]}>No Records in Database</Text>
          <Text style={[localStyles.emptySub, { color: theme.subText }]}>
            The accounts section has not generated or published any fee demand slips for roll number {profile?.roll_number}.
          </Text>
        </View>
      )}

      {/* 3. Action Buttons (Only when records exist) */}
      {hasRecords && (
        <View style={{ gap: 10, marginTop: 8 }}>
          <TouchableOpacity
            style={[localStyles.btnPrimary, { backgroundColor: theme.text }]}
            activeOpacity={0.85}
            onPress={() => alert(`Official fee receipt for ${profile?.name || 'ward'} generated.`)}
          >
            <Ionicons name="receipt-outline" size={17} color={theme.cardBg} />
            <Text style={[localStyles.btnPrimaryText, { color: theme.cardBg }]}>Download Fee Receipt</Text>
          </TouchableOpacity>

          {!isPaid && (
            <TouchableOpacity
              style={[localStyles.btnSecondary, { borderColor: theme.danger, backgroundColor: theme.cardBg }]}
              activeOpacity={0.85}
              onPress={() => alert('Initiating secure institutional payment gateway...')}
            >
              <Text style={[localStyles.btnSecondaryText, { color: theme.danger }]}>
                Pay Outstanding Dues Online (₹{totalDueAmount.toLocaleString()})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: { paddingBottom: 24 },
  card: { borderRadius: 12, borderWidth: 1.5, padding: 14, marginBottom: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { fontSize: 14, fontWeight: '800' },
  sub: { fontSize: 12, lineHeight: 18 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  sectionLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, paddingHorizontal: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, paddingHorizontal: 4 },
  rowTitle: { fontSize: 13, fontWeight: '600' },
  rowSub: { fontSize: 11, marginTop: 2, fontWeight: '700' },
  rowAmount: { fontSize: 13, fontWeight: '800' },
  emptyCard: {
    borderRadius: 12,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700' },
  emptySub: { fontSize: 12, textAlign: 'center', marginTop: 4, lineHeight: 17, maxWidth: 280 },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 8 },
  btnPrimaryText: { fontSize: 13, fontWeight: '700' },
  btnSecondary: { paddingVertical: 12, borderRadius: 8, borderWidth: 1.5, alignItems: 'center' },
  btnSecondaryText: { fontSize: 13, fontWeight: '700' },
});