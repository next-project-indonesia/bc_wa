// WhatsApp Broadcast App - Simplified Version
class WhatsAppBroadcastApp {
    constructor() {
        this.isSending = false;
        this.cancelRequested = false;
        this.currentProgress = 0;
        this.contacts = [];
        this.savedContacts = JSON.parse(localStorage.getItem('whatsapp_contacts') || '[]');
        this.activities = JSON.parse(localStorage.getItem('whatsapp_activities') || '[]');
    }

    initApp() {
        this.loadActivities();
        this.updateWhatsAppStatus();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Auto-save message when typing
        const messageInput = document.getElementById('message');
        if (messageInput) {
            messageInput.addEventListener('input', () => {
                localStorage.setItem('broadcast_message', messageInput.value);
            });
            
            // Load saved message
            const savedMessage = localStorage.getItem('broadcast_message');
            if (savedMessage) {
                messageInput.value = savedMessage;
            }
        }

        // Auto-save URL
        const urlInput = document.getElementById('shareUrl');
        if (urlInput) {
            urlInput.addEventListener('input', () => {
                localStorage.setItem('broadcast_url', urlInput.value);
            });
            
            const savedUrl = localStorage.getItem('broadcast_url');
            if (savedUrl) {
                urlInput.value = savedUrl;
            }
        }
    }

    addContactField() {
        const container = document.getElementById('recipientsContainer');
        const div = document.createElement('div');
        div.className = 'recipient-item';
        div.style.cssText = 'display: flex; gap: 10px; margin-bottom: 10px;';
        
        div.innerHTML = `
            <input type="text" class="form-control phone-input" placeholder="628123456789" style="flex: 1;">
            <button class="btn btn-outline btn-sm" onclick="app.removeRecipient(this)" style="padding: 8px 12px;">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        container.appendChild(div);
        
        // Focus on new input
        const inputs = div.querySelectorAll('.phone-input');
        if (inputs.length > 0) {
            inputs[inputs.length - 1].focus();
        }
    }

    removeRecipient(button) {
        const container = document.getElementById('recipientsContainer');
        const items = container.querySelectorAll('.recipient-item');
        
        if (items.length > 1) {
            button.closest('.recipient-item').remove();
        } else {
            this.showAlert('Minimal harus ada 1 nomor penerima', 'warning');
        }
    }

    importFromCSV() {
        const csvSection = document.getElementById('csvImportSection');
        csvSection.style.display = csvSection.style.display === 'none' ? 'block' : 'none';
    }

    processCSV() {
        const fileInput = document.getElementById('csvFile');
        if (!fileInput.files[0]) {
            this.showAlert('Pilih file CSV terlebih dahulu', 'warning');
            return;
        }

        const file = fileInput.files[0];
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const csvData = e.target.result;
                const lines = csvData.split('\n');
                const container = document.getElementById('recipientsContainer');
                
                // Clear existing inputs
                container.innerHTML = '';
                
                let validCount = 0;
                
                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (!line) continue;
                    
                    const parts = line.split(',');
                    if (parts.length >= 1) {
                        const phone = parts[0].trim();
                        
                        // Validate phone number
                        if (this.validatePhoneNumber(phone)) {
                            this.addContactFieldWithValue(phone);
                            validCount++;
                        }
                    }
                }
                
                if (validCount > 0) {
                    this.showAlert(`Berhasil import ${validCount} nomor dari CSV`, 'success');
                } else {
                    this.showAlert('Tidak ada nomor yang valid dalam CSV', 'warning');
                    // Add one empty field
                    this.addContactField();
                }
                
                // Hide CSV section
                document.getElementById('csvImportSection').style.display = 'none';
                fileInput.value = '';
                
            } catch (error) {
                console.error('Error processing CSV:', error);
                this.showAlert('Gagal memproses file CSV', 'danger');
            }
        };

        reader.readAsText(file);
    }

    addContactFieldWithValue(phone) {
        const container = document.getElementById('recipientsContainer');
        const div = document.createElement('div');
        div.className = 'recipient-item';
        div.style.cssText = 'display: flex; gap: 10px; margin-bottom: 10px;';
        
        div.innerHTML = `
            <input type="text" class="form-control phone-input" value="${phone}" style="flex: 1;">
            <button class="btn btn-outline btn-sm" onclick="app.removeRecipient(this)" style="padding: 8px 12px;">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        container.appendChild(div);
    }

    validatePhoneNumber(phone) {
        const cleaned = phone.replace(/\D/g, '');
        return cleaned.length >= 10 && cleaned.length <= 15;
    }

    loadSavedContacts() {
        if (this.savedContacts.length === 0) {
            this.showAlert('Belum ada kontak yang tersimpan', 'warning');
            return;
        }

        const container = document.getElementById('recipientsContainer');
        container.innerHTML = '';
        
        this.savedContacts.forEach(contact => {
            this.addContactFieldWithValue(contact.phone);
        });
        
        this.showAlert(`Memuat ${this.savedContacts.length} kontak tersimpan`, 'success');
    }

    saveContacts() {
        const inputs = document.querySelectorAll('.phone-input');
        const contacts = [];
        
        inputs.forEach(input => {
            const phone = input.value.trim();
            if (phone && this.validatePhoneNumber(phone)) {
                contacts.push({
                    phone: phone,
                    savedAt: new Date().toISOString()
                });
            }
        });
        
        if (contacts.length > 0) {
            this.savedContacts = contacts;
            localStorage.setItem('whatsapp_contacts', JSON.stringify(contacts));
            this.showAlert(`${contacts.length} kontak berhasil disimpan`, 'success');
        } else {
            this.showAlert('Tidak ada kontak yang valid untuk disimpan', 'warning');
        }
    }

    async sendBroadcast() {
        // Validation
        if (this.isSending) {
            this.showAlert('Sedang mengirim broadcast...', 'warning');
            return;
        }

        if (!window.whatsappConnected) {
            this.showAlert('WhatsApp belum terhubung!', 'danger');
            return;
        }

        const url = document.getElementById('shareUrl').value.trim();
        if (!url) {
            this.showAlert('Masukkan URL yang akan di-share', 'danger');
            return;
        }

        // Get phone numbers
        const inputs = document.querySelectorAll('.phone-input');
        const phones = [];
        
        inputs.forEach(input => {
            const phone = input.value.trim();
            if (phone && this.validatePhoneNumber(phone)) {
                phones.push(phone);
            }
        });

        if (phones.length === 0) {
            this.showAlert('Masukkan minimal 1 nomor penerima', 'danger');
            return;
        }

        // Get settings
        const delay = parseInt(document.getElementById('delay').value) * 1000;
        const limit = parseInt(document.getElementById('limit').value);
        const message = document.getElementById('message').value.trim();

        // Confirm before sending
        if (!confirm(`Kirim broadcast ke ${phones.length} nomor?\n\nDelay: ${delay/1000} detik\nBatas: ${limit} pesan`)) {
            return;
        }

        // Start broadcast
        this.isSending = true;
        this.cancelRequested = false;
        
        // Show progress
        document.getElementById('progressCard').style.display = 'block';
        document.getElementById('sendButton').disabled = true;
        document.getElementById('sendButton').innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';

        // Initialize counters
        let successCount = 0;
        let failedCount = 0;
        const totalCount = Math.min(phones.length, limit);

        this.updateProgress(totalCount, 0, successCount, failedCount);

        // Prepare message
        const fullMessage = message ? `${message}\n\n${url}` : url;

        // Send messages
        for (let i = 0; i < Math.min(phones.length, limit); i++) {
            if (this.cancelRequested) break;

            const phone = phones[i];
            const formattedPhone = this.formatPhoneNumber(phone);

            try {
                // Send via WhatsApp
                await window.sendWhatsAppMessage(formattedPhone, fullMessage);
                successCount++;
                
                // Log success
                this.logActivity('sent', url, phone);
                
            } catch (error) {
                console.error(`Failed to send to ${phone}:`, error);
                failedCount++;
                
                // Log failure
                this.logActivity('failed', url, phone, error.message);
            }

            // Update progress
            const progress = ((i + 1) / totalCount) * 100;
            this.updateProgress(totalCount, progress, successCount, failedCount, i + 1);

            // Delay between messages
            if (i < phones.length - 1 && !this.cancelRequested) {
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        // Save contacts if successful
        if (successCount > 0) {
            this.saveContacts();
        }

        // Show result
        if (this.cancelRequested) {
            this.showAlert(`Broadcast dibatalkan. Berhasil: ${successCount}, Gagal: ${failedCount}`, 'warning');
        } else {
            this.showAlert(`Broadcast selesai! Berhasil: ${successCount}, Gagal: ${failedCount}`, 'success');
        }

        // Reset state
        this.resetBroadcastState();
        
        // Reload activities
        this.loadActivities();
    }

    formatPhoneNumber(phone) {
        let cleaned = phone.replace(/\D/g, '');
        
        // Add Indonesian country code if missing
        if (!cleaned.startsWith('62')) {
            if (cleaned.startsWith('0')) {
                cleaned = '62' + cleaned.substring(1);
            } else {
                cleaned = '62' + cleaned;
            }
        }
        
        return cleaned;
    }

    updateProgress(total, progress, success, failed, current = 0) {
        document.getElementById('totalCount').textContent = total;
        document.getElementById('successCount').textContent = success;
        document.getElementById('failedCount').textContent = failed;
        document.getElementById('remainingCount').textContent = total - current;
        document.getElementById('progressFill').style.width = `${progress}%`;
        document.getElementById('progressPercent').textContent = `${Math.round(progress)}%`;
        document.getElementById('progressText').textContent = `Mengirim ${current}/${total}`;
    }

    cancelBroadcast() {
        if (!this.isSending) return;

        if (confirm('Batalkan broadcast yang sedang berjalan?')) {
            this.cancelRequested = true;
            document.getElementById('cancelButton').innerHTML = '<i class="fas fa-spinner fa-spin"></i> Membatalkan...';
            document.getElementById('cancelButton').disabled = true;
        }
    }

    resetBroadcastState() {
        this.isSending = false;
        this.cancelRequested = false;
        
        document.getElementById('progressCard').style.display = 'none';
        document.getElementById('sendButton').disabled = false;
        document.getElementById('sendButton').innerHTML = '<i class="fas fa-paper-plane"></i> Kirim Sekarang';
        document.getElementById('cancelButton').innerHTML = '<i class="fas fa-stop-circle"></i> Batalkan';
        document.getElementById('cancelButton').disabled = false;
    }

    testMessage() {
        document.getElementById('testModal').style.display = 'flex';
    }

    async sendTestMessage() {
        const phone = document.getElementById('testPhone').value.trim();
        const url = document.getElementById('shareUrl').value.trim();
        const message = document.getElementById('message').value.trim();

        if (!phone) {
            this.showAlert('Masukkan nomor telepon untuk test', 'warning');
            return;
        }

        if (!url) {
            this.showAlert('Masukkan URL terlebih dahulu', 'warning');
            return;
        }

        const formattedPhone = this.formatPhoneNumber(phone);
        const fullMessage = message ? `${message}\n\n${url}` : url;

        try {
            await window.sendWhatsAppMessage(formattedPhone, fullMessage);
            this.showAlert('Test message berhasil dikirim!', 'success');
            this.closeTestModal();
        } catch (error) {
            this.showAlert(`Gagal mengirim test: ${error.message}`, 'danger');
        }
    }

    closeTestModal() {
        document.getElementById('testModal').style.display = 'none';
        document.getElementById('testPhone').value = '';
    }

    logActivity(status, url, phone, error = '') {
        const activity = {
            id: Date.now(),
            date: new Date().toLocaleString('id-ID'),
            url: url,
            phone: phone,
            status: status,
            error: error,
            timestamp: new Date().toISOString()
        };

        this.activities.unshift(activity);
        
        // Keep only last 50 activities
        if (this.activities.length > 50) {
            this.activities = this.activities.slice(0, 50);
        }

        localStorage.setItem('whatsapp_activities', JSON.stringify(this.activities));
    }

    loadActivities() {
        const table = document.getElementById('activityTable');
        
        if (this.activities.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 30px; color: #666;">
                        <i class="fas fa-history fa-2x"></i>
                        <p style="margin-top: 10px;">Belum ada aktivitas</p>
                    </td>
                </tr>
            `;
            return;
        }

        table.innerHTML = '';
        
        this.activities.slice(0, 10).forEach(activity => {
            const statusColor = activity.status === 'sent' ? '#4CAF50' : '#f44336';
            const statusText = activity.status === 'sent' ? 'Berhasil' : 'Gagal';
            
            table.innerHTML += `
                <tr>
                    <td>${activity.date}</td>
                    <td>
                        <div style="max-width: 200px; overflow: hidden; text-overflow: ellipsis;">
                            ${activity.url}
                        </div>
                    </td>
                    <td>${activity.phone}</td>
                    <td>
                        <span style="color: ${statusColor}; font-weight: 500;">
                            ${statusText}
                        </span>
                    </td>
                </tr>
            `;
        });
    }

    clearForm() {
        if (this.isSending) {
            if (!confirm('Broadcast sedang berjalan. Batalkan dan bersihkan form?')) {
                return;
            }
            this.cancelBroadcast();
        }

        document.getElementById('shareUrl').value = '';
        document.getElementById('message').value = '';
        
        const container = document.getElementById('recipientsContainer');
        container.innerHTML = '';
        
        // Add one empty field
        this.addContactField();
        
        this.showAlert('Form berhasil dibersihkan', 'success');
        
        // Clear saved data
        localStorage.removeItem('broadcast_message');
        localStorage.removeItem('broadcast_url');
    }

    showAlert(message, type = 'info') {
        const alertContainer = document.getElementById('alertContainer');
        
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type}`;
        alertDiv.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span>${message}</span>
                <button onclick="this.parentElement.parentElement.remove()" 
                        style="background: none; border: none; cursor: pointer; color: inherit;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;
        
        alertContainer.appendChild(alertDiv);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 5000);
    }

    updateWhatsAppStatus() {
        const statusDiv = document.getElementById('whatsappStatus');
        
        if (window.whatsappConnected) {
            statusDiv.style.background = '#E8F5E9';
            statusDiv.style.color = '#2E7D32';
            statusDiv.innerHTML = `
                <i class="fas fa-check-circle"></i>
                <div>
                    <strong>WhatsApp terhubung</strong>
                    <p style="margin: 5px 0 0; font-size: 14px; opacity: 0.8;">
                        Siap untuk broadcast
                    </p>
                </div>
            `;
        } else {
            statusDiv.style.background = '#FFEBEE';
            statusDiv.style.color = '#C62828';
            statusDiv.innerHTML = `
                <i class="fas fa-times-circle"></i>
                <div>
                    <strong>WhatsApp belum terhubung</strong>
                    <p style="margin: 5px 0 0; font-size: 14px; opacity: 0.8;">
                        Klik "Connect WA" untuk menghubungkan
                    </p>
                </div>
            `;
        }
    }

    async checkWhatsAppStatus() {
        try {
            const connected = await window.checkWhatsAppConnection();
            if (connected) {
                this.showAlert('✅ WhatsApp terhubung dengan baik', 'success');
            } else {
                this.showAlert('❌ WhatsApp belum terhubung', 'danger');
            }
            this.updateWhatsAppStatus();
        } catch (error) {
            this.showAlert('Gagal memeriksa status WhatsApp', 'danger');
        }
    }
}

// Initialize global app instance
const app = new WhatsAppBroadcastApp();

// Global functions
function initApp() {
    app.initApp();
}

function addContactField() {
    app.addContactField();
}

function removeRecipient(button) {
    app.removeRecipient(button);
}

function importFromCSV() {
    app.importFromCSV();
}

function processCSV() {
    app.processCSV();
}

function loadSavedContacts() {
    app.loadSavedContacts();
}

function sendBroadcast() {
    app.sendBroadcast();
}

function cancelBroadcast() {
    app.cancelBroadcast();
}

function testMessage() {
    app.testMessage();
}

function sendTestMessage() {
    app.sendTestMessage();
}

function closeTestModal() {
    app.closeTestModal();
}

function clearForm() {
    app.clearForm();
}

function checkWhatsAppStatus() {
    app.checkWhatsAppStatus();
}

// Logout function
function logout() {
    if (confirm('Yakin ingin logout?')) {
        localStorage.removeItem('whatsapp_connected');
        window.location.href = 'login.html';
    }
}
