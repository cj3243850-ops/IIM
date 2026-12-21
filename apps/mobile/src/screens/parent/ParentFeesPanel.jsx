import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const ParentFeesPanel = ({ fees, profile, theme }) => {
  const breakdownList = Array.isArray(fees?.breakdown) ? fees.breakdown : [];
  const hasRecords = Boolean(fees?.has_records || breakdownList.length > 0);
  const totalDueAmount = Number(fees?.totalDue ?? 0);
  const totalPaidAmount = Number(fees?.totalPaid ?? 0);
  const totalFeeAmount = Number(fees?.totalFees ?? 0);
  const statusStr = String(fees?.status || (hasRecords ? 'PENDING' : 'NO_RECORDS')).toUpperCase();
  const isPaid = statusStr === 'PAID';

  return (
    <View style={localStyles.wrapper}>
      {/* 1. Header Status Card */}
      <View
        style={[
          localStyles.card,
          {
            backgroundColor: theme.cardBg,
            borderColor: !hasRecords ? theme.border : isPaid ? '#10b981' : '#ef4444',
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
                  ? 'rgba(16, 185, 129, 0.15)'
                  : 'rgba(239, 68, 68, 0.15)',
                borderColor: !hasRecords ? theme.border : isPaid ? '#10b981' : '#ef4444',
              },
            ]}
          >
            <Text
              style={[
                localStyles.badgeText,
                {
                  color: !hasRecords ? theme.subText : isPaid ? '#10b981' : '#ef4444',
                },
              ]}
            >
              {statusStr}
            </Text>
          </View>
        </View>

        <Text style={[localStyles.sub, { color: theme.subText }]}>
          {!hasRecords
            ? `No fee records found in the database for ${profile?.name || 'Ward'} (Roll: ${profile?.roll_number || '-'}).`
            : isPaid
            ? `Total Paid: ₹${totalPaidAmount.toLocaleString()} • All semester fees for ${profile?.name || 'Ward'} are cleared.`
            : `Outstanding balance of ₹${totalDueAmount.toLocaleString()} pending (Paid ₹${totalPaidAmount.toLocaleString()} of ₹${totalFeeAmount.toLocaleString()}).`}
        </Text>
      </View>

      {/* 2. Breakdown OR Empty State */}
      <Text style={[localStyles.sectionLabel, { color: theme.subText }]}>
        INSTITUTE LEDGER RECORDS ({breakdownList.length})
      </Text>

      {hasRecords ? (
        <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: 4 }]}>
          {breakdownList.map((item, idx) => {
            const totalAmt = Number(item.total_amount ?? item.amount ?? 0);
            const paidAmt = Number(item.paid_amount ?? 0);
            const dueAmt = Number(item.due_amount ?? 0);
            const itemPaid = String(item.status || '').toUpperCase() === 'PAID';
            const isLast = idx === breakdownList.length - 1;

            return (
              <View
                key={item.id || idx}
                style={[
                  localStyles.row,
                  { borderBottomColor: theme.border },
                  isLast && { borderBottomWidth: 0 },
                ]}
              >
                <View style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
                  <Text style={[localStyles.rowTitle, { color: theme.text }]}>
                    {item.academic_year ? `AY ${item.academic_year} • Sem ${item.semester}` : item.title || `Semester ${item.semester || '-'}`}
                  </Text>
                  <Text style={[localStyles.rowSub, { color: itemPaid ? '#10b981' : '#ef4444' }]}>
                    {item.status || 'PENDING'} • Paid ₹{paidAmt.toLocaleString()} • Due ₹{dueAmt.toLocaleString()}
                  </Text>
                  {item.due_date ? (
                    <Text style={{ fontSize: 10, color: theme.subText, marginTop: 2 }}>
                      Due Date: {String(item.due_date).split('T')[0]}
                    </Text>
                  ) : null}
                </View>
                <Text style={[localStyles.rowAmount, { color: theme.text }]}>
                  ₹{totalAmt.toLocaleString()}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={[localStyles.emptyCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="receipt-outline" size={32} color={theme.subText} style={{ marginBottom: 6 }} />
          <Text style={[localStyles.emptyTitle, { color: theme.text }]}>No Records in Database</Text>
          <Text style={[localStyles.emptySub, { color: theme.subText }]}>
            No fee records published for roll number {profile?.roll_number || '-'}.
          </Text>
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
});
