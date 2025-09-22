import { createClient } from '@supabase/supabase-js';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';

// ⚡ Replace with your Supabase project URL and anon key
const SUPABASE_URL = 'https://qvsntpxcbmdtwbmksabm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF2c250cHhjYm1kdHdibWtzYWJtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NTQ1NDAsImV4cCI6MjA3NDAzMDU0MH0.-5avRni2IHKBvFErOKuIXnyvNbPDfT84kNhmDVW2qRo';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please enter both email and password");
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }

    setIsLoading(true);

    try {
      console.log('Attempting login for email:', email.trim());
      
      // Query the students table to check if the user exists
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('email', email.trim().toLowerCase())
        .eq('password', password)
        .single();

      if (error) {
        console.error('Login error:', error);
        if (error.code === 'PGRST116') {
          // No rows returned - invalid credentials
          Alert.alert("Login Failed", "Invalid email or password. Please check your credentials and try again.");
        } else {
          Alert.alert("Login Failed", "An error occurred during login. Please try again.");
        }
      } else if (data) {
        // Successful login
        console.log('Login successful for user:', data.email);
        console.log('Student data:', data);
        
        Alert.alert(
          "Login Successful",
          `Welcome back, ${data.first_name}!`,
          [
            { 
              text: "Continue", 
              onPress: () => {
                // Navigate to dashboard with user email as parameter
                router.replace({
                  pathname: '/',
                  params: { userEmail: data.email }
                });
              }
            }
          ]
        );
      } else {
        Alert.alert("Login Failed", "Invalid email or password. Please check your credentials and try again.");
      }
    } catch (error) {
      console.error('Unexpected login error:', error);
      Alert.alert("Error", "Something went wrong during login. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={loginStyles.container}>
        {/* Fixed Header */}
        <View style={loginStyles.header}>
          <View style={loginStyles.logoContainer}>
            <Text style={loginStyles.logoText}>DMI</Text>
          </View>
          <Text style={loginStyles.headerTitle}>Student Payment Portal</Text>
          <View style={{ width: 40 }}></View>
        </View>

        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={loginStyles.content}
        >
          <View style={loginStyles.loginCard}>
            <Text style={loginStyles.loginTitle}>Sign In</Text>
            <Text style={loginStyles.loginSubtitle}>Enter your credentials to access your account</Text>
            
            <View style={loginStyles.inputContainer}>
              <Text style={loginStyles.inputLabel}>Email</Text>
              <TextInput
                style={loginStyles.input}
                placeholder="Enter your email"
                value={email}
                onChangeText={(text) => setEmail(text.trim())}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!isLoading}
                autoCorrect={false}
                autoComplete="email"
              />
            </View>
            
            <View style={loginStyles.inputContainer}>
              <Text style={loginStyles.inputLabel}>Password</Text>
              <TextInput
                style={loginStyles.input}
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                editable={!isLoading}
                autoComplete="password"
              />
            </View>
            
            <TouchableOpacity 
              style={[loginStyles.loginButton, isLoading && loginStyles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={isLoading}
            >
              <Text style={loginStyles.loginButtonText}>
                {isLoading ? "Signing In..." : "Sign In"}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={loginStyles.registerRedirect}
              onPress={() => router.push('/register')}
              disabled={isLoading}
            >
              <Text style={loginStyles.registerRedirectText}>
                Don't have an account? <Text style={loginStyles.registerRedirectLink}>Register</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </TouchableWithoutFeedback>
  );
};

const loginStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 35,
    backgroundColor: 'white',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF8C00',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loginCard: {
    backgroundColor: 'white',
    width: '100%',
    maxWidth: 400,
    padding: 25,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
    textAlign: 'center',
  },
  loginSubtitle: {
    color: '#777',
    textAlign: 'center',
    marginBottom: 30,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    color: '#555',
    fontWeight: '500',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  loginButton: {
    backgroundColor: '#FF8C00',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  loginButtonDisabled: {
    backgroundColor: '#FFAA66',
  },
  loginButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  registerRedirect: {
    alignItems: 'center',
    marginTop: 20,
  },
  registerRedirectText: {
    color: '#777',
  },
  registerRedirectLink: {
    color: '#FF8C00',
    fontWeight: '500',
  },
});

export default LoginScreen;