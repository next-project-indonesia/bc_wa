// WhatsApp Service using WhatsApp Web API via external service
class WhatsAppService {
    constructor() {
        this.client = null;
        this.isConnected = false;
        this.sessionData = null;
        this.apiEndpoint = 'https://api.whatsapp.com'; // Ganti dengan API endpoint Anda
        this.apiKey = ''; // API Key Anda
    }

    async initialize() {
        try {
            // Cek session di localStorage
            const savedSession = localStorage.getItem('whatsapp_session');
            if (savedSession) {
                this.sessionData = JSON.parse(savedSession);
                this.isConnected = true;
                this.updateStatusUI(true);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Initialize error:', error);
            return false;
        }
    }

    async generateQR() {
        try {
            // Generate QR code menggunakan QRCode.js
            const qrContainer = document.getElementById('qrCodeContainer');
            
            // Simulasi QR code (dalam implementasi nyata, ini dari server)
            const sessionId = 'session_' + Date.now();
            const qrData = `2@${sessionId}@${Date.now()}@whatsapp`;
            
            // Clear container
            qrContainer.innerHTML = '';
            
            // Generate QR code
            QRCode.toCanvas(qrContainer, qrData, {
                width: 256,
                height: 256,
                margin: 1,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            }, function (error) {
                if (error) {
                    console.error('QR Code error:', error);
                    qrContainer.innerHTML = '<p>Error generating QR code</p>';
                }
            });
            
            // Simpan session
            this.sessionData = {
                sessionId: sessionId,
                qrData: qrData,
                generatedAt: Date.now()
            };
            
            // Simpan di localStorage
            localStorage.setItem('whatsapp_session', JSON.stringify(this.sessionData));
            
            return true;
        } catch (error) {
            console.error('Generate QR error:', error);
            return false;
        }
    }

    async checkConnection() {
        try {
            // Simulasi cek koneksi
            if (this.sessionData) {
                const timeDiff = Date.now() - this.sessionData.generatedAt;
                // Session valid selama 2 menit (dalam implementasi nyata, ini perlu divalidasi dengan server)
                if (timeDiff < 120000) {
                    this.isConnected = true;
                    this.updateStatusUI(true);
                    return true;
                }
            }
            
            this.isConnected = false;
            this.updateStatusUI(false);
            return false;
        } catch (error) {
            console.error('Check connection error:', error);
            this.isConnected = false;
            this.updateStatusUI(false);
            return false;
        }
    }

    async sendMessage(phone, message) {
        try {
            if (!this.isConnected) {
                throw new Error('WhatsApp belum terhubung');
            }

            // Validasi nomor telepon
            const validatedPhone = this.validatePhoneNumber(phone);
            if (!validatedPhone) {
                throw new Error('Format nomor telepon tidak valid');
            }

            // Simulasi pengiriman pesan
            // Dalam implementasi nyata, ini akan mengirim ke API WhatsApp Web
            console.log(`Mengirim pesan ke ${validatedPhone}: ${message}`);
            
            // Simulasi delay pengiriman
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // Simulasi 90% success rate
            const isSuccess = Math.random() < 0.9;
            
            if (!isSuccess) {
                throw new Error('Gagal mengirim pesan');
            }
            
            return {
                success: true,
                messageId: 'msg_' + Date.now(),
                timestamp: new Date().toISOString()
            };
            
        } catch (error) {
            console.error('Send message error:', error);
            throw error;
        }
    }

    async sendMedia(phone, message, mediaFile) {
        try {
            if (!this.isConnected) {
                throw new Error('WhatsApp belum terhubung');
            }

            const validatedPhone = this.validatePhoneNumber(phone);
            if (!validatedPhone) {
                throw new Error('Format nomor telepon tidak valid');
            }

            // Validasi file size
            if (mediaFile.size > 100 * 1024 * 1024) { // 100MB max
                throw new Error('Ukuran file terlalu besar (maks 100MB)');
            }

            // Upload file ke Firebase Storage
            const storageRef = storage.ref();
            const fileRef = storageRef.child(`whatsapp_media/${Date.now()}_${mediaFile.name}`);
            
            const uploadTask = await fileRef.put(mediaFile);
            const downloadURL = await uploadTask.ref.getDownloadURL();

            // Simulasi pengiriman media
            console.log(`Mengirim media ke ${validatedPhone}: ${message} - ${downloadURL}`);
            
            await new Promise(resolve => setTimeout(resolve, 3000));
            
            const isSuccess = Math.random() < 0.85;
            
            if (!isSuccess) {
                throw new Error('Gagal mengirim media');
            }
            
            return {
                success: true,
                messageId: 'media_' + Date.now(),
                timestamp: new Date().toISOString(),
                mediaUrl: downloadURL
            };
            
        } catch (error) {
            console.error('Send media error:', error);
            throw error;
        }
    }

    async disconnect() {
        try {
            // Clear session
            localStorage.removeItem('whatsapp_session');
            this.sessionData = null;
            this.isConnected = false;
            this.updateStatusUI(false);
            
            console.log('WhatsApp disconnected');
            return true;
        } catch (error) {
            console.error('Disconnect error:', error);
            return false;
        }
    }

    validatePhoneNumber(phone) {
        // Remove non-numeric characters
        const cleaned = phone.replace(/\D/g, '');
        
        // Check length
        if (cleaned.length < 10 || cleaned.length > 15) {
            return null;
        }
        
        // Add country code if missing
        let formatted = cleaned;
        if (!formatted.startsWith('62')) {
            formatted = '62' + formatted.replace(/^0+/, '');
        }
        
        return formatted;
    }

    updateStatusUI(connected) {
        const statusDiv = document.getElementById('whatsappStatus');
        const connectionStatus = document.getElementById('connectionStatus');
        
        if (connected) {
            statusDiv.className = 'status-connected';
            statusDiv.innerHTML = `
                <i class="fas fa-check-circle"></i>
                <div>
                    <strong>WhatsApp terhubung</strong>
                    <p style="margin: 5px 0 0; font-size: 14px; opacity: 0.8;">
                        Siap untuk broadcast
                    </p>
                </div>
            `;
            
            if (connectionStatus) {
                connectionStatus.innerHTML = '<span style="color: #4CAF50;">✅ Terhubung</span>';
            }
        } else {
            statusDiv.className = 'status-disconnected';
            statusDiv.innerHTML = `
                <i class="fas fa-times-circle"></i>
                <div>
                    <strong>WhatsApp belum terhubung</strong>
                    <p style="margin: 5px 0 0; font-size: 14px; opacity: 0.8;">
                        Hubungkan WhatsApp terlebih dahulu
                    </p>
                </div>
            `;
            
            if (connectionStatus) {
                connectionStatus.innerHTML = '<span style="color: #f44336;">❌ Tidak terhubung</span>';
            }
        }
    }
}

// Global WhatsApp Service instance
const whatsappService = new WhatsAppService();
