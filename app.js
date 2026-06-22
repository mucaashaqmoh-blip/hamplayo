/* ==========================================================================
   HAMBALYO - APPLICATION LOGIC & REAL-TIME SYNC
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const form = document.getElementById('message-form');
    const guestNameInput = document.getElementById('guest-name');
    const guestMessageInput = document.getElementById('guest-message');
    const relationshipTagInput = document.getElementById('relationship-tag');
    const badgeButtons = document.querySelectorAll('.badge-btn');
    const charCounter = document.getElementById('char-counter');
    const cardsGrid = document.getElementById('cards-grid');
    const emptyState = document.getElementById('empty-state');
    const messageCountEl = document.getElementById('message-count');
    const canvas = document.getElementById('celebration-canvas');
    const ctx = canvas.getContext('2d');

    // Error Message Elements
    const nameError = document.getElementById('name-error');
    const tagError = document.getElementById('tag-error');
    const messageError = document.getElementById('message-error');

    // State
    let messages = [];
    const STORAGE_KEY = 'hambalyo_messages';

    // BroadcastChannel for Real-time Synchronization between tabs/windows
    const syncChannel = new BroadcastChannel('hambalyo_realtime_sync');

    // Mock initial wedding wishes for Somali culture
    const mockMessages = [
        {
            id: 'mock-1',
            authorName: 'Aamina Ibraahim (Hooyo)',
            relationshipTag: 'Waalid',
            content: 'Nolosha ku wada bashaasha, gacantana isu qabsada jacayl iyo is-ixtiraam. Guurkiinna ha noqdo kii lagu badhaadho, wiil iyo gabadh kala hela. Waxaan idiin rajeynayaa farxad aan dhammaaneyn.',
            createdAt: Date.now() - 3600000 * 24 // 1 day ago
        },
        {
            id: 'mock-2',
            authorName: 'Eng. Cabdiwali Cali',
            relationshipTag: 'Saaxib',
            content: 'Guurkiinnu ha noqdo kii lagu nastee, nabad iyo caano ku wada nolaada! Farxad weyn ayay ii tahay inaan arko saaxiibkayga qaaliga ah oo maanta dhammaystiray nuska diintiisa.',
            createdAt: Date.now() - 3600000 * 5 // 5 hours ago
        },
        {
            id: 'mock-3',
            authorName: 'Xaliimo Cumar',
            relationshipTag: 'Walal',
            content: 'Aad iyo aad ayaan idiinku faraxsanahay walaalahayga qaaliga ah. Rabbigiinna ha idiin barakeeyo reerkiinna cusub, gurigiinna ha noqdo mid buuxa naxariis, jacayl iyo barwaaqo joogto ah.',
            createdAt: Date.now() - 1800000 // 30 mins ago
        }
    ];

    /* --- Confetti Engine --- */
    let animationFrameId = null;
    let particles = [];
    const colors = [
        '#58111A', // Burgundy
        '#C5A059', // Gold
        '#E5D3B3', // Soft Gold Light
        '#F4EBEB', // Pastel Pink/Ivory
        '#D4AF37'  // Deep Gold
    ];

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    class ConfettiParticle {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.size = Math.random() * 8 + 6;
            this.color = colors[Math.floor(Math.random() * colors.length)];
            
            // Random velocities
            const angle = Math.random() * Math.PI * 2;
            const force = Math.random() * 12 + 6;
            this.vx = Math.cos(angle) * force;
            this.vy = Math.sin(angle) * force - 6; // Tendency to go upwards first
            
            this.rotation = Math.random() * 360;
            this.rotationSpeed = Math.random() * 8 - 4;
            this.opacity = 1;
            this.gravity = 0.25;
            this.drag = 0.96;
        }

        update() {
            this.vx *= this.drag;
            this.vy = (this.vy + this.gravity) * this.drag;
            this.x += this.vx;
            this.y += this.vy;
            this.rotation += this.rotationSpeed;
            this.opacity -= 0.015;
        }

        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate((this.rotation * Math.PI) / 180);
            ctx.globalAlpha = this.opacity;
            ctx.fillStyle = this.color;
            // Draw a rectangular confetti strip
            ctx.fillRect(-this.size / 2, -this.size / 4, this.size, this.size / 2);
            ctx.restore();
        }
    }

    function spawnConfetti(x, y) {
        // Stop any running animation
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }
        particles = [];
        // Spawn 150 particles
        for (let i = 0; i < 150; i++) {
            particles.push(new ConfettiParticle(x, y));
        }
        animateConfetti();
    }

    function animateConfetti() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Filter out dead particles
        particles = particles.filter(p => p.opacity > 0);
        
        particles.forEach(p => {
            p.update();
            p.draw();
        });

        if (particles.length > 0) {
            animationFrameId = requestAnimationFrame(animateConfetti);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            animationFrameId = null;
        }
    }

    /* --- Form Validation and Interactions --- */

    // Relationship Badges click handler
    badgeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const value = btn.getAttribute('data-value');
            
            // Toggle selection styling
            badgeButtons.forEach(b => {
                b.setAttribute('aria-checked', 'false');
            });
            btn.setAttribute('aria-checked', 'true');
            
            // Set hidden field value and trigger validation reset
            relationshipTagInput.value = value;
            clearError(tagError, btn.parentElement.parentElement);

            // Autosave selection
            sessionStorage.setItem('hambalyo_autosave_tag', value);
        });
    });

    // Character Counter for Textarea and Autosave
    guestMessageInput.addEventListener('input', () => {
        const length = guestMessageInput.value.length;
        charCounter.textContent = `${length} / 500`;
        
        if (length > 0) {
            clearError(messageError, guestMessageInput.parentElement);
        }
        sessionStorage.setItem('hambalyo_autosave_msg', guestMessageInput.value);
    });

    guestNameInput.addEventListener('input', () => {
        if (guestNameInput.value.trim().length > 0) {
            clearError(nameError, guestNameInput.parentElement);
        }
        sessionStorage.setItem('hambalyo_autosave_name', guestNameInput.value);
    });

    // Restore autosaved values if they exist
    const autosaveName = sessionStorage.getItem('hambalyo_autosave_name');
    const autosaveMsg = sessionStorage.getItem('hambalyo_autosave_msg');
    const autosaveTag = sessionStorage.getItem('hambalyo_autosave_tag');

    if (autosaveName) {
        guestNameInput.value = autosaveName;
    }
    if (autosaveMsg) {
        guestMessageInput.value = autosaveMsg;
        charCounter.textContent = `${autosaveMsg.length} / 500`;
    }
    if (autosaveTag) {
        relationshipTagInput.value = autosaveTag;
        badgeButtons.forEach(btn => {
            if (btn.getAttribute('data-value') === autosaveTag) {
                btn.setAttribute('aria-checked', 'true');
            }
        });
    }

    // Display error message helper
    function showError(element, container, message) {
        element.textContent = message;
        element.classList.add('visible');
        container.classList.add('has-error');
    }

    // Clear error message helper
    function clearError(element, container) {
        element.textContent = '';
        element.classList.remove('visible');
        container.classList.remove('has-error');
    }

    // Input sanitization to prevent XSS
    function sanitize(str) {
        const temp = document.createElement('div');
        temp.textContent = str;
        return temp.innerHTML;
    }

    // Format Date beautifully
    function formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHrs = Math.floor(diffMins / 60000);

        // If very recent
        if (diffMins < 1) return 'Hada';
        if (diffMins < 60) return `${diffMins} daqiiqo ka hor`;
        if (diffHrs < 24) return `${diffHrs} saacadood ka hor`;

        // Default formatting
        const months = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ];
        const day = date.getDate();
        const month = months[date.getMonth()];
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');

        return `${day} ${month} ${year}, ${hours}:${minutes}`;
    }

    /* --- Message List Rendering & State Management --- */

    // Load messages from sessionStorage or load mock data if empty
    function loadMessages() {
        try {
            const stored = sessionStorage.getItem(STORAGE_KEY);
            if (stored) {
                messages = JSON.parse(stored);
            } else {
                // If it is the first load of the session, prepopulate with beautiful mock wishes
                messages = [...mockMessages];
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
            }
        } catch (e) {
            console.error('Error reading sessionStorage:', e);
            messages = [...mockMessages];
        }
        
        // Sort reverse chronological
        messages.sort((a, b) => b.createdAt - a.createdAt);
        renderWall();
    }

    // Save current messages to sessionStorage
    function saveMessages() {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
        } catch (e) {
            console.error('Error writing to sessionStorage:', e);
        }
    }

    // Render message board cards
    function renderWall() {
        cardsGrid.innerHTML = '';
        messageCountEl.textContent = messages.length;

        if (messages.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');
            messages.forEach(msg => {
                const card = createCardElement(msg);
                cardsGrid.appendChild(card);
            });
        }
    }

    // Helper to generate Card DOM Element
    function createCardElement(msg) {
        const card = document.createElement('article');
        card.className = 'message-card';
        card.id = `card-${msg.id}`;

        // Card Header (Author + Relationship)
        const header = document.createElement('div');
        header.className = 'card-header';

        const name = document.createElement('h3');
        name.className = 'author-name';
        name.textContent = msg.authorName;

        const badge = document.createElement('span');
        badge.className = 'rel-badge';
        badge.textContent = msg.relationshipTag;

        header.appendChild(name);
        header.appendChild(badge);

        // Card Body (Message Text)
        const body = document.createElement('div');
        body.className = 'card-body';
        body.textContent = msg.content;

        // Card Footer (Timestamp)
        const footer = document.createElement('div');
        footer.className = 'card-footer';

        const date = document.createElement('span');
        date.className = 'card-date';
        date.textContent = formatDate(msg.createdAt);

        footer.appendChild(date);

        card.appendChild(header);
        card.appendChild(body);
        card.appendChild(footer);

        return card;
    }

    // Add new message into state, save, and prepending animate it
    function addNewMessage(newMsg) {
        // Prevent duplicate IDs
        if (messages.some(m => m.id === newMsg.id)) return;

        messages.unshift(newMsg);
        saveMessages();

        // Remove empty state if present
        emptyState.classList.add('hidden');
        messageCountEl.textContent = messages.length;

        // Create card element and prepend to grid
        const newCard = createCardElement(newMsg);
        cardsGrid.insertBefore(newCard, cardsGrid.firstChild);

        // Highlight/Focus entry anim
        newCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    /* --- Form Submission Processing --- */

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        let isValid = true;
        const nameVal = guestNameInput.value.trim();
        const tagVal = relationshipTagInput.value;
        const msgVal = guestMessageInput.value.trim();

        // 1. Validate Name
        if (!nameVal) {
            showError(nameError, guestNameInput.parentElement, 'Fadlan qor magacaaga.');
            isValid = false;
        } else {
            clearError(nameError, guestNameInput.parentElement);
        }

        // 2. Validate Relationship Tag
        if (!tagVal) {
            showError(tagError, relationshipTagInput.parentElement.parentElement, 'Fadlan dooro xiriirka aad la leedahay arooska.');
            isValid = false;
        } else {
            clearError(tagError, relationshipTagInput.parentElement.parentElement);
        }

        // 3. Validate Message Content
        if (!msgVal) {
            showError(messageError, guestMessageInput.parentElement, 'Fadlan qor farriintaada hambalyada.');
            isValid = false;
        } else if (msgVal.length > 500) {
            showError(messageError, guestMessageInput.parentElement, 'Farriintaadu waa in aysan ka badan 500 xaraf.');
            isValid = false;
        } else {
            clearError(messageError, guestMessageInput.parentElement);
        }

        if (!isValid) return;

        // Construct message object
        const newMessage = {
            id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
            authorName: sanitize(nameVal),
            relationshipTag: tagVal,
            content: sanitize(msgVal),
            createdAt: Date.now()
        };

        // Add locally
        addNewMessage(newMessage);

        // Broadcast to other tabs
        syncChannel.postMessage({
            type: 'NEW_MESSAGE',
            data: newMessage
        });

        // Trigger particle celebration centered on the submission form
        const rect = form.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        spawnConfetti(centerX, centerY);

        // Reset form
        form.reset();
        badgeButtons.forEach(btn => btn.setAttribute('aria-checked', 'false'));
        charCounter.textContent = '0 / 500';

        // Clear autosave values
        sessionStorage.removeItem('hambalyo_autosave_name');
        sessionStorage.removeItem('hambalyo_autosave_msg');
        sessionStorage.removeItem('hambalyo_autosave_tag');
    });

    /* --- Real-time Sync Event Listeners --- */
    syncChannel.onmessage = (event) => {
        const { type, data } = event.data;
        if (type === 'NEW_MESSAGE' && data) {
            addNewMessage(data);
        }
    };

    // Initialize messages list
    loadMessages();

    // Auto-update times periodically
    setInterval(() => {
        const cards = document.querySelectorAll('.message-card');
        cards.forEach(card => {
            const cardId = card.id.replace('card-', '');
            const msg = messages.find(m => m.id === cardId);
            if (msg) {
                const dateEl = card.querySelector('.card-date');
                if (dateEl) {
                    dateEl.textContent = formatDate(msg.createdAt);
                }
            }
        });
    }, 30000); // every 30 seconds
});
