import { createClient } from '@supabase/supabase-js';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';

// Supabase configuration
const SUPABASE_URL = 'https://qvsntpxcbmdtwbmksabm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF2c250cHhjYm1kdHdibWtzYWJtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NTQ1NDAsImV4cCI6MjA3NDAzMDU0MH0.-5avRni2IHKBvFErOKuIXnyvNbPDfT84kNhmDVW2qRo';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DashboardScreen = () => {
  // Use useLocalSearchParams hook to get route parameters
  const params = useLocalSearchParams();
  const userEmail = params.userEmail as string;

  const [studentData, setStudentData] = useState({
    first_name: '',
    last_name: '',
    student_id: '',
    program_name: '',
    email: userEmail || '',
    academic_status: 'Active',
    total_fees: 1200000, // MWK 1,200,000 as specified
    total_paid: 0,
    fees_due: 1200000
  });
  
  // Explicit state for student_id for easier access
  const [currentStudentId, setCurrentStudentId] = useState('');
  
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Start with loading true
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: '',
    amount: ''
  });

  const progressPercentage = Math.min((studentData.total_paid / studentData.total_fees) * 100, 100);

  // Fetch user data and payment history on component mount
  useEffect(() => {
    if (userEmail) {
      fetchStudentData();
    } else {
      // No email provided, redirect to login
      Alert.alert(
        "Authentication Required",
        "Please log in to access the dashboard",
        [
          {
            text: "Login",
            onPress: () => router.push('/explore')
          }
        ]
      );
    }
  }, [userEmail]);

  // Log when student_id changes
  useEffect(() => {
    if (currentStudentId) {
      console.log('Current student_id updated:', currentStudentId);
    }
  }, [currentStudentId]);

  const fetchStudentData = async () => {
    try {
      setIsLoading(true);
      
      if (!userEmail) {
        Alert.alert("Error", "No email provided. Please login again.");
        router.push('/explore');
        return;
      }

      console.log('Fetching data for email:', userEmail);

      // Fetch student details using email
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('email', userEmail)
        .single();

      if (studentError) {
        console.error('Error fetching student data:', studentError);
        Alert.alert(
          "Error", 
          "Failed to fetch student data. Please try logging in again.",
          [
            {
              text: "Login",
              onPress: () => router.push('/explore')
            }
          ]
        );
        return;
      }

      if (!student) {
        console.error('No student found with email:', userEmail);
        Alert.alert(
          "Error", 
          "No student account found with this email address.",
          [
            {
              text: "Register",
              onPress: () => router.push('/register')
            },
            {
              text: "Login",
              onPress: () => router.push('/explore')
            }
          ]
        );
        return;
      }

      // Log the fetched student_id for debugging
      console.log('Fetched student_id:', student.student_id);
      console.log('Student data:', student);

      // Set the current student_id explicitly
      setCurrentStudentId(student.student_id);

      // Fetch payment history using student_id from the fetched student data
      const { data: payments, error: paymentsError } = await supabase
        .from('payments')
        .select('*')
        .eq('student_id', student.student_id)
        .order('payment_date', { ascending: false });

      if (paymentsError) {
        console.error('Error fetching payments:', paymentsError);
        // Don't return here, continue with student data even if payments fail
      }

      // Calculate total paid amount
      const totalPaid = payments?.reduce((sum, payment) => sum + parseFloat(payment.amount), 0) || 0;
      const feesDue = student.total_fees - totalPaid;

      setStudentData({
        ...student,
        total_paid: totalPaid,
        fees_due: feesDue
      });
    } catch (error) {
      console.error('Error fetching data:', error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Logout",
          onPress: () => router.push('/explore')
        }
      ]
    );
  };

  const handlePayment = () => {
    setPaymentModalVisible(true);
  };

  const handlePaymentSubmit = async () => {
    // Validate card details
    if (!cardDetails.cardNumber || !cardDetails.expiryDate || !cardDetails.cvv || !cardDetails.cardholderName || !cardDetails.amount) {
      Alert.alert("Error", "Please fill in all payment details");
      return;
    }

    const paymentAmount = parseFloat(cardDetails.amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      Alert.alert("Error", "Please enter a valid payment amount");
      return;
    }

    if (paymentAmount > studentData.fees_due) {
      Alert.alert("Error", `Payment amount cannot exceed the balance due of MWK${studentData.fees_due.toLocaleString()}`);
      return;
    }

    try {
      setIsLoading(true);

      // Store payment in database using the current student_id
      const studentIdToUse = currentStudentId || studentData.student_id;
      
      if (!studentIdToUse) {
        Alert.alert("Error", "Student ID not found. Please log in again.");
        return;
      }

      console.log('Processing payment for student_id:', studentIdToUse);
      console.log('Payment amount:', paymentAmount);

      const { data, error } = await supabase
        .from('payments')
        .insert([
          {
            student_id: studentIdToUse,
            amount: paymentAmount,
            payment_method: 'card',
            transaction_id: `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            status: 'completed'
          }
        ]);

      if (error) {
        console.error('Error storing payment:', error);
        Alert.alert("Error", "Failed to process payment. Please try again.");
        return;
      }

      // Update student data with new payment
      const newTotalPaid = studentData.total_paid + paymentAmount;
      const newFeesDue = studentData.total_fees - newTotalPaid;

      setStudentData({
        ...studentData,
        total_paid: newTotalPaid,
        fees_due: newFeesDue
      });

      // Close modal and show success
      setPaymentModalVisible(false);
      setSuccessModalVisible(true);
      
      // Reset card details
      setCardDetails({
        cardNumber: '',
        expiryDate: '',
        cvv: '',
        cardholderName: '',
        amount: ''
      });
    } catch (error) {
      console.error('Error processing payment:', error);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = (action: string) => {
    Alert.alert(
      action,
      `${action} feature will be implemented soon.`,
      [{ text: "OK" }]
    );
  };

  // Show loading screen while fetching data
  if (isLoading) {
    return (
      <View style={dashboardStyles.container}>
        <View style={dashboardStyles.header}>
          <View style={dashboardStyles.logoContainer}>
            <Text style={dashboardStyles.logoText}>DMI</Text>
          </View>
          <Text style={dashboardStyles.headerTitle}>Student Dashboard</Text>
          <View style={{ width: 40 }}></View>
        </View>
        
        <View style={dashboardStyles.loadingContainer}>
          <Text style={dashboardStyles.loadingText}>Loading student data...</Text>
        </View>
      </View>
    );
  }

  // Show error screen if no user email
  if (!userEmail) {
    return (
      <View style={dashboardStyles.container}>
        <View style={dashboardStyles.header}>
          <View style={dashboardStyles.logoContainer}>
            <Text style={dashboardStyles.logoText}>DMI</Text>
          </View>
          <Text style={dashboardStyles.headerTitle}>Student Dashboard</Text>
          <TouchableOpacity onPress={() => router.push('/explore')}>
            <Text style={dashboardStyles.logoutText}>Login</Text>
          </TouchableOpacity>
        </View>
        
        <View style={dashboardStyles.loadingContainer}>
          <Text style={dashboardStyles.loadingText}>Please login to access the dashboard</Text>
          <TouchableOpacity 
            style={dashboardStyles.loginPromptButton}
            onPress={() => router.push('/explore')}
          >
            <Text style={dashboardStyles.loginPromptButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={dashboardStyles.container}>
      {/* Fixed Header */}
      <View style={dashboardStyles.header}>
        <View style={dashboardStyles.logoContainer}>
          <Text style={dashboardStyles.logoText}>DMI</Text>
        </View>
        <Text style={dashboardStyles.headerTitle}>Student Dashboard</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={dashboardStyles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Scrollable Content */}
      <ScrollView style={dashboardStyles.scrollContainer}>
        <View style={dashboardStyles.profileSection}>
          <View style={dashboardStyles.profileHeader}>
            <View style={dashboardStyles.profileImagePlaceholder}>
              <Text style={dashboardStyles.profileInitials}>
                {studentData.first_name?.charAt(0) || 'S'}{studentData.last_name?.charAt(0) || 'T'}
              </Text>
            </View>
            <View style={dashboardStyles.profileInfo}>
              <Text style={dashboardStyles.studentName}>
                {studentData.first_name || 'Student'} {studentData.last_name || 'Name'}
              </Text>
              <Text style={dashboardStyles.studentId}>ID: {studentData.student_id || 'N/A'}</Text>
            </View>
          </View>

          <View style={dashboardStyles.detailRow}>
            <Text style={dashboardStyles.detailLabel}>Program:</Text>
            <Text style={dashboardStyles.detailValue}>{studentData.program_name || 'N/A'}</Text>
          </View>
          
          <View style={dashboardStyles.detailRow}>
            <Text style={dashboardStyles.detailLabel}>Email:</Text>
            <Text style={dashboardStyles.detailValue}>{studentData.email || 'N/A'}</Text>
          </View>
          
          <View style={dashboardStyles.detailRow}>
            <Text style={dashboardStyles.detailLabel}>Status:</Text>
            <Text style={[dashboardStyles.detailValue, 
                        { color: studentData.academic_status === 'Active' ? '#4CAF50' : '#F44336' }]}>
              {studentData.academic_status}
            </Text>
          </View>
          
          <View style={dashboardStyles.detailRow}>
            <Text style={dashboardStyles.detailLabel}>Student ID:</Text>
            <Text style={dashboardStyles.detailValue}>
              {currentStudentId || studentData.student_id || 'Loading...'}
            </Text>
          </View>
        </View>

        <View style={dashboardStyles.card}>
          <Text style={dashboardStyles.cardTitle}>Financial Status</Text>
          
          <View style={dashboardStyles.financialItem}>
            <Text style={dashboardStyles.financialLabel}>Total Program Fees:</Text>
            <Text style={dashboardStyles.financialValue}>
              MWK{studentData.total_fees?.toLocaleString() || '0'}
            </Text>
          </View>
          
          <View style={dashboardStyles.financialItem}>
            <Text style={dashboardStyles.financialLabel}>Amount Paid:</Text>
            <Text style={[dashboardStyles.financialValue, {color: '#4CAF50'}]}>
              MWK{studentData.total_paid?.toLocaleString() || '0'}
            </Text>
          </View>
          
          <View style={dashboardStyles.financialItem}>
            <Text style={dashboardStyles.financialLabel}>Balance Due:</Text>
            <Text style={[dashboardStyles.financialValue, 
                        {color: studentData.fees_due > 0 ? '#F44336' : '#4CAF50'}]}>
              MWK{studentData.fees_due?.toLocaleString() || '0'}
            </Text>
          </View>
          
          <View style={dashboardStyles.progressContainer}>
            <Text style={dashboardStyles.progressLabel}>Payment Progress</Text>
            <View style={dashboardStyles.progressBar}>
              <View 
                style={[dashboardStyles.progressFill, 
                       {width: `${progressPercentage}%`}]} 
              />
            </View>
            <Text style={dashboardStyles.progressPercentage}>
              {progressPercentage.toFixed(0)}%
            </Text>
          </View>
          
          {studentData.fees_due > 0 ? (
            <TouchableOpacity 
              style={dashboardStyles.payButton}
              onPress={handlePayment}
            >
              <Text style={dashboardStyles.payButtonText}>Make Payment</Text>
            </TouchableOpacity>
          ) : (
            <View style={dashboardStyles.paymentComplete}>
              <Text style={dashboardStyles.paymentCompleteText}>
                ✓ All fees paid in full
              </Text>
            </View>
          )}
        </View>

        
      </ScrollView>

      {/* Payment Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={paymentModalVisible}
        onRequestClose={() => setPaymentModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={dashboardStyles.modalOverlay}>
            <KeyboardAvoidingView 
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={dashboardStyles.modalContainer}
            >
              <View style={dashboardStyles.modalContent}>
                <Text style={dashboardStyles.modalTitle}>Payment Details</Text>
                
                <TextInput
                  style={dashboardStyles.input}
                  placeholder="Card Number"
                  keyboardType="numeric"
                  value={cardDetails.cardNumber}
                  onChangeText={(text) => setCardDetails({...cardDetails, cardNumber: text})}
                />
                
                <View style={dashboardStyles.rowInputs}>
                  <TextInput
                    style={[dashboardStyles.input, dashboardStyles.halfInput]}
                    placeholder="MM/YY"
                    value={cardDetails.expiryDate}
                    onChangeText={(text) => setCardDetails({...cardDetails, expiryDate: text})}
                  />
                  
                  <TextInput
                    style={[dashboardStyles.input, dashboardStyles.halfInput]}
                    placeholder="CVV"
                    keyboardType="numeric"
                    secureTextEntry={true}
                    value={cardDetails.cvv}
                    onChangeText={(text) => setCardDetails({...cardDetails, cvv: text})}
                  />
                </View>
                
                <TextInput
                  style={dashboardStyles.input}
                  placeholder="Cardholder Name"
                  value={cardDetails.cardholderName}
                  onChangeText={(text) => setCardDetails({...cardDetails, cardholderName: text})}
                />
                
                <TextInput
                  style={dashboardStyles.input}
                  placeholder="Payment Amount (MWK)"
                  keyboardType="numeric"
                  value={cardDetails.amount}
                  onChangeText={(text) => setCardDetails({...cardDetails, amount: text})}
                />
                
                <Text style={dashboardStyles.balanceText}>
                  Balance Due: MWK{studentData.fees_due?.toLocaleString() || '0'}
                </Text>
                
                <View style={dashboardStyles.modalButtons}>
                  <TouchableOpacity 
                    style={[dashboardStyles.modalButton, dashboardStyles.cancelButton]}
                    onPress={() => setPaymentModalVisible(false)}
                  >
                    <Text style={dashboardStyles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[dashboardStyles.modalButton, dashboardStyles.submitButton, isLoading && dashboardStyles.submitButtonDisabled]}
                    onPress={handlePaymentSubmit}
                    disabled={isLoading}
                  >
                    <Text style={dashboardStyles.submitButtonText}>
                      {isLoading ? "Processing..." : `Pay MWK${cardDetails.amount || '0'}`}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Success Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={successModalVisible}
        onRequestClose={() => setSuccessModalVisible(false)}
      >
        <View style={dashboardStyles.modalOverlay}>
          <View style={dashboardStyles.modalContainer}>
            <View style={dashboardStyles.successModalContent}>
              <View style={dashboardStyles.successIcon}>
                <Text style={dashboardStyles.successIconText}>✓</Text>
              </View>
              <Text style={dashboardStyles.successTitle}>Payment Successful!</Text>
              <Text style={dashboardStyles.successMessage}>
                Your payment of MWK{cardDetails.amount ? parseFloat(cardDetails.amount).toLocaleString() : '0'} has been processed successfully.
                {studentData.fees_due <= 0 ? ' All fees are now paid in full!' : ` Remaining balance: MWK${studentData.fees_due.toLocaleString()}`}
              </Text>
              <TouchableOpacity 
                style={dashboardStyles.successButton}
                onPress={() => setSuccessModalVisible(false)}
              >
                <Text style={dashboardStyles.successButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const dashboardStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  scrollContainer: {
    flex: 1,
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
  logoutText: {
    color: '#FF8C00',
    fontWeight: '500',
  },
  profileSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  profileImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FF8C00',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  profileInitials: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  profileInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  studentId: {
    color: '#777',
    marginTop: 5,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  detailLabel: {
    color: '#555',
    fontWeight: '500',
    flex: 1,
  },
  detailValue: {
    color: '#333',
    flex: 2,
    textAlign: 'right',
  },
  card: {
    backgroundColor: 'white',
    margin: 15,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  financialItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  financialLabel: {
    color: '#555',
    flex: 1,
  },
  financialValue: {
    fontWeight: '600',
    textAlign: 'right',
  },
  progressContainer: {
    marginTop: 10,
    marginBottom: 20,
  },
  progressLabel: {
    color: '#555',
    marginBottom: 10,
  },
  progressBar: {
    height: 10,
    backgroundColor: '#eee',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FF8C00',
    borderRadius: 5,
  },
  progressPercentage: {
    textAlign: 'right',
    marginTop: 5,
    color: '#FF8C00',
    fontWeight: '600',
  },
  payButton: {
    backgroundColor: '#FF8C00',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  payButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  paymentComplete: {
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  paymentCompleteText: {
    color: '#4CAF50',
    fontWeight: '500',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  quickAction: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    width: '30%',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  quickActionIcon: {
    marginBottom: 8,
  },
  quickActionIconText: {
    fontSize: 24,
  },
  quickActionText: {
    color: '#555',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    width: '90%',
    maxWidth: 400,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    width: '100%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    fontSize: 16,
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfInput: {
    width: '48%',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  modalButton: {
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    width: '48%',
  },
  cancelButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    color: '#555',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#FF8C00',
  },
  submitButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  submitButtonDisabled: {
    backgroundColor: '#FFAA66',
  },
  balanceText: {
    color: '#555',
    fontSize: 14,
    marginBottom: 15,
    textAlign: 'center',
    fontWeight: '500',
  },
  // Success Modal Styles
  successModalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    width: '100%',
  },
  successIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successIconText: {
    color: 'white',
    fontSize: 30,
    fontWeight: 'bold',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  successMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 25,
    color: '#555',
    lineHeight: 22,
  },
  successButton: {
    backgroundColor: '#FF8C00',
    padding: 15,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  successButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  // Loading Styles
  loadingContainer: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  loadingText: {
    color: '#FF8C00',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 20,
  },
  loginPromptButton: {
    backgroundColor: '#FF8C00',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 150,
  },
  loginPromptButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
export default DashboardScreen;