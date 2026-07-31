/* ==========================================
   ChoreStar client entry
   ========================================== */

import { renderDashboard } from './js/dashboard.js';
import {
    backspacePin,
    clearPin,
    closePinModal,
    disableParentPin,
    openPinModal,
    pressPinKey,
    saveParentPin,
    setPinUnlockHandler
} from './js/pin.js';
import {
    deleteChore,
    deleteEvent,
    deleteException,
    deleteKid,
    deleteNote,
    deleteReward,
    editChore,
    editKid,
    handleChoreFrequencyChange,
    hideChoreForm,
    hideKidForm,
    openHouseholdSettings,
    openSettingsForTab,
    resetAllChoresConfirm,
    resetAllPointsConfirm,
    revealSettingsAfterUnlock,
    reviewApproval,
    saveChore,
    saveEvent,
    saveException,
    saveKid,
    saveNote,
    saveReward,
    showAddChoreForm,
    showAddKidForm,
    switchTab
} from './js/settings.js';
import { renderSidebarEventsList } from './js/sidebar.js';
import {
    APP_VERSION,
    checkDailyReset,
    loadLocalCache,
    setStateHandlers,
    startServerSyncPolling,
    syncWithServer
} from './js/state.js';
import { initClock, refreshIcons, getTodayString } from './js/util.js';
import { initWakeLock, toggleWakeLock } from './js/wake-lock.js';

// Intercept fetch to append the client's today date header to all relative API calls
const originalFetch = window.fetch;
window.fetch = function (url, options = {}) {
    if (typeof url === 'string' && url.startsWith('/api')) {
        options.headers = options.headers || {};
        if (options.headers instanceof Headers) {
            options.headers.set('X-ChoreStar-Today', getTodayString());
        } else {
            options.headers['X-ChoreStar-Today'] = getTodayString();
        }
    }
    return originalFetch(url, options);
};

function afterStateApply(options = {}) {
    renderDashboard();
    renderSidebarEventsList();
    if (options.refreshOpenSettingsTab) {
        switchTab(options.refreshOpenSettingsTab);
    }
}

setStateHandlers({
    afterApply: afterStateApply,
    adminAuthRequired: () => openPinModal()
});

setPinUnlockHandler(revealSettingsAfterUnlock);

function scrollToPanel(panelId) {
    document.getElementById(panelId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function initEventListeners() {
    const btnSettings = document.getElementById('btn-settings');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const settingsModal = document.getElementById('settings-modal');
    const btnSetupFirst = document.getElementById('btn-setup-first');
    const btnWakeLock = document.getElementById('btn-wake-lock');
    const btnSettingsMobile = document.getElementById('btn-settings-mobile');

    const openSettings = () => openSettingsForTab('kids');

    const closeSettings = () => {
        settingsModal.classList.add('hidden');
    };

    if (btnSettings) btnSettings.addEventListener('click', openSettings);
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeSettings);
    if (btnSetupFirst) btnSetupFirst.addEventListener('click', openSettings);
    if (btnWakeLock) btnWakeLock.addEventListener('click', toggleWakeLock);
    if (btnSettingsMobile) btnSettingsMobile.addEventListener('click', openSettings);

    document.getElementById('kid-form')?.addEventListener('submit', saveKid);
    document.getElementById('chore-form')?.addEventListener('submit', saveChore);
    document.getElementById('event-form')?.addEventListener('submit', saveEvent);
    document.getElementById('reward-form')?.addEventListener('submit', saveReward);
    document.getElementById('note-form')?.addEventListener('submit', saveNote);
    document.getElementById('exception-form')?.addEventListener('submit', saveException);
    document.getElementById('chore-frequency')?.addEventListener('change', handleChoreFrequencyChange);

    document.addEventListener('click', event => {
        const trigger = event.target.closest('[data-action]');
        if (!trigger) return;
        const action = trigger.dataset.action;
        const id = trigger.dataset.id;
        const actions = {
            'open-household': () => openHouseholdSettings(),
            'scroll-panel': () => scrollToPanel(trigger.dataset.panel),
            'switch-tab': () => switchTab(trigger.dataset.tab),
            'show-add-kid': () => showAddKidForm(),
            'hide-kid-form': () => hideKidForm(),
            'show-add-chore': () => showAddChoreForm(),
            'hide-chore-form': () => hideChoreForm(),
            'reset-points': () => resetAllPointsConfirm(),
            'reset-chores': () => resetAllChoresConfirm(),
            'save-pin': () => saveParentPin(),
            'disable-pin': () => disableParentPin(),
            'pin-key': () => pressPinKey(trigger.dataset.key),
            'clear-pin': () => clearPin(),
            'backspace-pin': () => backspacePin(),
            'close-pin': () => closePinModal(),
            'edit-kid': () => editKid(id),
            'delete-kid': () => deleteKid(id),
            'edit-chore': () => editChore(id),
            'delete-chore': () => deleteChore(id),
            'delete-reward': () => deleteReward(id),
            'delete-event': () => deleteEvent(id),
            'delete-note': () => deleteNote(id),
            'delete-exception': () => deleteException(id),
            'approve-request': () => reviewApproval(id, 'approve'),
            'reject-request': () => reviewApproval(id, 'reject')
        };
        actions[action]?.();
    });

    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            closeSettings();
        }
    });

    const pinModal = document.getElementById('pin-modal');
    if (pinModal) {
        pinModal.addEventListener('click', (e) => {
            if (e.target === pinModal) {
                closePinModal();
            }
        });
    }
}

async function boot() {
    loadLocalCache();
    initClock();
    checkDailyReset();
    renderDashboard();
    renderSidebarEventsList();
    initEventListeners();
    initWakeLock();
    refreshIcons();
    document.getElementById('app-version').innerText = `Beta 7 · ${APP_VERSION}`;

    await syncWithServer();
    startServerSyncPolling();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}
