/* Household state, local cache, server sync, and active chore generation */

import { getRelativeDateString, getTodayString, showToast } from './util.js';

export const APP_VERSION = '0.0.1-beta.7';

const STORAGE_KEYS = {
    KIDS: 'chorestar_kids',
    CHORES: 'chorestar_chores',
    ACTIVE_CHORES: 'chorestar_active_chores',
    REWARDS: 'chorestar_rewards',
    LAST_RESET: 'chorestar_last_reset',
    EVENTS: 'chorestar_events',
    APPROVALS: 'chorestar_approvals',
    HISTORY: 'chorestar_history',
    EXCEPTIONS: 'chorestar_exceptions',
    NOTES: 'chorestar_notes'
};

export let state = {
    kids: [],
    chores: [],
    activeChores: [],
    rewards: [],
    events: [],
    approvals: [],
    history: [],
    exceptions: [],
    notes: [],
    lastResetDate: ''
};

export let stateRevision = 0;
export let pinEnabled = false;
export let selectedMemberId = '';

let lastStateString = '';
let afterApplyHandler = null;
let adminAuthRequiredHandler = null;

const DEMO_DATA = {
    kids: [
        { id: 'kid-one', name: 'Kid 1', color: '#e84d8a', points: 0, role: 'kid', avatar: 'K1' },
        { id: 'kid-two', name: 'Kid 2', color: '#4f7cff', points: 0, role: 'kid', avatar: 'K2' },
        { id: 'parent-one', name: 'Parent 1', color: '#f0bd3d', points: 0, role: 'parent', avatar: 'P1' },
        { id: 'parent-two', name: 'Parent 2', color: '#3fa675', points: 0, role: 'parent', avatar: 'P2' }
    ],
    chores: [
        { id: 'chore-1', title: 'Make your bed', points: 5, frequency: 'daily', kidId: 'all', dueDate: '', requiresApproval: false, completedAt: '' },
        { id: 'chore-2', title: 'Brush teeth & wash face', points: 5, frequency: 'daily', kidId: 'all', dueDate: '', requiresApproval: false, completedAt: '' },
        { id: 'chore-3', title: 'Empty dishwasher', points: 10, frequency: 'daily', kidId: 'all', dueDate: '', requiresApproval: false, completedAt: '' },
        { id: 'chore-4', title: 'Put out trash bins', points: 15, frequency: 'days', daysOfWeek: ['Tue', 'Fri'], kidId: 'all', dueDate: '', requiresApproval: false, completedAt: '' },
        { id: 'chore-5', title: 'Clean bedroom', points: 25, frequency: 'weekly', kidId: 'all', dueDate: '', requiresApproval: false, completedAt: '' }
    ],
    activeChores: [],
    rewards: [
        { id: 'reward-1', title: '30 min Screen Time', cost: 30, requiresApproval: false },
        { id: 'reward-2', title: 'Ice Cream Sundae', cost: 50, requiresApproval: false },
        { id: 'reward-3', title: 'Stay up 30 min late', cost: 60, requiresApproval: false },
        { id: 'reward-4', title: 'New Toy under $10', cost: 100, requiresApproval: false }
    ],
    events: [
        { id: 'event-1', title: 'Soccer practice', date: getRelativeDateString(0), time: '5:00 PM', color: '#ec4899' },
        { id: 'event-2', title: 'Dentist appointment', date: getRelativeDateString(1), time: '10:00 AM', color: '#3b82f6' },
        { id: 'event-3', title: 'Family Movie Night 🍿', date: getRelativeDateString(2), time: '7:00 PM', color: '#10b981' }
    ],
    approvals: [],
    history: [],
    exceptions: [],
    notes: [],
    lastResetDate: ''
};

/** Register UI hooks so state can re-render without importing dashboard modules. */
export function setStateHandlers({ afterApply, adminAuthRequired } = {}) {
    if (afterApply) afterApplyHandler = afterApply;
    if (adminAuthRequired) adminAuthRequiredHandler = adminAuthRequired;
}

export function loadLocalCache() {
    try {
        const storedKids = localStorage.getItem(STORAGE_KEYS.KIDS);
        const storedChores = localStorage.getItem(STORAGE_KEYS.CHORES);
        const storedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_CHORES);
        const storedRewards = localStorage.getItem(STORAGE_KEYS.REWARDS);
        const storedReset = localStorage.getItem(STORAGE_KEYS.LAST_RESET);
        const storedEvents = localStorage.getItem(STORAGE_KEYS.EVENTS);
        const storedApprovals = localStorage.getItem(STORAGE_KEYS.APPROVALS);
        const storedHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);
        const storedExceptions = localStorage.getItem(STORAGE_KEYS.EXCEPTIONS);
        const storedNotes = localStorage.getItem(STORAGE_KEYS.NOTES);

        if (storedKids && storedChores) {
            state.kids = JSON.parse(storedKids);
            // Ensure older local caches have the fields introduced by later releases.
            state.kids.forEach(k => {
                if (!k.role) k.role = 'kid';
                if (!k.avatar) k.avatar = k.name.charAt(0).toUpperCase();
            });
            state.chores = JSON.parse(storedChores);
            state.activeChores = storedActive ? JSON.parse(storedActive) : [];
            state.rewards = storedRewards ? JSON.parse(storedRewards) : [];
            const parsedEvents = storedEvents ? JSON.parse(storedEvents) : [];
            if (!storedEvents || parsedEvents.length === 0) {
                state.events = [...DEMO_DATA.events];
            } else {
                state.events = parsedEvents;
            }
            state.lastResetDate = storedReset || '';
            state.approvals = storedApprovals ? JSON.parse(storedApprovals) : [];
            state.history = storedHistory ? JSON.parse(storedHistory) : [];
            state.exceptions = storedExceptions ? JSON.parse(storedExceptions) : [];
            state.notes = storedNotes ? JSON.parse(storedNotes) : [];
            lastStateString = JSON.stringify(state);
        } else {
            state = JSON.parse(JSON.stringify(DEMO_DATA));
            state.lastResetDate = getTodayString();
            saveLocalCache();
            lastStateString = JSON.stringify(state);
        }
    } catch (e) {
        console.error("Error reading localStorage, using blank state", e);
        state = { kids: [], chores: [], activeChores: [], rewards: [], events: [], approvals: [], history: [], exceptions: [], notes: [], lastResetDate: getTodayString() };
    }
}

export function saveLocalCache() {
    localStorage.setItem(STORAGE_KEYS.KIDS, JSON.stringify(state.kids));
    localStorage.setItem(STORAGE_KEYS.CHORES, JSON.stringify(state.chores));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_CHORES, JSON.stringify(state.activeChores));
    localStorage.setItem(STORAGE_KEYS.REWARDS, JSON.stringify(state.rewards));
    localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(state.events));
    localStorage.setItem(STORAGE_KEYS.APPROVALS, JSON.stringify(state.approvals || []));
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(state.history || []));
    localStorage.setItem(STORAGE_KEYS.EXCEPTIONS, JSON.stringify(state.exceptions || []));
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(state.notes || []));
    localStorage.setItem(STORAGE_KEYS.LAST_RESET, state.lastResetDate);
}

export function applyServerEnvelope(envelope, rerender = true) {
    if (!envelope || !envelope.state) return;
    state = envelope.state;
    stateRevision = Number(envelope.revision) || 0;
    pinEnabled = Boolean(envelope.pinEnabled);
    if (envelope.version) document.getElementById('app-version').innerText = `Beta 7 · ${envelope.version}`;
    lastStateString = JSON.stringify(state);
    saveLocalCache();
    setSyncStatus(true);
    if (rerender && afterApplyHandler) afterApplyHandler();
}

export async function syncWithServer() {
    try {
        const response = await fetch('/api/state', { cache: 'no-store' });
        if (!response.ok) throw new Error("Server error fetching state");
        const envelope = await response.json();
        if (envelope.revision !== stateRevision || JSON.stringify(envelope.state) !== lastStateString) {
            applyServerEnvelope(envelope);

            const settingsModal = document.getElementById('settings-modal');
            if (settingsModal && !settingsModal.classList.contains('hidden')) {
                const activeTab = document.querySelector('.tab-btn.active');
                if (activeTab) {
                    const tabId = activeTab.id.replace('tab-', '');
                    if (afterApplyHandler) afterApplyHandler({ refreshOpenSettingsTab: tabId });
                }
            }
        } else setSyncStatus(true);
    } catch (err) {
        console.warn("Failed server state sync, using offline cache.", err);
        setSyncStatus(false);
    }
}

let sseSource = null;

export function startServerSyncPolling() {
    const connectSSE = () => {
        if (sseSource) {
            sseSource.close();
        }

        const today = getTodayString();
        sseSource = new EventSource(`/api/state/sse?today=${today}`);

        sseSource.onmessage = (event) => {
            try {
                const envelope = JSON.parse(event.data);
                if (envelope.revision !== stateRevision || JSON.stringify(envelope.state) !== lastStateString) {
                    applyServerEnvelope(envelope);

                    const settingsModal = document.getElementById('settings-modal');
                    if (settingsModal && !settingsModal.classList.contains('hidden')) {
                        const activeTab = document.querySelector('.tab-btn.active');
                        if (activeTab) {
                            const tabId = activeTab.id.replace('tab-', '');
                            if (afterApplyHandler) afterApplyHandler({ refreshOpenSettingsTab: tabId });
                        }
                    }
                } else {
                    setSyncStatus(true);
                }
            } catch (err) {
                console.error("Failed to parse SSE state envelope:", err);
            }
        };

        sseSource.onerror = (err) => {
            console.warn("SSE connection error, showing offline status.", err);
            setSyncStatus(false);
        };
    };

    connectSSE();

    // Check periodically to reconnect SSE if connection is lost or if the client calendar day changes
    setInterval(() => {
        if (sseSource) {
            try {
                const url = new URL(sseSource.url, window.location.origin);
                if (url.searchParams.get('today') !== getTodayString()) {
                    connectSSE();
                } else if (sseSource.readyState === EventSource.CLOSED) {
                    connectSSE();
                }
            } catch (e) {
                if (sseSource.readyState === EventSource.CLOSED) connectSSE();
            }
        } else {
            connectSSE();
        }
    }, 30000);
}

export async function saveAllToStorage() {
    saveLocalCache();
    try {
        const response = await fetch('/api/admin/state', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ revision: stateRevision, state })
        });
        const envelope = await response.json();
        if (response.status === 401) {
            showToast('Parent access expired. Unlock Manage to save changes.', true);
            document.getElementById('settings-modal').classList.add('hidden');
            if (adminAuthRequiredHandler) adminAuthRequiredHandler();
            return false;
        }
        if (response.status === 409) {
            applyServerEnvelope(envelope);
            showToast('Another device changed the board. Latest household state restored.', true);
            return false;
        }
        if (!response.ok) throw new Error(envelope.error || 'Save failed');
        applyServerEnvelope(envelope, false);
        setSyncStatus(true);
        return true;
    } catch (err) {
        console.error("Failed to push state update to server:", err);
        setSyncStatus(false);
        showToast('Changes are cached here and will need to be saved when the server returns.', true);
        return false;
    }
}

export function setSyncStatus(isOnline) {
    const label = document.getElementById('sync-status');
    const dot = document.querySelector('.status-dot');
    if (label) label.innerText = isOnline ? 'Synced to this household' : 'Offline · using this device';
    if (dot) dot.classList.toggle('offline', !isOnline);
}

export function isRoutinePaused(memberId, date) {
    return (state.exceptions || []).some(exception =>
        (exception.kidId === 'all' || exception.kidId === memberId) &&
        exception.startDate <= date && exception.endDate >= date);
}

export function checkDailyReset() {
    const today = getTodayString();
    if (state.lastResetDate !== today) {
        resetDailyChoresForNewDay(today);
    } else if (state.activeChores.length === 0 && state.kids.length > 0) {
        initializeActiveChores(today);
    }
}

export function resetDailyChoresForNewDay(todayDate) {
    console.log("New day detected. Resetting daily and scheduled chores.");

    const parts = todayDate.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const isMonday = d.getDay() === 1;

    const weeklyToKeep = state.activeChores.filter(chore =>
        chore.pendingApproval ||
        (chore.frequency === 'once' && !chore.completed) ||
        (chore.frequency === 'weekly' && !isMonday));

    state.activeChores = [...weeklyToKeep];
    state.lastResetDate = todayDate;

    initializeActiveChores(todayDate);
}

export function initializeActiveChores(dateStr) {
    const today = dateStr || getTodayString();

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const parts = today.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayOfWeekStr = days[d.getDay()];

    state.chores.forEach(chore => {
        let shouldAdd = false;
        if (chore.frequency === 'daily') {
            shouldAdd = true;
        } else if (chore.frequency === 'weekly') {
            shouldAdd = true;
        } else if (chore.frequency === 'days') {
            shouldAdd = chore.daysOfWeek && chore.daysOfWeek.includes(dayOfWeekStr);
        } else if (chore.frequency === 'once') {
            shouldAdd = Boolean(chore.dueDate && chore.dueDate <= today && !chore.completedAt);
        }

        if (!shouldAdd) return;

        const addChoreForKid = (kidId) => {
            if (chore.frequency !== 'once' && isRoutinePaused(kidId, today)) return;
            const exists = state.activeChores.some(ac =>
                ac.choreId === chore.id && ac.kidId === kidId &&
                (ac.pendingApproval || ac.frequency === 'weekly' || ac.frequency === 'once' || ac.dateAssigned === today)
            );

            if (!exists) {
                state.activeChores.push({
                    id: `${kidId}-${chore.id}-${today}`,
                    choreId: chore.id,
                    kidId: kidId,
                    title: chore.title,
                    points: parseInt(chore.points) || 5,
                    frequency: chore.frequency,
                    daysOfWeek: chore.daysOfWeek || [],
                    completed: false,
                    pendingApproval: false,
                    requiresApproval: Boolean(chore.requiresApproval),
                    completedAt: '',
                    dateAssigned: chore.frequency === 'once' ? chore.dueDate : today
                });
            }
        };

        if (chore.kidId === 'all') {
            state.kids.forEach(kid => addChoreForKid(kid.id));
        } else {
            if (state.kids.some(k => k.id === chore.kidId)) {
                addChoreForKid(chore.kidId);
            }
        }
    });

    saveLocalCache();
}

export function rebuildActiveChoresForToday() {
    const previous = new Map(state.activeChores.map(active => [`${active.kidId}:${active.choreId}`, active]));
    state.activeChores = [];
    initializeActiveChores(getTodayString());
    state.activeChores.forEach(active => {
        const oldActive = previous.get(`${active.kidId}:${active.choreId}`);
        if (!oldActive) return;
        active.completed = Boolean(oldActive.completed);
        active.pendingApproval = Boolean(oldActive.pendingApproval);
        active.completedAt = oldActive.completedAt || '';
        const approval = (state.approvals || []).find(item => item.activeChoreId === oldActive.id);
        if (approval) approval.activeChoreId = active.id;
        const member = state.kids.find(kid => kid.id === active.kidId);
        if (active.completed && member && member.role !== 'parent' && active.points !== oldActive.points) {
            member.points = Math.max(0, member.points + active.points - oldActive.points);
        }
    });
    const activeIds = new Set(state.activeChores.map(active => active.id));
    state.approvals = (state.approvals || []).filter(approval => approval.type !== 'chore' || activeIds.has(approval.activeChoreId));
}

export function setSelectedMemberId(memberId) {
    selectedMemberId = memberId;
}

export function setPinEnabled(value) {
    pinEnabled = Boolean(value);
}
