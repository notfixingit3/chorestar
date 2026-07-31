/* Parent PIN unlock pad and security controls */

import {
    applyServerEnvelope,
    pinEnabled,
    setPinEnabled
} from './state.js';
import { showConfirm, showToast } from './util.js';

let pinBuffer = '';
let targetSettingsTab = 'kids';
let onUnlockSuccess = null;

/** Called after a successful PIN unlock with the requested settings tab. */
export function setPinUnlockHandler(handler) {
    onUnlockSuccess = handler;
}

export async function saveParentPin() {
    const pinInput = document.getElementById('parent-pin-input');
    const pin = pinInput.value.trim();

    if (pin.length !== 4 || isNaN(pin)) {
        showToast('Enter exactly four digits.', true);
        return;
    }

    try {
        const response = await fetch('/api/admin/pin', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'PIN could not be saved');
        setPinEnabled(true);
        if (result.state) applyServerEnvelope(result, false);
        updatePinSecurityUI();
        document.getElementById('settings-modal').classList.add('hidden');
        showToast('Parent PIN enabled. Unlock Manage to make changes.');
    } catch (error) {
        showToast(error.message, true);
    }
}

export async function disableParentPin() {
    const confirmed = await showConfirm("Disable Security PIN?", "Are you sure you want to disable the Settings lock? Anyone will be able to edit chores and points.");
    if (confirmed) {
        try {
            const response = await fetch('/api/admin/pin', { method: 'DELETE' });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'PIN could not be disabled');
            setPinEnabled(false);
            if (result.state) applyServerEnvelope(result, false);
            updatePinSecurityUI();
            showToast('Parent PIN disabled.');
        } catch (error) {
            showToast(error.message, true);
        }
    }
}

export function updatePinSecurityUI() {
    const pinInput = document.getElementById('parent-pin-input');
    const btnSave = document.getElementById('btn-save-pin');
    const btnDisable = document.getElementById('btn-disable-pin');
    if (!pinInput || !btnSave || !btnDisable) return;

    if (pinEnabled) {
        pinInput.value = '0000';
        pinInput.disabled = true;
        btnSave.classList.add('hidden');
        btnDisable.classList.remove('hidden');
    } else {
        pinInput.value = '';
        pinInput.disabled = false;
        btnSave.classList.remove('hidden');
        btnDisable.classList.add('hidden');
    }
}

export function openPinModal(targetTab = 'kids') {
    pinBuffer = '';
    targetSettingsTab = targetTab;
    updatePinDotsDisplay();
    document.getElementById('pin-modal').classList.remove('hidden');
}

export function closePinModal() {
    document.getElementById('pin-modal').classList.add('hidden');
    pinBuffer = '';
}

export function pressPinKey(num) {
    if (pinBuffer.length >= 4) return;

    pinBuffer += num;
    updatePinDotsDisplay();

    if (pinBuffer.length === 4) {
        setTimeout(async () => {
            try {
                const response = await fetch('/api/admin/unlock', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pin: pinBuffer })
                });
                if (response.ok) {
                    closePinModal();
                    if (onUnlockSuccess) onUnlockSuccess(targetSettingsTab);
                    return;
                }
            } catch (error) {
                showToast('The household server is unavailable.', true);
            }

            const card = document.querySelector('.pin-card');
            if (card) {
                card.classList.add('shake');
                setTimeout(() => card.classList.remove('shake'), 400);
            }
            pinBuffer = '';
            updatePinDotsDisplay();
        }, 200);
    }
}

export function clearPin() {
    pinBuffer = '';
    updatePinDotsDisplay();
}

export function backspacePin() {
    if (pinBuffer.length > 0) {
        pinBuffer = pinBuffer.slice(0, -1);
        updatePinDotsDisplay();
    }
}

function updatePinDotsDisplay() {
    const dots = document.querySelectorAll('.pin-display .pin-dot');
    dots.forEach((dot, index) => {
        if (index < pinBuffer.length) {
            dot.classList.add('filled');
        } else {
            dot.classList.remove('filled');
        }
    });
}
