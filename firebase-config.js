// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCA5Q12fvF9OLaqGBjsu_Rt3gsR1-1W2wA",
    authDomain: "send-message-a0983.firebaseapp.com",
    projectId: "send-message-a0983",
    storageBucket: "send-message-a0983.firebasestorage.app",
    messagingSenderId: "909629024465",
    appId: "1:909629024465:web:0871e44c5020cc6b39bdf0",
    measurementId: "G-0HFN3D351S"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Enable offline persistence
db.enablePersistence().catch((err) => {
    console.log("Firebase persistence error:", err);
});
