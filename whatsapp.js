// whatsapp.js - WhatsApp Web Integration
console.log('whatsapp.js loading...');

// Global variables
let whatsappClient = null;
let isConnected = false;
let qrCodeData = null;
let connectionAttempts = 0;
const maxAttempts = 3;
let isInitializing = false;

// Initialize WhatsApp
async function initWhatsApp() {
    console.log('initWhatsApp called');
    
    if (isInitializing) {
        console.log('WhatsApp is already initializing');
        return;
    }
    
    if (isConnected && whatsappClient) {
        showGlobalAlert('WhatsApp sudah terhubung', 'info');
        return;
    }
    
    isInitializing = true;
    
    try {
        showGlobalAlert('Menyiapkan koneksi WhatsApp...', 'info');
        
        // Check if WPPConnect is loaded
        if (typeof WPPConnect === 'undefined') {
            // Load WPPConnect dynamically
            await loadWPPConnect();
        }
        
        // Create WhatsApp session
        whatsappClient = await WPPConnect.create({
            session: 'whatsapp-broadcast-session',
            catchQR: (base64Qr, asciiQR, attempt) => {
                console.log('QR Code received, attempt:', attempt);
                qrCodeData = base64Qr;
                connectionAttempts = attempt;
                
                // Update QR code display
                if (typeof window.updateQRCode === 'function') {
                    window.updateQRCode(base64Qr);
                }
                
                // Show QR code in alert
                showGlobalAlert('Scan QR code dengan WhatsApp di HP Anda', 'info');
            },
            statusFind: (statusSession, session) => {
                console.log('WhatsApp Status:', statusSession);
                
                switch (statusSession) {
                    case 'qrReadSuccess':
                    case 'isLogged':
                        isConnected = true;
                        isInitializing = false;
                        connectionAttempts = 0;
                        updateConnectionStatus(true);
                        saveConnectionStatus(true);
                        showGlobalAlert('WhatsApp berhasil terhubung!', 'success');
                        break;
                        
                    case 'qrReadFail':
                        showGlobalAlert('Gagal membaca QR code. Coba scan lagi.', 'warning');
                        break;
                        
                    case 'autocloseCalled':
                        showGlobalAlert('Sesi WhatsApp ditutup.', 'warning');
                        isConnected = false;
                        isInitializing = false;
                        updateConnectionStatus(false);
                        saveConnectionStatus(false);
                        break;
                        
                    case 'desconnectedMobile':
                        showGlobalAlert('WhatsApp terputus dari HP.', 'danger');
                        isConnected = false;
                        isInitializing = false;
                        updateConnectionStatus(false);
                        saveConnectionStatus(false);
                        break;
                }
            },
            logQR: true,
            disableWelcome: true,
            headless: false, // Show browser window for debugging
            browserArgs: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--disable-gpu'
            ]
        });
        
        console.log('WhatsApp client initialized successfully');
        
        // Setup event listeners
        setupWhatsAppEvents();
        
        // Try to check if already logged in
        setTimeout(async () => {
            try {
                if (whatsappClient) {
                    const isLoggedIn = await whatsappClient.isLoggedIn();
                    console.log('Auto login check:', isLoggedIn);
                    if (isLoggedIn) {
                        isConnected = true;
                        isInitializing = false;
                        updateConnectionStatus(true);
                        saveConnectionStatus(true);
                    }
                }
            } catch (error) {
                console.log('Auto login check failed:', error);
            }
        }, 3000);
        
    } catch (error) {
        console.error('Error initializing WhatsApp:', error);
        isInitializing = false;
        
        let errorMessage = 'Gagal menghubungkan WhatsApp: ';
        if (error.message.includes('Failed to launch')) {
            errorMessage += 'Browser tidak bisa dibuka. Pastikan Anda menggunakan Chrome/Edge terbaru.';
        } else if (error.message.includes('timeout')) {
            errorMessage += 'Timeout. Coba lagi.';
        } else {
            errorMessage += error.message;
        }
        
        showGlobalAlert(errorMessage, 'danger');
        
        // Reset state
        whatsappClient = null;
        isConnected = false;
        updateConnectionStatus(false);
    }
}

// Load WPPConnect dynamically
function loadWPPConnect() {
    return new Promise((resolve, reject) => {
        if (typeof WPPConnect !== 'undefined') {
            console.log('WPPConnect already loaded');
            resolve();
            return;
        }
        
        console.log('Loading WPPConnect...');
        showGlobalAlert('Memuat library WhatsApp...', 'info');
        
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@wppconnect-team/wppconnect@2.5.0/dist/wppconnect.min.js';
        script.onload = () => {
            console.log('WPPConnect loaded successfully');
            showGlobalAlert('Library WhatsApp siap', 'success');
            resolve();
        };
        script.onerror = (error) => {
            console.error('Failed to load WPPConnect:', error);
            showGlobalAlert('Gagal memuat library WhatsApp. Coba muat ulang halaman.', 'danger');
            reject(new Error('Failed to load WPPConnect'));
        };
        
        document.head.appendChild(script);
    });
}

// Setup WhatsApp event listeners
function setupWhatsAppEvents() {
    if (!whatsappClient) return;
    
    // Listen for connection state changes
    whatsappClient.onStateChange((state) => {
        console.log('WhatsApp connection state:', state);
        
        if (state === 'CONNECTED' || state === 'OPENING') {
            isConnected = true;
            updateConnectionStatus(true);
        } else if (state === 'DISCONNECTED') {
            isConnected = false;
            updateConnectionStatus(false);
        }
    });
    
    // Listen for incoming messages (optional)
    whatsappClient.onMessage((message) => {
        console.log('New WhatsApp message:', message);
        // You can add auto-reply logic here if needed
    });
}

// Update connection status
function updateConnectionStatus(connected) {
    isConnected = connected;
    
    // Dispatch event for UI updates
    const event = new CustomEvent('whatsappStatus', {
        detail: { connected: connected }
    });
    window.dispatchEvent(event);
    
    // Update UI directly if function exists
    if (typeof window.updateWhatsAppStatus === 'function') {
        window.updateWhatsAppStatus(connected);
    }
}

// Save connection status to Firestore
async function saveConnectionStatus(connected) {
    if (!auth || !auth.currentUser) return;
    
    try {
        await db.collection('whatsapp_sessions').doc(auth.currentUser.uid).set({
            connected: connected,
            lastUpdate: firebase.firestore.FieldValue.serverTimestamp(),
            userAgent: navigator.userAgent
        }, { merge: true });
    } catch (error) {
        console.error('Error saving connection status:', error);
    }
}

// Check if WhatsApp is connected
function isWhatsAppConnected() {
    return isConnected && whatsappClient !== null;
}

// Send WhatsApp message
async function sendWhatsAppMessage(phone, message) {
    console.log('sendWhatsAppMessage called for:', phone);
    
    if (!isWhatsAppConnected()) {
        throw new Error('WhatsApp belum terhubung. Hubungkan terlebih dahulu.');
    }
    
    if (!whatsappClient.sendText) {
        throw new Error('WhatsApp client tidak memiliki fungsi sendText');
    }
    
    try {
        // Format phone number
        let formattedPhone = phone;
        if (!formattedPhone.includes('@c.us')) {
            // Clean phone number
            formattedPhone = formattedPhone.replace(/\D/g, '');
            
            // Add country code if missing
            if (formattedPhone.startsWith('0')) {
                formattedPhone = '62' + formattedPhone.substring(1);
            } else if (!formattedPhone.startsWith('62')) {
                formattedPhone = '62' + formattedPhone;
            }
            
            formattedPhone = formattedPhone + '@c.us';
        }
        
        console.log('Sending to:', formattedPhone);
        
        // Send message
        const result = await whatsappClient.sendText(formattedPhone, message);
        console.log('Message sent successfully:', result);
        
        // Log to Firestore
        if (auth && auth.currentUser) {
            try {
                await db.collection('message_logs').add({
                    userId: auth.currentUser.uid,
                    phone: phone,
                    message: message.substring(0, 500),
                    status: 'sent',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (logError) {
                console.error('Error logging message:', logError);
            }
        }
        
        return result;
        
    } catch (error) {
        console.error('Error sending WhatsApp message:', error);
        
        // Log error to Firestore
        if (auth && auth.currentUser) {
            try {
                await db.collection('message_logs').add({
                    userId: auth.currentUser.uid,
                    phone: phone,
                    message: message.substring(0, 500),
                    status: 'failed',
                    error: error.message,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (logError) {
                console.error('Error logging error:', logError);
            }
        }
        
        throw error;
    }
}

// Send WhatsApp media
async function sendWhatsAppMedia(phone, message, mediaFile) {
    console.log('sendWhatsAppMedia called for:', phone, 'File:', mediaFile.name);
    
    if (!isWhatsAppConnected()) {
        throw new Error('WhatsApp belum terhubung. Hubungkan terlebih dahulu.');
    }
    
    if (!whatsappClient.sendFile) {
        throw new Error('WhatsApp client tidak memiliki fungsi sendFile');
    }
    
    try {
        // Format phone number
        let formattedPhone = phone;
        if (!formattedPhone.includes('@c.us')) {
            // Clean phone number
            formattedPhone = formattedPhone.replace(/\D/g, '');
            
            // Add country code if missing
            if (formattedPhone.startsWith('0')) {
                formattedPhone = '62' + formattedPhone.substring(1);
            } else if (!formattedPhone.startsWith('62')) {
                formattedPhone = '62' + formattedPhone;
            }
            
            formattedPhone = formattedPhone + '@c.us';
        }
        
        // Convert file to base64
        const base64Data = await fileToBase64(mediaFile);
        
        console.log('Sending media to:', formattedPhone);
        
        // Send media message
        const result = await whatsappClient.sendFile(
            formattedPhone,
            base64Data,
            mediaFile.name,
            message
        );
        
        console.log('Media sent successfully:', result);
        
        // Log to Firestore
        if (auth && auth.currentUser) {
            try {
                await db.collection('message_logs').add({
                    userId: auth.currentUser.uid,
                    phone: phone,
                    message: message.substring(0, 500),
                    status: 'sent',
                    mediaType: mediaFile.type,
                    mediaName: mediaFile.name,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (logError) {
                console.error('Error logging media message:', logError);
            }
        }
        
        return result;
        
    } catch (error) {
        console.error('Error sending WhatsApp media:', error);
        
        // Log error to Firestore
        if (auth && auth.currentUser) {
            try {
                await db.collection('message_logs').add({
                    userId: auth.currentUser.uid,
                    phone: phone,
                    message: message.substring(0, 500),
                    status: 'failed',
                    mediaType: mediaFile.type,
                    mediaName: mediaFile.name,
                    error: error.message,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (logError) {
                console.error('Error logging media error:', logError);
            }
        }
        
        throw error;
    }
}

// Convert file to base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// Disconnect WhatsApp
async function disconnectWhatsApp() {
    try {
        if (whatsappClient) {
            await whatsappClient.logout();
            whatsappClient = null;
            isConnected = false;
            isInitializing = false;
            updateConnectionStatus(false);
            saveConnectionStatus(false);
            showGlobalAlert('WhatsApp berhasil diputuskan', 'success');
        }
    } catch (error) {
        console.error('Error disconnecting WhatsApp:', error);
        showGlobalAlert('Gagal memutuskan WhatsApp', 'danger');
    }
}

// Check connection status
async function checkConnection() {
    if (!whatsappClient) {
        return { connected: false, message: 'WhatsApp client not initialized' };
    }
    
    try {
        const isLoggedIn = await whatsappClient.isLoggedIn();
        return { 
            connected: isLoggedIn, 
            message: isLoggedIn ? 'Terhubung' : 'Terputus' 
        };
    } catch (error) {
        return { connected: false, message: error.message };
    }
}

// Show global alert
function showGlobalAlert(message, type = 'info') {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `alert alert-${type}`;
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        min-width: 300px;
        max-width: 400px;
        animation: slideIn 0.3s ease;
    `;
    
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
            <i class="fas fa-${type === 'success' ? 'check-circle' : 
                             type === 'danger' ? 'exclamation-circle' : 
                             type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" 
                style="background: none; border: none; cursor: pointer; color: inherit;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 5000);
}

// Format phone number helper
function formatPhoneNumber(phone) {
    let cleaned = phone.replace(/\D/g, '');
    
    if (cleaned.startsWith('0')) {
        cleaned = '62' + cleaned.substring(1);
    } else if (!cleaned.startsWith('62')) {
        cleaned = '62' + cleaned;
    }
    
    return cleaned;
}

// Export functions globally
window.initWhatsApp = initWhatsApp;
window.sendWhatsAppMessage = sendWhatsAppMessage;
window.sendWhatsAppMedia = sendWhatsAppMedia;
window.isWhatsAppConnected = isWhatsAppConnected;
window.disconnectWhatsApp = disconnectWhatsApp;
window.checkConnection = checkConnection;
window.showGlobalAlert = showGlobalAlert;
window.formatPhoneNumber = formatPhoneNumber;

// Add CSS for animations if not exists
if (!document.querySelector('#whatsapp-animations')) {
    const style = document.createElement('style');
    style.id = 'whatsapp-animations';
    style.textContent = `
        @keyframes slideIn {
            from {
                opacity: 0;
                transform: translateY(-20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `;
    document.head.appendChild(style);
}

console.log('whatsapp.js loaded successfully');

// Auto-initialize if we detect WPPConnect is available
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, checking for auto-init');
    
    // Check if we should auto-connect (after login)
    setTimeout(() => {
        if (auth && auth.currentUser) {
            // Check if we have a previous session
            db.collection('whatsapp_sessions').doc(auth.currentUser.uid).get()
                .then(doc => {
                    if (doc.exists && doc.data().connected) {
                        console.log('Previous WhatsApp session found, auto-connecting...');
                        // Don't auto-connect immediately, let user click connect
                    }
                })
                .catch(error => {
                    console.error('Error checking previous session:', error);
                });
        }
    }, 2000);
});