// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD5VnP5mDPFYb_f8M3Etk5VW8OOnxrklwc",
  authDomain: "dmi-project-87c08.firebaseapp.com",
  projectId: "dmi-project-87c08",
  storageBucket: "dmi-project-87c08.firebasestorage.app",
  messagingSenderId: "627925668067",
  appId: "1:627925668067:web:f10e39f0cd215c75b6f5d6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const db = getFirestore(app);
export const auth = getAuth(app);

export default app;
