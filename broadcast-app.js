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
            csvContainer.style.display = type === 'csv' ? 'block'
