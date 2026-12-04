import React from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme/theme';

/**
 * Shown if an Admin logs in on the mobile app (FR-2).
 */
export default function AdminNoticeScreen() {
  const { profile, logout } = useAuth();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topNav}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={logout}
          accessibilityLabel="Go back to login screen"
        >
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backText}>Back to Login</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Admin Web Dashboard Required</Text>
        <Text style={styles.body}>
          Signed in as {profile?.email || 'Admin'}. Route, stop, and driver management tools are available exclusively on the TransitPulse Web Admin Dashboard.
        </Text>
        <TouchableOpacity style={styles.button} onPress={logout}>
          <Text style={styles.buttonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  topNav: {
    marginBottom: theme.spacing.md,
    alignItems: 'flex-start',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  backArrow: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  backText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: { ...theme.typography.h2, marginBottom: 10 },
  body: { ...theme.typography.body, color: theme.colors.textSecondary, lineHeight: 22 },
  button: {
    marginTop: 22,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: theme.colors.white, fontWeight: '700', fontSize: 15 },
});
