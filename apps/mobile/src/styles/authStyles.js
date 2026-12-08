import { StyleSheet, Platform, Dimensions } from 'react-native';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const authStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000000',
  },

  // Realistic Cinematic Light Beams
  sunSourceCore: {
    position: 'absolute',
    top: -50,
    right: -30,
    width: scale(220),
    height: scale(220),
    borderRadius: scale(110),
    pointerEvents: 'none',
    zIndex: 1,
  },
  rayBeamPrimary: {
    position: 'absolute',
    top: -120,
    right: -70,
    width: scale(380),
    height: scale(620),
    transform: [{ rotate: '-34deg' }],
    pointerEvents: 'none',
    zIndex: 1,
    borderBottomLeftRadius: 160,
  },
  rayBeamSecondary: {
    position: 'absolute',
    top: -20,
    right: 20,
    width: scale(200),
    height: scale(700),
    transform: [{ rotate: '-42deg' }],
    pointerEvents: 'none',
    zIndex: 1,
  },
  bottomAmbientSpill: {
    position: 'absolute',
    bottom: -70,
    left: -50,
    width: scale(240),
    height: scale(240),
    borderRadius: scale(120),
    pointerEvents: 'none',
    zIndex: 1,
  },

  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingTop: Platform.OS === 'android' ? scale(28) : scale(14),
    paddingBottom: scale(8),
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  themeToggleBtn: {
    width: scale(34),
    height: scale(34),
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: scale(16),
    paddingTop: scale(12),
    paddingBottom: scale(24),
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    zIndex: 10,
  },
  tagBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: scale(8),
    paddingVertical: scale(3),
    borderRadius: 4,
    borderWidth: 1,
    marginBottom: scale(8),
  },
  tagBadgeText: {
    fontSize: scale(9),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heading: {
    fontSize: scale(24),
    fontWeight: '900',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  subHeading: {
    fontSize: scale(11.5),
    lineHeight: scale(16),
    marginBottom: scale(14),
    fontWeight: '500',
  },
  roleLabel: {
    fontSize: scale(9.5),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: scale(6),
  },
  roleSelectorRow: {
    flexDirection: 'row',
    gap: scale(6),
    marginBottom: scale(12),
  },
  rolePill: {
    flex: 1,
    paddingVertical: scale(7.5),
    borderRadius: 6,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePillText: {
    fontSize: scale(11),
    fontWeight: '700',
  },

  // Suggestion Dropdown
  suggestionContainer: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: scale(10),
    paddingVertical: scale(6),
    marginBottom: scale(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  suggestionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  suggestionTitle: {
    fontSize: scale(10),
    fontWeight: '700',
  },
  suggestionSub: {
    fontSize: scale(9),
    marginTop: 1,
  },
  suggestionAction: {
    fontSize: scale(10),
    fontWeight: '800',
  },

  formGroup: {
    marginBottom: scale(10),
  },
  inputLabel: {
    fontSize: scale(11),
    fontWeight: '700',
    marginBottom: scale(4),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1.2,
    paddingHorizontal: scale(10),
    height: scale(40),
  },
  textInput: {
    flex: 1,
    fontSize: scale(12),
    height: '100%',
    paddingVertical: 0,
    fontWeight: '500',
    ...Platform.select({
      web: { outlineStyle: 'none' },
    }),
  },
  showPassText: {
    fontSize: scale(11),
    fontWeight: '700',
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: scale(14),
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontSize: scale(11),
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  loginBtn: {
    paddingVertical: scale(11),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(14),
    borderWidth: 1,
  },
  loginBtnText: {
    fontSize: scale(12.5),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  footerNote: {
    fontSize: scale(9.5),
    textAlign: 'center',
    fontWeight: '500',
    marginTop: scale(10),
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    zIndex: 100,
  },
  modalBackdropTap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(14),
    zIndex: 105,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: scale(8),
    borderBottomWidth: 1,
    marginBottom: scale(8),
  },
  modalTitle: {
    fontSize: scale(14),
    fontWeight: '800',
  },
  modalSub: {
    fontSize: scale(10.5),
    lineHeight: scale(15),
    marginBottom: scale(10),
  },
  modalActionBtn: {
    paddingVertical: scale(9),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(4),
  },
  modalActionBtnText: {
    fontSize: scale(11.5),
    fontWeight: '800',
  },
});

export default authStyles;