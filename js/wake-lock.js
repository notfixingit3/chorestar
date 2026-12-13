/* Screen wake lock for shared displays */

import { refreshIcons } from './util.js';

let wakeLock = null;
let isWakeLockActive = false;

export async function initWakeLock() {
    if ('wakeLock' in navigator) {
        document.addEventListener('visibilitychange', async () => {
            if (isWakeLockActive && document.visibilityState === 'visible') {
                await requestWakeLock(true);
            }
        });
    } else {
        const btn = document.getElementById('btn-wake-lock');
        if (btn) {
            btn.style.opacity = '0.5';
            btn.title = "Screen Wake Lock not supported by this browser";
            btn.querySelector('span').innerText = "Unavailable";
        }
    }
}

async function requestWakeLock(silent = false) {
    try {
        wakeLock = await navigator.wakeLock.request('screen');
        isWakeLockActive = true;
        updateWakeLockUI(true);
        console.log("Screen Wake Lock successfully acquired.");
    } catch (err) {
        isWakeLockActive = false;
        updateWakeLockUI(false);
        if (!silent) {
            console.error(`Failed to lock screen wake: ${err.name}, ${err.message}`);
        }
    }
}

function releaseWakeLock() {
    if (wakeLock) {
        wakeLock.release()
            .then(() => {
                wakeLock = null;
                isWakeLockActive = false;
                updateWakeLockUI(false);
                console.log("Screen Wake Lock released manually.");
            });
    }
}

function updateWakeLockUI(isActive) {
    const btn = document.getElementById('btn-wake-lock');
    if (!btn) return;

    const textSpan = btn.querySelector('span');
    const icon = btn.querySelector('[data-lucide]');

    if (isActive) {
        btn.classList.add('active-glow');
        textSpan.innerText = "Screen on";
        if (icon) icon.setAttribute('data-lucide', 'sun-dim');
    } else {
        btn.classList.remove('active-glow');
        textSpan.innerText = "Screen";
        if (icon) icon.setAttribute('data-lucide', 'sun');
    }
    refreshIcons();
}

export function toggleWakeLock() {
    if (!('wakeLock' in navigator)) {
        alert("Screen Wake Lock is not supported by your current browser. You can prevent sleep in your Echo Show's settings or keep a video playing.");
        return;
    }
    if (isWakeLockActive) {
        releaseWakeLock();
    } else {
        requestWakeLock();
    }
}
