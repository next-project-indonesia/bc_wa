// firebase.js - Optimized for Free Plan
const firebaseConfig = {
  apiKey: "AIzaSyCFao_B1xmb98D7VsLEJDoxp2KxhGg3BYY",
  authDomain: "broadcast-wa-9aac8.firebaseapp.com",
  projectId: "broadcast-wa-9aac8",
  storageBucket: "broadcast-wa-9aac8.firebasestorage.app",
  messagingSenderId: "875622268044",
  appId: "1:875622268044:web:3f20dadb6f87d5595ccfa9",
  measurementId: "G-92WNRXN5L5"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize services (NO STORAGE for Free Plan)
const auth = firebase.auth();
const db = firebase.firestore();

// Optimize for offline usage
db.settings({
  cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED
});

// Enable persistence with error handling
db.enablePersistence()
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      console.log("Multiple tabs open - persistence hanya bisa di satu tab");
    } else if (err.code == 'unimplemented') {
      console.log("Browser tidak support persistence");
    }
  });

// Usage monitor untuk Free Plan limits
const usageMonitor = {
  reads: 0,
  writes: 0,
  startDate: new Date().toDateString(),
  
  logRead() {
    this.reads++;
    this.checkLimits();
  },
  
  logWrite() {
    this.writes++;
    this.checkLimits();
  },
  
  checkLimits() {
    // Free Plan limits: 50K reads, 20K writes per day
    if (this.reads > 45000) {
      console.warn(`⚠️ HAMPIR LIMIT READS: ${this.reads}/50000`);
    }
    if (this.writes > 18000) {
      console.warn(`⚠️ HAMPIR LIMIT WRITES: ${this.writes}/20000`);
    }
  },
  
  resetDaily() {
    const today = new Date().toDateString();
    if (today !== this.startDate) {
      this.reads = 0;
      this.writes = 0;
      this.startDate = today;
    }
  },
  
  getUsage() {
    return {
      reads: this.reads,
      writes: this.writes,
      date: this.startDate
    };
  }
};

// Wrap Firestore operations to monitor usage
const originalGet = firebase.firestore.CollectionReference.prototype.get;
firebase.firestore.CollectionReference.prototype.get = function(options) {
  usageMonitor.logRead();
  return originalGet.call(this, options);
};

const originalAdd = firebase.firestore.CollectionReference.prototype.add;
firebase.firestore.CollectionReference.prototype.add = function(data) {
  usageMonitor.logWrite();
  return originalAdd.call(this, data);
};

// Export untuk global use
window.auth = auth;
window.db = db;
window.usageMonitor = usageMonitor;

// Auto reset usage monitor setiap hari
setInterval(() => usageMonitor.resetDaily(), 60000); // Check setiap menit

console.log("Firebase initialized for Free Plan");