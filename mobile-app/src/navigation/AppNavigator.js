import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import DriverLoginScreen from '../screens/DriverLoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import DriverScreen from '../screens/DriverScreen';
import PassengerScreen from '../screens/PassengerScreen';
import AdminNoticeScreen from '../screens/AdminNoticeScreen';
import { theme } from '../theme/theme';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="DriverLogin" component={DriverLoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : role === 'driver' ? (
          <Stack.Screen name="Driver" component={DriverScreen} />
        ) : role === 'admin' ? (
          <Stack.Screen name="AdminNotice" component={AdminNoticeScreen} />
        ) : (
          <Stack.Screen name="Passenger" component={PassengerScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
