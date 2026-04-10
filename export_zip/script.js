// FiveSurface - JavaScript
// Handles dropdowns, notifications, and interactive elements

document.addEventListener('DOMContentLoaded', function() {
    // ============================================
    // DROPDOWN MENUS
    // ============================================
    
    const notifBtn = document.getElementById('notifBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    const userMenu = document.getElementById('userMenu');
    const userDropdown = document.getElementById('userDropdown');
    
    // Toggle notification dropdown
    if (notifBtn && notifDropdown) {
        notifBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            notifDropdown.classList.toggle('show');
            if (userDropdown) userDropdown.classList.remove('show');
        });
    }
    
    // Toggle user dropdown
    if (userMenu && userDropdown) {
        userMenu.addEventListener('click', function(e) {
            e.stopPropagation();
            userDropdown.classList.toggle('show');
            if (notifDropdown) notifDropdown.classList.remove('show');
        });
    }
    
    // Close dropdowns when clicking outside
    document.addEventListener('click', function() {
        if (notifDropdown) notifDropdown.classList.remove('show');
        if (userDropdown) userDropdown.classList.remove('show');
    });
    
    // ============================================
    // MOBILE MENU
    // ============================================
    
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const nav = document.getElementById('nav');
    
    if (mobileMenuBtn && nav) {
        mobileMenuBtn.addEventListener('click', function() {
            nav.classList.toggle('show');
            const icon = this.querySelector('i');
            if (nav.classList.contains('show')) {
                icon.classList.remove('fa-bars');
                icon.classList.add('fa-times');
            } else {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        });
    }
    
    // ============================================
    // LIKE FUNCTIONALITY
    // ============================================
    
    const likeButtons = document.querySelectorAll('.like-btn');
    
    likeButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const icon = this.querySelector('i');
            const countSpan = this.querySelector('span');
            let count = parseInt(countSpan.textContent);
            
            if (this.classList.contains('liked')) {
                this.classList.remove('liked');
                icon.classList.remove('fas');
                icon.classList.add('far');
                count--;
            } else {
                this.classList.add('liked');
                icon.classList.remove('far');
                icon.classList.add('fas');
                count++;
            }
            
            countSpan.textContent = count;
        });
    });
    
    // ============================================
    // REPOST FUNCTIONALITY
    // ============================================
    
    const repostButtons = document.querySelectorAll('.repost-btn');
    
    repostButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const countSpan = this.querySelector('span');
            let count = parseInt(countSpan.textContent);
            
            if (this.classList.contains('reposted')) {
                this.classList.remove('reposted');
                count--;
            } else {
                this.classList.add('reposted');
                count++;
            }
            
            countSpan.textContent = count;
        });
    });
    
    // ============================================
    // BOOKMARK FUNCTIONALITY
    // ============================================
    
    const bookmarkButtons = document.querySelectorAll('.bookmark-btn');
    
    bookmarkButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const icon = this.querySelector('i');
            
            if (this.classList.contains('bookmarked')) {
                this.classList.remove('bookmarked');
                icon.classList.remove('fas');
                icon.classList.add('far');
            } else {
                this.classList.add('bookmarked');
                icon.classList.remove('far');
                icon.classList.add('fas');
            }
        });
    });
    
    // ============================================
    // TABS FUNCTIONALITY
    // ============================================
    
    const tabs = document.querySelectorAll('.tab');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // Remove active from all tabs
            tabs.forEach(t => t.classList.remove('active'));
            // Add active to clicked tab
            this.classList.add('active');
        });
    });
    
    // ============================================
    // CATEGORY DROPDOWN (Custom Select)
    // ============================================
    
    const customSelects = document.querySelectorAll('.custom-select');
    
    customSelects.forEach(select => {
        const trigger = select.querySelector('.select-trigger');
        const options = select.querySelector('.select-options');
        const optionItems = select.querySelectorAll('.select-option');
        
        if (trigger && options) {
            trigger.addEventListener('click', function(e) {
                e.stopPropagation();
                select.classList.toggle('open');
            });
            
            optionItems.forEach(option => {
                option.addEventListener('click', function() {
                    const value = this.dataset.value;
                    const text = this.textContent;
                    trigger.querySelector('span').textContent = text;
                    select.classList.remove('open');
                    
                    // Update hidden input if exists
                    const input = select.querySelector('input[type="hidden"]');
                    if (input) input.value = value;
                });
            });
        }
    });
    
    document.addEventListener('click', function() {
        customSelects.forEach(select => select.classList.remove('open'));
    });
    
    // ============================================
    // MAP PIN PLACEMENT
    // ============================================
    
    const mapImage = document.getElementById('mapImage');
    const pinPlacementBtn = document.getElementById('pinPlacementBtn');
    const positionX = document.getElementById('positionX');
    const positionY = document.getElementById('positionY');
    const pinMarker = document.getElementById('pinMarker');
    let isPlacingPin = false;
    
    if (pinPlacementBtn) {
        pinPlacementBtn.addEventListener('click', function() {
            isPlacingPin = !isPlacingPin;
            this.classList.toggle('active', isPlacingPin);
            this.textContent = isPlacingPin ? 'Cliquez sur la carte' : 'Placer le pin';
            if (mapImage) mapImage.style.cursor = isPlacingPin ? 'crosshair' : 'default';
        });
    }
    
    if (mapImage) {
        mapImage.addEventListener('click', function(e) {
            if (!isPlacingPin) return;
            
            const rect = this.getBoundingClientRect();
            const x = Math.round(((e.clientX - rect.left) / rect.width) * 400);
            const y = Math.round(((e.clientY - rect.top) / rect.height) * 800);
            
            if (positionX) positionX.value = x;
            if (positionY) positionY.value = y;
            
            if (pinMarker) {
                pinMarker.style.left = ((x / 400) * 100) + '%';
                pinMarker.style.top = ((y / 800) * 100) + '%';
                pinMarker.style.display = 'block';
            }
            
            isPlacingPin = false;
            if (pinPlacementBtn) {
                pinPlacementBtn.classList.remove('active');
                pinPlacementBtn.textContent = 'Placer le pin';
            }
            this.style.cursor = 'default';
        });
    }
    
    // ============================================
    // DRAG & DROP FILE UPLOAD
    // ============================================
    
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const previewArea = document.getElementById('previewArea');
    
    if (dropZone && fileInput) {
        dropZone.addEventListener('click', function() {
            fileInput.click();
        });
        
        dropZone.addEventListener('dragover', function(e) {
            e.preventDefault();
            this.classList.add('dragging');
        });
        
        dropZone.addEventListener('dragleave', function() {
            this.classList.remove('dragging');
        });
        
        dropZone.addEventListener('drop', function(e) {
            e.preventDefault();
            this.classList.remove('dragging');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleFile(files[0]);
            }
        });
        
        fileInput.addEventListener('change', function() {
            if (this.files.length > 0) {
                handleFile(this.files[0]);
            }
        });
    }
    
    function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('Veuillez sélectionner une image (PNG, JPG, WEBP)');
            return;
        }
        
        if (file.size > 10 * 1024 * 1024) {
            alert('Fichier trop volumineux. Maximum 10MB.');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            if (previewArea) {
                previewArea.innerHTML = `
                    <img src="${e.target.result}" alt="Preview" style="max-width: 100%; border-radius: 1rem;">
                    <div class="file-info" style="margin-top: 0.5rem; display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; background: rgba(255,255,255,0.05); border-radius: 0.75rem;">
                        <i class="fas fa-image" style="color: #D4AF37;"></i>
                        <span style="flex: 1;">${file.name}</span>
                        <span style="color: #71717A;">${(file.size / 1024 / 1024).toFixed(2)}MB</span>
                    </div>
                `;
                if (dropZone) dropZone.style.display = 'none';
            }
        };
        reader.readAsDataURL(file);
    }
    
    // ============================================
    // PBR MAP SELECTION
    // ============================================
    
    const mapButtons = document.querySelectorAll('.map-btn');
    
    mapButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            this.classList.toggle('selected');
        });
    });
    
    // ============================================
    // MODAL FUNCTIONALITY
    // ============================================
    
    const modals = document.querySelectorAll('.modal-overlay');
    const modalTriggers = document.querySelectorAll('[data-modal]');
    const modalCloses = document.querySelectorAll('.modal-close');
    
    modalTriggers.forEach(trigger => {
        trigger.addEventListener('click', function() {
            const modalId = this.dataset.modal;
            const modal = document.getElementById(modalId);
            if (modal) {
                modal.classList.add('show');
                document.body.style.overflow = 'hidden';
            }
        });
    });
    
    modalCloses.forEach(close => {
        close.addEventListener('click', function() {
            const modal = this.closest('.modal-overlay');
            if (modal) {
                modal.classList.remove('show');
                document.body.style.overflow = '';
            }
        });
    });
    
    modals.forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('show');
                document.body.style.overflow = '';
            }
        });
    });
    
    // ============================================
    // SEARCH FUNCTIONALITY
    // ============================================
    
    const searchInputs = document.querySelectorAll('.search-input');
    
    searchInputs.forEach(input => {
        input.addEventListener('input', function() {
            const query = this.value.toLowerCase();
            const items = document.querySelectorAll('[data-searchable]');
            
            items.forEach(item => {
                const text = item.textContent.toLowerCase();
                item.style.display = text.includes(query) ? '' : 'none';
            });
        });
    });
    
    // ============================================
    // SMOOTH SCROLL
    // ============================================
    
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
    
    // ============================================
    // TOAST NOTIFICATIONS
    // ============================================
    
    window.showToast = function(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('show');
        }, 100);
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };
});

// Console welcome message
console.log('%c FiveSurface ', 'background: #D4AF37; color: #000; font-size: 24px; font-weight: bold; padding: 10px 20px; border-radius: 8px;');
console.log('%c Bienvenue sur FiveSurface! ', 'color: #D4AF37; font-size: 14px;');
