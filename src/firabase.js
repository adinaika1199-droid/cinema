// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyBtkPQMFVBCnMW4c57Wn7KF-XR3QpZDdD4",
    authDomain: "green-world-1e951.firebaseapp.com",
    projectId: "green-world-1e951",
    storageBucket: "green-world-1e951.firebasestorage.app",
    messagingSenderId: "996619150820",
    appId: "1:996619150820:web:03dd8d0f35fce63890d3f1",
    measurementId: "G-YY824PNHR8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
getAnalytics(app);
