/* Shared pure helpers and small UI utilities */

let toastTimer = null;

export function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>'"]/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[character]);
}

export function safeColor(value) {
    return /^#[0-9a-f]{6}$/i.test(value) ? value : '#4f7cff';
}

export function getTodayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getRelativeDateString(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function friendlyDateLabel(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return '';
    const today = getTodayString();
    if (value === today) return 'Today';
    const [year, month, day] = value.split('-').map(Number);
    const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const todayDate = new Date(todayYear, todayMonth - 1, todayDay);
    const difference = Math.round((date - todayDate) / 86400000);
    if (difference === 1) return 'Tomorrow';
    if (difference < 0) return `${Math.abs(difference)}d overdue`;
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatActivityTime(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const day = getTodayString() === `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
        ? 'Today'
        : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${day} · ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

export function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.innerText = message;
    toast.classList.toggle('error', isError);
    toast.classList.remove('hidden');
    toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 4000);
}

export function showConfirm(title, message) {
    return new Promise((resolve) => {
        const dialog = document.getElementById('dialog-confirm');
        document.getElementById('dialog-title').innerText = title;
        document.getElementById('dialog-message').innerText = message;
        dialog.classList.remove('hidden');

        const btnYes = document.getElementById('dialog-btn-yes');
        const btnNo = document.getElementById('dialog-btn-no');

        const cleanup = (value) => {
            dialog.classList.add('hidden');
            btnYes.onclick = null;
            btnNo.onclick = null;
            resolve(value);
        };

        btnYes.onclick = () => cleanup(true);
        btnNo.onclick = () => cleanup(false);
    });
}

export function initClock() {
    const updateTime = () => {
        const now = new Date();

        let hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;

        document.getElementById('current-time').innerText = `${hours}:${minutes} ${ampm}`;

        const options = { weekday: 'long', month: 'long', day: 'numeric' };
        document.getElementById('current-date').innerText = now.toLocaleDateString('en-US', options);
    };

    updateTime();
    setInterval(updateTime, 1000 * 60);
}

export function canCelebrate() {
    return Boolean(window.confetti) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function celebrate(options) {
    if (canCelebrate()) window.confetti(options);
}

export function celebrateKidCompletion() {
    if (!canCelebrate()) return;
    const duration = 2.5 * 1000;
    const end = Date.now() + duration;

    (function frame() {
        window.confetti({
            particleCount: 5,
            angle: 60,
            spread: 55,
            origin: { x: 0 }
        });
        window.confetti({
            particleCount: 5,
            angle: 120,
            spread: 55,
            origin: { x: 1 }
        });

        if (Date.now() < end) {
            requestAnimationFrame(frame);
        }
    }());
}

export function refreshIcons() {
    if (window.lucide) lucide.createIcons();
}
