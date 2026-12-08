import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const ProfilePanel = ({ profile = {}, onLogout, theme }) => {
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  return (
    <View style={localStyles.wrapper}>
      {/* Student Identity Card */}
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Full Name</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]} numberOfLines={1}>
            {profile.name || profile.full_name || 'Rahul Sharma'}
          </Text>
        </View>

        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Roll Number</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>
            {profile.enrollmentNo || profile.roll_number || '25CS01'}
          </Text>
        </View>

        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Department</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>
            {profile.branch || 'CSE'}
          </Text>
        </View>
      
        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Semester</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>
            Sem {profile.semester || profile.current_sem || 3} • Sec {profile.section || 'A'}
          </Text>
        </View>

        <View style={[localStyles.detailRow, { borderBottomWidth: 0 }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Institution</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]} numberOfLines={1}>
            Techno NJR Inst. of Technology
          </Text>
        </View>
      </View>

      {/* Guidelines Action Card */}
      <TouchableOpacity
        style={[localStyles.infoActionCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
        activeOpacity={0.75}
        onPress={() => setInfoModalVisible(true)}
      >
        <View style={localStyles.infoActionLeft}>
          <View style={[localStyles.iconBox, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
            <Ionicons name="school-outline" size={scale(16)} color={theme.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[localStyles.settingTitle, { color: theme.text }]}>Academic Norms & Policy</Text>
            <Text style={[localStyles.settingSub, { color: theme.subText }]}>
              Attendance rules, RTU grading & support
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={scale(16)} color={theme.subText} />
      </TouchableOpacity>

      {/* Institutional Metadata Card */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>About Institutional Portal</Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Campus</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]} numberOfLines={1}>
            Techno NJR Inst. of Technology
          </Text>
        </View>

        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Website</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>www.technonjr.org</Text>
        </View>

        <View style={[localStyles.detailRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Affiliation</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>RTU Kota / AICTE</Text>
        </View>
        <View style={[localStyles.detailRow, { borderBottomWidth: 0 }]}>
          <Text style={[localStyles.detailLabel, { color: theme.subText }]}>Support Desk</Text>
          <Text style={[localStyles.detailValue, { color: theme.text }]}>support@technonjr.org</Text>
        </View>
      </View>

      {/* Logout Action */}
      {onLogout && (
        <TouchableOpacity
          style={localStyles.logoutBtn}
          activeOpacity={0.85}
          onPress={onLogout}
        >
          <Ionicons name="log-out-outline" size={scale(16)} color="#ef4444" />
          <Text style={localStyles.logoutText}>Sign Out Student Portal</Text>
        </TouchableOpacity>
      )}

      {/* Guidelines Modal */}
      <Modal
        visible={infoModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setInfoModalVisible(false)}
      >
        <View style={localStyles.modalOverlay}>
          <TouchableOpacity
            style={localStyles.backdropTap}
            activeOpacity={1}
            onPress={() => setInfoModalVisible(false)}
          />

          <View style={[localStyles.dialogCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <View style={[localStyles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: scale(6) }}>
                <Text style={[localStyles.modalTitle, { color: theme.text }]}>
                  Techno India NJR Institute of Technology
                </Text>
                <Text style={[localStyles.modalSub, { color: theme.subText }]}>
                  Approved by AICTE • Affiliated to RTU Kota
                </Text>
              </View>
              <TouchableOpacity onPress={() => setInfoModalVisible(false)}>
                <Ionicons name="close" size={scale(16)} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: scale(320), marginVertical: scale(6) }} showsVerticalScrollIndicator={false}>
              {/* Attendance Norms */}
              <Text style={[localStyles.infoHeading, { color: theme.text }]}>Attendance Policy</Text>
              <View style={[localStyles.infoBox, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={[localStyles.formulaText, { color: theme.text }]}>
                  Attendance % = (Attended / Total Sessions) × 100
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText, marginTop: scale(4) }]}>
                  • Minimum 75% aggregate attendance required to sit for RTU end-term exams.
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText }]}>
                  • Below 75% invites academic warning and possible debarment unless condoned by medical proof.
                </Text>
              </View>

              {/* Evaluation Scheme */}
              <Text style={[localStyles.infoHeading, { color: theme.text }]}>Grading & Evaluation</Text>
              <View style={[localStyles.infoBox, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={[localStyles.formulaText, { color: theme.text }]}>
                  SGPA = Σ(Credits × Grade Points) / Σ(Total Credits)
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText, marginTop: scale(4) }]}>
                  • Internal Evaluation: 30% (Midterms, Quizzes & Assignments)
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText }]}>
                  • University End-Term Exam: 70%
                </Text>
              </View>

              {/* Institutional Support */}
              <Text style={[localStyles.infoHeading, { color: theme.text }]}>Academic Helpdesk</Text>
              <View style={[localStyles.infoBox, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={[localStyles.infoBodyText, { color: theme.subText }]}>
                  • Location: Plot-SPL-T, Bhamashah (RIICO) Industrial Area, Kaladwas, Udaipur, Rajasthan
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText }]}>
                  • Portal: https://www.technonjr.org
                </Text>
                <Text style={[localStyles.infoBodyText, { color: theme.subText }]}>
                  • Email: support@technonjr.org
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[localStyles.closeBtn, { backgroundColor: theme.text }]}
              activeOpacity={0.85}
              onPress={() => setInfoModalVisible(false)}
            >
              <Text style={[localStyles.closeBtnText, { color: theme.cardBg }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: {
    paddingBottom: scale(20),
  },
  card: {
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: scale(11),
    marginBottom: scale(10),
  },
  sectionHeader: {
    fontSize: scale(9.5),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: scale(5),
    paddingHorizontal: 2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(9),
    borderBottomWidth: 1,
  },
  detailLabel: {
    fontSize: scale(11),
    fontWeight: '500',
  },
  detailValue: {
    fontSize: scale(11.5),
    fontWeight: '700',
    maxWidth: '58%',
    textAlign: 'right',
  },
  infoActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: scale(10),
    borderRadius: 8,
    borderWidth: 1.2,
    marginBottom: scale(10),
  },
  infoActionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: scale(6),
  },
  iconBox: {
    width: scale(30),
    height: scale(30),
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTitle: {
    fontSize: scale(11.5),
    fontWeight: '700',
  },
  settingSub: {
    fontSize: scale(9.5),
    marginTop: 1,
  },
  logoutBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    paddingVertical: scale(11),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: scale(4),
  },
  logoutText: {
    color: '#ef4444',
    fontSize: scale(11.5),
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(14),
    zIndex: 110,
  },
  backdropTap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
    zIndex: 115,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: scale(6),
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: scale(13.5),
    fontWeight: '800',
  },
  modalSub: {
    fontSize: scale(9.5),
    marginTop: 1,
  },
  infoHeading: {
    fontSize: scale(11),
    fontWeight: '800',
    marginTop: scale(8),
    marginBottom: scale(4),
  },
  infoBox: {
    padding: scale(8),
    borderRadius: 6,
    borderWidth: 1,
  },
  formulaText: {
    fontSize: scale(10.5),
    fontWeight: '700',
  },
  infoBodyText: {
    fontSize: scale(9.5),
    lineHeight: scale(14),
    marginTop: 2,
  },
  closeBtn: {
    paddingVertical: scale(8),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(4),
  },
  closeBtnText: {
    fontSize: scale(10.5),
    fontWeight: '800',
  },
});

export default ProfilePanel;