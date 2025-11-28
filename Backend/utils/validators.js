// backend/utils/validators.js

/* ------------------------------------------------------
   EMAIL VALIDATION
------------------------------------------------------ */
export const isValidEmail = (email) => {
  if (!email) return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email.toLowerCase());
};


/* ------------------------------------------------------
   PASSWORD STRENGTH VALIDATION
   - minimum 6 chars NOW (for signup)
   - can upgrade to stronger policy later
------------------------------------------------------ */
export const isValidPassword = (password) => {
  if (!password) return false;
  return password.length >= 6;
  
  // FUTURE STRICT POLICY:
  // const regex = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}$/;
  // return regex.test(password);
};


/* ------------------------------------------------------
   PHONE NUMBER VALIDATION
   Only if phone is provided (optional now)
------------------------------------------------------ */
export const isValidPhone = (phone) => {
  if (!phone) return true; // allow empty phone for signup
  const regex = /^[0-9]{10}$/; // Indian 10-digit phone number
  return regex.test(phone);
};


/* ------------------------------------------------------
   NAME VALIDATION
------------------------------------------------------ */
export const isValidName = (name) => {
  if (!name) return false;
  return name.trim().length >= 2;
};


/* ------------------------------------------------------
   ROLE VALIDATION
------------------------------------------------------ */
export const isValidRole = (role) => {
  const allowed = ["student", "teacher", "admin"];
  return allowed.includes(role);
};


/* ------------------------------------------------------
   MASTER VALIDATION FUNCTION (Used in signup)
------------------------------------------------------ */
export const validateSignupInput = ({ name, email, password, phone }) => {
  const errors = {};

  if (!isValidName(name)) {
    errors.name = "Name must be at least 2 characters.";
  }

  if (!isValidEmail(email)) {
    errors.email = "Invalid email format.";
  }

  if (!isValidPassword(password)) {
    errors.password = "Password must be at least 6 characters.";
  }

  if (!isValidPhone(phone)) {
    errors.phone = "Phone must be a valid 10-digit number.";
  }

  return errors;
};
