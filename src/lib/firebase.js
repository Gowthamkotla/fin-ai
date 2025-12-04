import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, updateDoc, arrayUnion } from "firebase/firestore";

// --- YOUR CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyA2vCk1fHx6FML-a01abTjY55BTzTduhEk",
  authDomain: "finai-2.firebaseapp.com",
  projectId: "finai-2",
  storageBucket: "finai-2.firebasestorage.app",
  messagingSenderId: "1096052223414",
  appId: "1:1096052223414:web:d7daa5933d3998e68e6517",
  measurementId: "G-Z04720YVMB"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export the tools
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// --- HELPER FUNCTIONS ---

// 1. Save or Update User Profile (THE MISSING FUNCTION)
export const saveUserProfile = async (uid, data) => {
  const userRef = doc(db, "users", uid);
  // 'merge: true' ensures we update fields without deleting the whole document
  await setDoc(userRef, data, { merge: true });
};

// 2. Initialize New User
export const initializeUser = async (user) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);
  
  if (!userSnap.exists()) {
    const initialData = {
      uid: user.uid,
      name: user.displayName,
      email: user.email,
      walletBalance: 250000, 
      createdAt: new Date().toISOString(),
      transactions: []
    };
    await setDoc(userRef, initialData);
  }
};

// 3. Add Transaction
export const addTransaction = async (uid, transaction) => {
  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, {
    transactions: arrayUnion(transaction)
  });
};