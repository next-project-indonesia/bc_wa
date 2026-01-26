// Broadcast Application Logic
class BroadcastApp {
    constructor() {
        this.contacts = [];
        this.isSending = false;
        this.currentBroadcastId = null;
        this.cancelRequested = false;
        this.currentSection = 'drafts';
        this.csvContacts = [];
        this.uploadedCSV = false;
    }

    async init() {
        // Check authentication
        auth.onAuthStateChanged(async (user) => {
            if (!user) {
                window.location.href = "login.html";
            } else {
                this.updateUserEmail(user.email);
                await this.loadInitialData();
                this.attachEventListeners();
            }
        });

        // Initialize WhatsApp service
        await whatsappService.initialize();
    }

    updateUserEmail(email) {
        document.getElementById('userEmail').innerHTML = `
            <i class="fas fa-user-circle"></i>
            <span>${email}</span>
        `;
    }

    async loadInitialData() {
        await this.loadContacts();
        await this.loadDrafts();
        await this.loadBroadcastHistory();
        this.updateRecipientCount();
        this.updateCharCount();
    }

    attachEventListeners() {
        document.getElementById('messageContent').addEventListener('input', () => {
            this.updateCharCount();
            this.updateRecipientCount();
        });
        
        document.getElementById('groupSelect')?.addEventListener('change', () => this.updateRecipientCount());
        
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('contact-checkbox')) {
                this.updateRecipientCount();
            }
        });
    }

    // Load contacts from Firestore
    async loadContacts() {
        try {
            const userId = auth.currentUser.uid;
            const snapshot = await db.collection('contacts')
                .where('userId', '==', userId)
                .orderBy('name')
                .get();

            this.contacts = [];
            snapshot.forEach(doc => {
                this.contacts.push({
                    id: doc.id,
                    ...doc.data()
                });
            });

            this.renderContactsChecklist();
            this.updateGroups();
            this.updateRecipientCount();

        } catch (error) {
            console.error('Error loading contacts:', error);
            this.showAlert('Gagal memuat kontak', 'danger');
        }
    }

    renderContactsChecklist() {
        const checklist = document.getElementById('contactsChecklist');

        if (this.contacts.length === 0) {
            checklist.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #666;">
                    <i class="fas fa-users-slash fa-2x"></i>
                    <p style="margin-top: 10px;">Belum ada kontak</p>
                    <button class="btn btn-sm" onclick="uploadCSV()" style="margin-top: 10px;">
                        <i class="fas fa-plus"></i> Tambah Kontak via CSV
                    </button>
                </div>
            `;
            return;
        }

        checklist.innerHTML = '';
        this.contacts.forEach(contact => {
            const div = document.createElement('div');
            div.style.padding = '8px 0';
            div.innerHTML = `
                <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                    <input type="checkbox" class="contact-checkbox" 
                           value="${contact.id}" data-phone="${contact.phone}" data-name="${contact.name}">
                    <div style="flex: 1;">
                        <div style="font-weight: 500;">${contact.name || 'No Name'}</div>
                        <div style="font-size: 12px; color: #666;">${contact.phone}</div>
                    </div>
                    <span style="font-size: 12px; color: #888; padding: 2px 8px; background: #f0f0f0; border-radius: 4px;">
                        ${contact.group || 'other'}
                    </span>
                </label>
            `;
            checklist.appendChild(div);
        });
    }

    updateGroups() {
        const groups = [...new Set(this.contacts.map(c => c.group).filter(g => g))];
        const groupSelect = document.getElementById('groupSelect');
        
        if (groupSelect) {
            groupSelect.innerHTML = '<option value="">Semua Grup</option>';
            groups.forEach(group => {
                const count = this.contacts.filter(c => c.group === group).length;
                groupSelect.innerHTML += `
                    <option value="${group}">${group} (${count} kontak)</option>
                `;
            });
        }
    }

    updateCharCount() {
        const textarea = document.getElementById('messageContent');
        const count = textarea.value.length;
        const charCount = document.getElementById('charCount');
        
        if (charCount) {
            charCount.textContent = count;
            
            if (count > 1000) {
                textarea.value = textarea.value.substring(0, 1000);
                charCount.textContent = 1000;
                charCount.style.color = '#f44336';
            } else if (count > 800) {
                charCount.style.color = '#FF9800';
            } else {
                charCount.style.color = '#4CAF50';
            }
        }
    }

    toggleMediaInput() {
        const type = document.getElementById('messageType').value;
        const mediaGroup = document.getElementById('mediaGroup');
        
        if (mediaGroup) {
            mediaGroup.style.display = (type === 'image' || type === 'document') ? 'block' : 'none';
        }
    }

    toggleRecipientSelection() {
        const type = document.querySelector('input[name="recipientType"]:checked').value;
        const selectedContainer = document.getElementById('selectedContactsContainer');
        const csvContainer = document.getElementById('csvContainer');
        
        if (selectedContainer) {
            selectedContainer.style.display = type === 'selected' ? 'block' : 'none';
        }
        
        if (csvContainer) {
            csvContainer.style.display = type === 'csv' ? 'block' : 'none';
        }
        
        this.updateRecipientCount();
    }

    async updateRecipientCount() {
        const type = document.querySelector('input[name="recipientType"]:checked').value;
        let count = 0;
        let estimatedTime = 0;
        
        const delayTime = parseInt(document.getElementById('delayTime').value) || 2000;

        if (type === 'all') {
            count = this.contacts.length;
            estimatedTime = (count * delayTime) / 1000;
        } else if (type === 'selected') {
            const selected = document.querySelectorAll('.contact-checkbox:checked').length;
            count = selected;
            estimatedTime = (count * delayTime) / 1000;
        } else if (type === 'csv') {
            count = this.csvContacts.length;
            estimatedTime = (count * delayTime) / 1000;
        }

        const estimatedRecipients = document.getElementById('estimatedRecipients');
        const estimatedTimeEl = document.getElementById('estimatedTime');
        
        if (estimatedRecipients) {
            estimatedRecipients.textContent = count;
        }
        
        if (estimatedTimeEl) {
            estimatedTimeEl.textContent = `${estimatedTime} detik`;
        }

        // Update connection status
        const connectionStatus = document.getElementById('connectionStatus');
        if (whatsappService.isConnected && connectionStatus) {
            connectionStatus.innerHTML = '<span style="color: #4CAF50;">✅ Terhubung</span>';
        } else if (connectionStatus) {
            connectionStatus.innerHTML = '<span style="color: #f44336;">❌ Tidak terhubung</span>';
        }
    }

    selectAllContacts() {
        const checkboxes = document.querySelectorAll('.contact-checkbox');
        const allChecked = Array.from(checkboxes).every(cb => cb.checked);

        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
        });

        this.updateRecipientCount();
    }

    deselectAllContacts() {
        const checkboxes = document.querySelectorAll('.contact-checkbox');
        checkboxes.forEach(cb => {
            cb.checked = false;
        });
        this.updateRecipientCount();
    }

    insertTemplate() {
        const templates = [
            `Halo {nama},

Kami ingin menginformasikan tentang update terbaru.

Salam,
Tim Support`,

            `Yang terhormat {nama},

Dengan ini kami sampaikan informasi penting.

Terima kasih,
Tim Komunikasi`,

            `Hai {nama},

Promo spesial untuk Anda!

📅 Periode: 1-30 Januari 2024
🎁 Diskon: 20% untuk semua produk

Hubungi kami untuk info lebih lanjut.

Salam,
Tim Marketing`
        ];

        const randomTemplate = templates[Math.floor(Math.random() * templates.length)];
        document.getElementById('messageContent').value = randomTemplate;
        this.updateCharCount();
        this.showAlert('Template dimasukkan', 'success');
    }

    previewMessage() {
        const message = document.getElementById('messageContent').value.trim();
        const modal = document.getElementById('previewModal');
        const content = document.getElementById('previewContent');

        if (!message) {
            this.showAlert('Masukkan pesan terlebih dahulu', 'danger');
            return;
        }

        content.innerHTML = `
            <div style="background: white; padding: 20px; border-radius: 8px; border: 1px solid #ddd; max-width: 400px; margin: 0 auto;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px;">
                    <div style="width: 40px; height: 40px; background: #25D366; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <i class="fab fa-whatsapp" style="color: white;"></i>
                    </div>
                    <div>
                        <div style="font-weight: bold;">WhatsApp Broadcast</div>
                        <div style="font-size: 12px; color: #666;">Sekarang</div>
                    </div>
                </div>
                <div style="background: #E8F5E9; padding: 15px; border-radius: 8px; white-space: pre-wrap;">
                    ${message.replace(/\n/g, '<br>').replace(/{nama}/g, '<strong>[Nama]</strong>')}
                </div>
                <div style="margin-top: 15px; font-size: 12px; color: #666; text-align: center;">
                    📱 Pesan ini akan dikirim sebagai broadcast
                </div>
            </div>
        `;

        modal.style.display = 'flex';
    }

    closePreview() {
        document.getElementById('previewModal').style.display = 'none';
    }

    previewFile() {
        const fileInput = document.getElementById('mediaFile');
        const preview = document.getElementById('filePreview');

        if (!fileInput.files[0]) {
            preview.style.display = 'none';
            return;
        }

        const file = fileInput.files[0];
        const maxSize = 100 * 1024 * 1024; // 100MB

        if (file.size > maxSize) {
            this.showAlert('File terlalu besar. Maksimal 100MB', 'danger');
            fileInput.value = '';
            preview.style.display = 'none';
            return;
        }

        preview.style.display = 'block';

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function (e) {
                preview.innerHTML = `
                    <img src="${e.target.result}" 
                         style="max-width: 200px; max-height: 200px; border-radius: 5px; display: block; margin: 0 auto 10px;">
                    <div style="text-align: center;">
                        <div><strong>${file.name}</strong></div>
                        <div style="font-size: 12px; color: #666;">
                            ${(file.size / 1024).toFixed(2)}KB • ${file.type}
                        </div>
                    </div>
                `;
            };
            reader.readAsDataURL(file);
        } else {
            preview.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <i class="fas fa-file fa-3x" style="color: #666;"></i>
                    <div style="margin-top: 10px;">
                        <div><strong>${file.name}</strong></div>
                        <div style="font-size: 12px; color: #666;">
                            ${(file.size / 1024).toFixed(2)}KB • ${file.type}
                        </div>
                    </div>
                </div>
            `;
        }
    }

    previewCSV() {
        const fileInput = document.getElementById('csvFile');
        const preview = document.getElementById('csvPreview');
        const uploadBtn = document.getElementById('uploadCSVBtn');

        if (!fileInput.files[0]) {
            preview.style.display = 'none';
            uploadBtn.style.display = 'none';
            return;
        }

        const file = fileInput.files[0];
        
        if (!file.name.endsWith('.csv')) {
            this.showAlert('Hanya file CSV yang diperbolehkan', 'danger');
            fileInput.value = '';
            preview.style.display = 'none';
            uploadBtn.style.display = 'none';
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const csvData = e.target.result;
            this.csvContacts = this.parseCSV(csvData);
            
            preview.style.display = 'block';
            preview.innerHTML = `
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <h4 style="margin-bottom: 10px; color: #333;">Preview CSV (${this.csvContacts.length} kontak)</h4>
                    <div style="max-height: 200px; overflow-y: auto;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                            <thead>
                                <tr style="background: #e9ecef;">
                                    <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">No</th>
                                    <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">Nomor</th>
                                    <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">Nama</th>
                                    <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">Grup</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${this.csvContacts.slice(0, 10).map((contact, index) => `
                                    <tr>
                                        <td style="padding: 8px; border: 1px solid #ddd;">${index + 1}</td>
                                        <td style="padding: 8px; border: 1px solid #ddd;">${contact.phone}</td>
                                        <td style="padding: 8px; border: 1px solid #ddd;">${contact.name || '-'}</td>
                                        <td style="padding: 8px; border: 1px solid #ddd;">${contact.group || '-'}</td>
                                    </tr>
                                `).join('')}
                                ${this.csvContacts.length > 10 ? `
                                    <tr>
                                        <td colspan="4" style="padding: 8px; text-align: center; border: 1px solid #ddd;">
                                            ... dan ${this.csvContacts.length - 10} kontak lainnya
                                        </td>
                                    </tr>
                                ` : ''}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
            
            uploadBtn.style.display = 'inline-block';
            this.uploadedCSV = true;
            this.updateRecipientCount();
        };
        
        reader.readAsText(file);
    }

    parseCSV(csvData) {
        const lines = csvData.split('\n');
        const contacts = [];
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const parts = line.split(',');
            if (parts.length >= 2) {
                const phone = parts[0].trim();
                const name = parts[1] ? parts[1].trim() : '';
                const group = parts[2] ? parts[2].trim() : '';
                
                // Validasi nomor telepon
                const validatedPhone = whatsappService.validatePhoneNumber(phone);
                if (validatedPhone) {
                    contacts.push({
                        phone: validatedPhone,
                        name: name,
                        group: group,
                        source: 'csv'
                    });
                }
            }
        }
        
        return contacts;
    }

    async uploadCSV() {
        if (this.csvContacts.length === 0) {
            this.showAlert('Tidak ada kontak yang valid dalam CSV', 'danger');
            return;
        }

        try {
            const userId = auth.currentUser.uid;
            const batch = db.batch();
            
            for (const contact of this.csvContacts) {
                const contactRef = db.collection('contacts').doc();
                batch.set(contactRef, {
                    userId: userId,
                    phone: contact.phone,
                    name: contact.name,
                    group: contact.group || 'csv',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            await batch.commit();
            this.showAlert(`${this.csvContacts.length} kontak berhasil disimpan`, 'success');
            
            // Reload contacts
            await this.loadContacts();
            
            // Reset CSV
            this.csvContacts = [];
            document.getElementById('csvFile').value = '';
            document.getElementById('csvPreview').style.display = 'none';
            document.getElementById('uploadCSVBtn').style.display = 'none';
            
        } catch (error) {
            console.error('Upload CSV error:', error);
            this.showAlert('Gagal menyimpan kontak: ' + error.message, 'danger');
        }
    }

    async sendBroadcast() {
        // Validasi
        if (this.isSending) {
            this.showAlert('Broadcast sedang berjalan', 'warning');
            return;
        }

        if (!whatsappService.isConnected) {
            this.showAlert('WhatsApp belum terhubung!', 'danger');
            return;
        }

        const message = document.getElementById('messageContent').value.trim();
        if (!message) {
            this.showAlert('Masukkan pesan terlebih dahulu', 'danger');
            return;
        }

        // Get recipients
        const recipientType = document.querySelector('input[name="recipientType"]:checked').value;
        let recipients = [];
        
        if (recipientType === 'all') {
            recipients = [...this.contacts];
        } else if (recipientType === 'selected') {
            const selectedCheckboxes = document.querySelectorAll('.contact-checkbox:checked');
            const selectedIds = Array.from(selectedCheckboxes).map(cb => cb.value);
            recipients = this.contacts.filter(c => selectedIds.includes(c.id));
        } else if (recipientType === 'csv') {
            recipients = this.csvContacts;
        }

        if (recipients.length === 0) {
            this.showAlert('Tidak ada penerima yang dipilih', 'danger');
            return;
        }

        // Get sending options
        const delayTime = parseInt(document.getElementById('delayTime').value) || 2000;
        const dailyLimit = parseInt(document.getElementById('dailyLimit').value) || 100;
        const messageType = document.getElementById('messageType').value;
        const mediaFile = document.getElementById('mediaFile').files[0];

        // Validation
        if ((messageType === 'image' || messageType === 'document') && !mediaFile) {
            this.showAlert('Pilih file untuk dikirim', 'danger');
            return;
        }

        // Final confirmation
        if (!confirm(`Kirim broadcast ke ${recipients.length} kontak?\n\nEstimasi waktu: ${(recipients.length * delayTime / 1000).toFixed(0)} detik`)) {
            return;
        }

        // Start broadcast
        this.isSending = true;
        this.cancelRequested = false;

        // Show progress
        document.getElementById('progressCard').style.display = 'block';
        const sendButton = document.getElementById('sendButton');
        sendButton.disabled = true;
        sendButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';

        // Initialize progress
        let successCount = 0;
        let failedCount = 0;
        const totalRecipients = recipients.length;

        this.updateProgressUI(totalRecipients, 0, successCount, failedCount);

        // Create broadcast record
        let broadcastRef;
        try {
            broadcastRef = await db.collection('broadcasts').add({
                userId: auth.currentUser.uid,
                message: message.substring(0, 500),
                messageType: messageType,
                totalContacts: totalRecipients,
                status: 'sending',
                sentAt: firebase.firestore.FieldValue.serverTimestamp(),
                options: {
                    delay: delayTime,
                    dailyLimit: dailyLimit
                }
            });

            this.currentBroadcastId = broadcastRef.id;

        } catch (error) {
            console.error('Error creating broadcast record:', error);
            this.showAlert('Gagal membuat record broadcast', 'danger');
            this.resetBroadcastState();
            return;
        }

        // Send messages
        for (let i = 0; i < recipients.length; i++) {
            if (this.cancelRequested || successCount + failedCount >= dailyLimit) {
                break;
            }

            const contact = recipients[i];
            const personalizedMessage = message.replace(/{nama}/gi, contact.name || '');

            try {
                let result;
                
                if (messageType === 'image' || messageType === 'document') {
                    result = await whatsappService.sendMedia(contact.phone, personalizedMessage, mediaFile);
                } else {
                    result = await whatsappService.sendMessage(contact.phone, personalizedMessage);
                }

                successCount++;

                // Log success
                await db.collection('broadcast_logs').add({
                    broadcastId: this.currentBroadcastId,
                    userId: auth.currentUser.uid,
                    phone: contact.phone,
                    name: contact.name,
                    message: personalizedMessage.substring(0, 200),
                    status: 'sent',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });

            } catch (error) {
                failedCount++;
                console.error(`Gagal kirim ke ${contact.phone}:`, error);

                // Log failure
                await db.collection('broadcast_logs').add({
                    broadcastId: this.currentBroadcastId,
                    userId: auth.currentUser.uid,
                    phone: contact.phone,
                    name: contact.name,
                    message: personalizedMessage.substring(0, 200),
                    status: 'failed',
                    error: error.message.substring(0, 100),
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });

                // Add to error list
                const errorList = document.getElementById('errorList');
                const errorItem = document.createElement('div');
                errorItem.style.padding = '5px 0';
                errorItem.style.borderBottom = '1px solid #eee';
                errorItem.innerHTML = `
                    <div style="font-size: 12px;">
                        <span style="color: #f44336;">❌ ${contact.name || contact.phone}</span>
                        <div style="color: #666;">${error.message.substring(0, 100)}</div>
                    </div>
                `;
                errorList.appendChild(errorItem);
            }

            // Update progress
            const progress = ((i + 1) / totalRecipients) * 100;
            this.updateProgressUI(totalRecipients, progress, successCount, failedCount, i + 1);

            // Delay untuk menghindari rate limiting
            if (i < recipients.length - 1 && !this.cancelRequested) {
                await new Promise(resolve => setTimeout(resolve, delayTime));
            }
        }

        // Update broadcast record
        try {
            const status = this.cancelRequested ? 'cancelled' : 
                          (successCount + failedCount >= dailyLimit) ? 'limited' : 'completed';

            await broadcastRef.update({
                status: status,
                successCount: successCount,
                failedCount: failedCount,
                completedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

        } catch (error) {
            console.error('Error updating broadcast record:', error);
        }

        // Show result
        let resultMessage = '';
        if (this.cancelRequested) {
            resultMessage = `Broadcast dibatalkan. Berhasil: ${successCount}, Gagal: ${failedCount}`;
            this.showAlert(resultMessage, 'warning');
        } else if (successCount + failedCount >= dailyLimit) {
            resultMessage = `Batas harian tercapai. Berhasil: ${successCount}, Gagal: ${failedCount}`;
            this.showAlert(resultMessage, 'warning');
        } else {
            resultMessage = `Broadcast selesai! Berhasil: ${successCount}, Gagal: ${failedCount}`;
            this.showAlert(resultMessage, 'success');
        }

        // Reset state
        this.resetBroadcastState();

        // Reload history
        await this.loadBroadcastHistory();
    }

    updateProgressUI(total, progress, success, failed, current = 0) {
        document.getElementById('progressTotal').textContent = total;
        document.getElementById('progressSuccess').textContent = success;
        document.getElementById('progressFailed').textContent = failed;
        document.getElementById('progressRemaining').textContent = total - current;
        document.getElementById('progressFill').style.width = `${progress}%`;
        document.getElementById('progressPercent').textContent = `${Math.round(progress)}%`;
        
        const progressText = document.getElementById('progressText');
        if (progressText) {
            progressText.textContent = `Mengirim ${current}/${total}`;
        }
    }

    cancelBroadcast() {
        if (!this.isSending) return;

        if (confirm('Batalkan broadcast?')) {
            this.cancelRequested = true;
            const cancelButton = document.getElementById('cancelButton');
            cancelButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Membatalkan...';
            cancelButton.disabled = true;
        }
    }

    resetBroadcastState() {
        this.isSending = false;
        this.currentBroadcastId = null;
        this.cancelRequested = false;

        document.getElementById('progressCard').style.display = 'none';
        const sendButton = document.getElementById('sendButton');
        sendButton.disabled = false;
        sendButton.innerHTML = '<i class="fas fa-paper-plane"></i> Kirim Broadcast';
        
        const cancelButton = document.getElementById('cancelButton');
        cancelButton.innerHTML = '<i class="fas fa-stop-circle"></i> Batalkan';
        cancelButton.disabled = false;

        // Clear progress
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressPercent').textContent = '0%';
        document.getElementById('errorList').innerHTML = '';
    }

    clearForm() {
        if (this.isSending) {
            if (!confirm('Broadcast sedang berjalan. Yakin ingin membatalkan dan membersihkan form?')) {
                return;
            }
            this.cancelBroadcast();
        }

        document.getElementById('broadcastForm').reset();
        document.getElementById('filePreview').style.display = 'none';
        document.getElementById('selectedContactsContainer').style.display = 'none';
        document.getElementById('csvContainer').style.display = 'none';
        document.getElementById('csvPreview').style.display = 'none';
        document.getElementById('uploadCSVBtn').style.display = 'none';
        
        this.csvContacts = [];
        this.updateCharCount();
        this.showAlert('Form berhasil dibersihkan', 'success');
    }

    async saveDraft() {
        const message = document.getElementById('messageContent').value.trim();

        if (!message) {
            this.showAlert('Masukkan pesan terlebih dahulu', 'danger');
            return;
        }

        try {
            const userId = auth.currentUser.uid;

            await db.collection('drafts').add({
                userId: userId,
                message: message,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            this.showAlert('Draft berhasil disimpan', 'success');
            await this.loadDrafts();

        } catch (error) {
            console.error('Error saving draft:', error);
            this.showAlert('Gagal menyimpan draft: ' + error.message, 'danger');
        }
    }

    async loadDrafts() {
        try {
            const userId = auth.currentUser.uid;
            const snapshot = await db.collection('drafts')
                .where('userId', '==', userId)
                .orderBy('updatedAt', 'desc')
                .limit(10)
                .get();

            const draftsTable = document.getElementById('draftsTable');

            if (snapshot.empty) {
                draftsTable.innerHTML = `
                    <tr>
                        <td colspan="3" style="text-align: center; padding: 30px; color: #666;">
                            <i class="fas fa-file-alt fa-2x"></i>
                            <p style="margin-top: 10px;">Belum ada draft</p>
                        </td>
                    </tr>
                `;
                return;
            }

            draftsTable.innerHTML = '';

            snapshot.forEach(doc => {
                const data = doc.data();
                const date = data.updatedAt ? 
                    data.updatedAt.toDate().toLocaleDateString('id-ID') : '-';

                draftsTable.innerHTML += `
                    <tr>
                        <td>
                            <div style="max-width: 300px; overflow: hidden; text-overflow: ellipsis;">
                                ${data.message.substring(0, 100)}...
                            </div>
                        </td>
                        <td>${date}</td>
                        <td class="actions">
                            <button class="btn btn-sm" onclick="broadcastApp.loadDraft('${doc.id}')" 
                                    style="padding: 4px 8px;">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-sm" onclick="broadcastApp.deleteDraft('${doc.id}')" 
                                    style="padding: 4px 8px; background: #f44336; color: white;">
                                <i class="fas fa-trash"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

        } catch (error) {
            console.error('Error loading drafts:', error);
        }
    }

    async loadDraft(draftId) {
        try {
            const doc = await db.collection('drafts').doc(draftId).get();

            if (doc.exists) {
                document.getElementById('messageContent').value = doc.data().message;
                this.updateCharCount();
                this.showAlert('Draft dimuat ke form', 'success');
            }
        } catch (error) {
            console.error('Error loading draft:', error);
            this.showAlert('Gagal memuat draft', 'danger');
        }
    }

    async deleteDraft(draftId) {
        if (!confirm('Hapus draft ini?')) return;

        try {
            await db.collection('drafts').doc(draftId).delete();
            this.showAlert('Draft berhasil dihapus', 'success');
            await this.loadDrafts();
        } catch (error) {
            console.error('Error deleting draft:', error);
            this.showAlert('Gagal menghapus draft', 'danger');
        }
    }

    async loadBroadcastHistory() {
        try {
            const userId = auth.currentUser.uid;
            const snapshot = await db.collection('broadcasts')
                .where('userId', '==', userId)
                .orderBy('sentAt', 'desc')
                .limit(20)
                .get();

            const historyTable = document.getElementById('historyTable');

            if (snapshot.empty) {
                historyTable.innerHTML = `
                    <tr>
                        <td colspan="5" style="text-align: center; padding: 30px; color: #666;">
                            <i class="fas fa-history fa-2x"></i>
                            <p style="margin-top: 10px;">Belum ada riwayat broadcast</p>
                        </td>
                    </tr>
                `;
                return;
            }

            historyTable.innerHTML = '';

            snapshot.forEach(doc => {
                const data = doc.data();
                const date = data.sentAt ? 
                    data.sentAt.toDate().toLocaleDateString('id-ID') : '-';

                const statusColor = data.status === 'completed' ? 'success' :
                                  data.status === 'failed' ? 'danger' :
                                  data.status === 'cancelled' ? 'warning' : 'secondary';

                historyTable.innerHTML += `
                    <tr>
                        <td>${date}</td>
                        <td>
                            <div style="max-width: 200px; overflow: hidden; text-overflow: ellipsis;">
                                ${data.message ? data.message.substring(0, 50) + '...' : '-'}
                            </div>
                        </td>
                        <td>${data.totalContacts || 0}</td>
                        <td>
                            <span class="badge badge-${statusColor}">
                                ${data.status || 'unknown'}
                            </span>
                        </td>
                        <td class="actions">
                            <button class="btn btn-sm" onclick="broadcastApp.viewBroadcast('${doc.id}')"
                                    style="padding: 4px 8px;">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn btn-sm" onclick="broadcastApp.retryBroadcast('${doc.id}')"
                                    style="padding: 4px 8px; background: #2196F3; color: white;">
                                <i class="fas fa-redo"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

        } catch (error) {
            console.error('Error loading history:', error);
        }
    }

    async viewBroadcast(broadcastId) {
        try {
            const doc = await db.collection('broadcasts').doc(broadcastId).get();

            if (doc.exists) {
                const data = doc.data();
                const details = `
                    <h4>Detail Broadcast</h4>
                    <p><strong>Tanggal:</strong> ${data.sentAt ? data.sentAt.toDate().toLocaleString('id-ID') : '-'}</p>
                    <p><strong>Total Kontak:</strong> ${data.totalContacts || 0}</p>
                    <p><strong>Berhasil:</strong> ${data.successCount || 0}</p>
                    <p><strong>Gagal:</strong> ${data.failedCount || 0}</p>
                    <p><strong>Status:</strong> ${data.status || '-'}</p>
                    <p><strong>Tipe Pesan:</strong> ${data.messageType || 'text'}</p>
                    <p><strong>Pesan:</strong><br>${data.message || '-'}</p>
                `;

                this.showAlert(details, 'info');
            }
        } catch (error) {
            console.error('Error viewing broadcast:', error);
            this.showAlert('Gagal memuat detail broadcast', 'danger');
        }
    }

    async retryBroadcast(broadcastId) {
        try {
            const doc = await db.collection('broadcasts').doc(broadcastId).get();
            
            if (doc.exists) {
                const data = doc.data();
                document.getElementById('messageContent').value = data.message || '';
                this.updateCharCount();
                this.showAlert('Pesan broadcast dimuat. Silakan pilih penerima dan kirim ulang.', 'success');
            }
        } catch (error) {
            console.error('Error retrying broadcast:', error);
            this.showAlert('Gagal memuat broadcast', 'danger');
        }
    }

    showSection(section) {
        this.currentSection = section;

        // Update button states
        document.getElementById('btnDrafts').className = 
            section === 'drafts' ? 'btn btn-sm' : 'btn btn-sm btn-outline';
        document.getElementById('btnHistory').className = 
            section === 'history' ? 'btn btn-sm' : 'btn btn-sm btn-outline';

        // Show/hide sections
        document.getElementById('draftsSection').style.display = 
            section === 'drafts' ? 'block' : 'none';
        document.getElementById('historySection').style.display = 
            section === 'history' ? 'block' : 'none';
    }

    showAlert(message, type = 'info') {
        const alertBox = document.getElementById('broadcastAlert');

        alertBox.innerHTML = `
            <div class="alert alert-${type}">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i class="fas fa-${type === 'success' ? 'check-circle' : 
                                      type === 'danger' ? 'exclamation-circle' : 
                                      type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                    <span>${message}</span>
                </div>
                <button onclick="this.parentElement.remove()" 
                        style="background: none; border: none; cursor: pointer; color: inherit;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;

        // Auto hide setelah 5 detik untuk success/warning
        if (type !== 'danger') {
            setTimeout(() => {
                if (alertBox.firstChild) {
                    alertBox.firstChild.remove();
                }
            }, 5000);
        }
    }
}

// Global functions untuk akses dari HTML
async function initWhatsApp() {
    const modal = document.getElementById('qrModal');
    modal.style.display = 'flex';
    
    await whatsappService.generateQR();
}

function closeQRModal() {
    document.getElementById('qrModal').style.display = 'none';
}

async function disconnectWhatsApp() {
    if (confirm('Putuskan koneksi WhatsApp?')) {
        await whatsappService.disconnect();
    }
}

async function checkWhatsAppStatus() {
    const isConnected = await whatsappService.checkConnection();
    if (isConnected) {
        broadcastApp.showAlert('✅ WhatsApp terhubung dengan baik', 'success');
    } else {
        broadcastApp.showAlert('❌ WhatsApp belum terhubung', 'danger');
    }
}

// Initialize app
const broadcastApp = new BroadcastApp();
window.addEventListener('DOMContentLoaded', () => {
    broadcastApp.init();
});

// Global access
window.broadcastApp = broadcastApp;
window.whatsappService = whatsappService;

// Export untuk kebutuhan testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { broadcastApp, whatsappService };
}
