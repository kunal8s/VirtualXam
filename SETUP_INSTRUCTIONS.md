# VirtualXAM - Setup and Testing Instructions

## Backend Setup

### 1. Environment Variables
Create a `.env` file in the `Backend` folder with the following variables:

```env
# Database
MONGO_URI=your_mongodb_connection_string

# JWT
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# Email Configuration (for OTP)
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_gmail_app_password
EMAIL_FROM=your_gmail@gmail.com

# Server
PORT=5000

# OTP Configuration (Optional)
OTP_LENGTH=6
OTP_EXPIRY_MINUTES=10
OTP_RESEND_COOLDOWN_SECONDS=30
OTP_MAX_ATTEMPTS=5
```

### 2. Install Dependencies
```bash
cd Backend
npm install
```

### 3. Start Backend Server
```bash
npm start
# or with nodemon for development
npx nodemon server.js
```

The server will run on `http://localhost:5000`

## Frontend Setup

### 1. Environment Variables (Optional)
Create a `.env` file in the `Frontend/virtual-xam` folder:

```env
VITE_API_URL=http://localhost:5000/api
```

If not set, it defaults to `http://localhost:5000/api`

### 2. Install Dependencies
```bash
cd Frontend/virtual-xam
npm install
```

### 3. Start Frontend Development Server
```bash
npm run dev
```

The frontend will run on `http://localhost:5173` (or another port if 5173 is busy)

## Testing Signup and Signin

### Signup Flow (Student/Teacher/Admin)

1. **Navigate to Signup Page**
   - Student: `http://localhost:5173/signup/student`
   - Teacher: `http://localhost:5173/signup/teacher`
   - Admin: `http://localhost:5173/signup/admin`

2. **Step 1: Send OTP**
   - Enter your email address
   - Click "Send OTP"
   - Check your email for the 6-digit OTP

3. **Step 2: Verify OTP**
   - Enter the OTP received in your email
   - Click "Verify OTP"

4. **Step 3: Complete Signup**
   - Enter your full name
   - Enter password (minimum 6 characters)
   - Confirm password
   - Optionally enter phone number (10 digits)
   - Click "Sign Up"
   - You'll be redirected to the appropriate dashboard

### Signin Flow

1. **Navigate to Signin Page**
   - Go to `http://localhost:5173/signin`

2. **Enter Credentials**
   - Enter your registered email
   - Enter your password
   - Click "Sign In"
   - You'll be redirected to your role-specific dashboard

## API Endpoints

### Authentication Endpoints

- `POST /api/auth/send-otp` - Send OTP to email/phone
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/signup-student` - Student signup
- `POST /api/auth/signup-teacher` - Teacher signup
- `POST /api/auth/signup-admin` - Admin signup
- `POST /api/auth/signin` - Sign in (all roles)

## Features Implemented

✅ **Backend:**
- Signup with OTP email verification
- Signin with email and password
- JWT token generation
- Password hashing with bcrypt
- Role-based authentication (student, teacher, admin)
- OTP service with rate limiting and attempt tracking

✅ **Frontend:**
- Signin page with form validation
- Signup pages for all three roles (Student, Teacher, Admin)
- OTP verification flow
- Form validation and error handling
- Responsive design
- Token storage in localStorage
- Role-based routing

## Troubleshooting

### Email Not Sending
- Verify `EMAIL_USER` and `EMAIL_PASS` in `.env`
- For Gmail, use an App Password (not your regular password)
- Check email service logs in console

### Database Connection Issues
- Verify `MONGO_URI` is correct
- Ensure MongoDB is running and accessible
- Check network connectivity

### Frontend Not Connecting to Backend
- Verify backend is running on port 5000
- Check `VITE_API_URL` in frontend `.env`
- Verify CORS settings in backend `server.js`

### OTP Not Received
- Check spam folder
- Verify email configuration
- Check backend logs for errors
- Wait for cooldown period (30 seconds) before resending

## Next Steps

After testing signup and signin:
1. Implement dashboard pages for each role
2. Add protected routes middleware
3. Implement logout functionality
4. Add password reset feature
5. Implement test creation (admin)
6. Implement test taking (student)
7. Implement proctoring (teacher)


