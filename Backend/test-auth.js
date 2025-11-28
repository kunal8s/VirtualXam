// Simple test script to verify signup and signin endpoints
// Run with: node test-auth.js

import axios from 'axios';

const API_BASE_URL = process.env.API_URL || 'http://localhost:5000/api';

const testEmail = 'test@example.com';
const testPassword = 'test123';
const testName = 'Test User';

async function testAuth() {
  console.log('🧪 Testing Authentication Flow...\n');

  try {
    // Step 1: Send OTP
    console.log('1️⃣ Testing Send OTP...');
    const otpResponse = await axios.post(`${API_BASE_URL}/auth/send-otp`, {
      identifier: testEmail,
      channel: 'email'
    });
    console.log('✅ OTP Sent:', otpResponse.data.message);
    
    // Note: In real testing, you'd need to check email for OTP
    // For now, we'll just verify the endpoint works
    console.log('⚠️  Check your email for OTP to continue testing\n');

    // Step 2: Verify OTP (you'll need to replace with actual OTP from email)
    // const otp = '123456'; // Replace with actual OTP
    // console.log('2️⃣ Testing Verify OTP...');
    // const verifyResponse = await axios.post(`${API_BASE_URL}/auth/verify-otp`, {
    //   identifier: testEmail,
    //   otp: otp
    // });
    // console.log('✅ OTP Verified:', verifyResponse.data.message);

    // Step 3: Signup (uncomment after OTP verification)
    // console.log('3️⃣ Testing Signup...');
    // const signupResponse = await axios.post(`${API_BASE_URL}/auth/signup-student`, {
    //   name: testName,
    //   email: testEmail,
    //   password: testPassword,
    //   identifier: testEmail
    // });
    // console.log('✅ Signup Successful:', signupResponse.data.message);
    // const token = signupResponse.data.token;
    // console.log('Token:', token.substring(0, 20) + '...\n');

    // Step 4: Signin
    // console.log('4️⃣ Testing Signin...');
    // const signinResponse = await axios.post(`${API_BASE_URL}/auth/signin`, {
    //   email: testEmail,
    //   password: testPassword
    // });
    // console.log('✅ Signin Successful:', signinResponse.data.message);
    // console.log('User:', signinResponse.data.user);

    console.log('\n✅ Basic endpoint tests passed!');
    console.log('📝 To complete full testing:');
    console.log('   1. Check email for OTP');
    console.log('   2. Uncomment verification and signup steps');
    console.log('   3. Run signin test');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

// Run test
testAuth();


