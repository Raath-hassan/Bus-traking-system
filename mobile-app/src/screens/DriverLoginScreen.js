import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { loginAsDriver, registerDriver, formatAuthError } from '../services/authService';
import { theme } from '../theme/theme';

export default function DriverLoginScreen({ navigation }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [assignedBusNumber, setAssignedBusNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your driver email and password.');
      return;
    }
    if (mode === 'register') {
      if (!name.trim() || !assignedBusNumber.trim() || password.length < 6) {
        setError('Enter your name, bus number, valid email, and password (min 6 chars).');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await loginAsDriver(email, password);
      } else {
        await registerDriver({
          name,
          email,
          phone,
          assignedBusNumber,
          password,
        });
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.topNav}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Go back to previous screen"
            >
              <Text style={styles.backArrow}>←</Text>
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.logoBox}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoGlyph}>DRV</Text>
            </View>
            <Text style={styles.brand}>
              {mode === 'login' ? 'Driver Login' : 'Driver Registration'}
            </Text>
            <Text style={styles.subtitle}>TransitPulse Fleet Operations</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, mode === 'login' && styles.toggleBtnActive]}
                onPress={() => {
                  setMode('login');
                  setError('');
                }}
              >
                <Text
                  style={[
                    styles.toggleText,
                    mode === 'login' && styles.toggleTextActive,
                  ]}
                >
                  Driver Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, mode === 'register' && styles.toggleBtnActive]}
                onPress={() => {
                  setMode('register');
                  setError('');
                }}
              >
                <Text
                  style={[
                    styles.toggleText,
                    mode === 'register' && styles.toggleTextActive,
                  ]}
                >
                  Register Driver
                </Text>
              </TouchableOpacity>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {mode === 'register' && (
              <>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Jordan Patel"
                  placeholderTextColor={theme.colors.textMuted}
                />

                <Text style={styles.label}>Phone Number</Text>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+1 555 019 4200"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="phone-pad"
                />

                <Text style={styles.label}>Bus Number</Text>
                <TextInput
                  style={styles.input}
                  value={assignedBusNumber}
                  onChangeText={setAssignedBusNumber}
                  placeholder="BUS-104"
                  placeholderTextColor={theme.colors.textMuted}
                  autoCapitalize="characters"
                />
              </>
            )}

            <Text style={styles.label}>Driver Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="driver@transit.org"
              placeholderTextColor={theme.colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 6 characters"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#020617" />
              ) : (
                <Text style={styles.buttonText}>
                  {mode === 'login' ? 'Login as Driver' : 'Create Driver Account'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkBtn}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.linkText}>Back to Passenger Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  container: { flexGrow: 1, justifyContent: 'center', padding: theme.spacing.lg },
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
  logoBox: { alignItems: 'center', marginBottom: theme.spacing.lg },
  logoIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: theme.colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoGlyph: { color: '#020617', fontWeight: '800', fontSize: 18 },
  brand: { ...theme.typography.h1 },
  subtitle: { ...theme.typography.caption, marginTop: 4 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: theme.colors.success,
  },
  toggleText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  label: { ...theme.typography.caption, marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.colors.textPrimary,
    fontSize: 15,
  },
  button: {
    backgroundColor: theme.colors.success,
    borderRadius: theme.radius.md,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#020617', fontWeight: '800', fontSize: 16 },
  linkBtn: { marginTop: 18, alignItems: 'center', paddingVertical: 6 },
  linkText: { color: theme.colors.primary, fontWeight: '600', fontSize: 14 },
  errorText: {
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderColor: 'rgba(239,68,68,0.35)',
    borderWidth: 1,
    color: '#FCA5A5',
    padding: 12,
    borderRadius: theme.radius.md,
    fontSize: 13,
    marginBottom: 10,
  },
});
