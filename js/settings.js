/* Manage household: members, chores, rewards, household, activity */

import { renderDashboard } from './dashboard.js';
import { openPinModal, updatePinSecurityUI } from './pin.js';
import { renderSidebarEventsList } from './sidebar.js';
import {
    applyServerEnvelope,
    initializeActiveChores,
    pinEnabled,
    rebuildActiveChoresForToday,
    saveAllToStorage,
    state
} from './state.js';
import {
    celebrate,
    escapeHTML,
    formatActivityTime,
    friendlyDateLabel,
    getTodayString,
    refreshIcons,
    safeColor,
    showConfirm,
    showToast
} from './util.js';

export function switchTab(tabName) {
    const tabs = ['kids', 'chores', 'household', 'activity', 'rewards'];
    let activeButton = null;
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-${t}`);
        const content = document.getElementById(`tab-content-${t}`);

        if (t === tabName) {
            if (btn) btn.classList.add('active');
            activeButton = btn;
            if (content) content.classList.remove('hidden');
        } else {
            if (btn) btn.classList.remove('active');
            if (content) content.classList.add('hidden');
        }
    });

    if (activeButton && window.matchMedia('(max-width: 800px)').matches) {
        activeButton.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    if (tabName === 'kids') renderSettingsKidsList();
    if (tabName === 'chores') renderSettingsChoresList();
    if (tabName === 'household') {
        populateExceptionMemberSelect();
        renderHouseholdSettings();
    }
    if (tabName === 'activity') renderActivitySettings();
    if (tabName === 'rewards') {
        renderSettingsRewardsList();
        updatePinSecurityUI();
    }
}

export async function openSettingsForTab(tabName = 'kids') {
    if (pinEnabled) {
        try {
            const response = await fetch('/api/admin/session', { cache: 'no-store' });
            const session = await response.json();
            if (!session.unlocked) {
                openPinModal(tabName);
                return;
            }
        } catch (error) {
            showToast('The household server is unavailable.', true);
            return;
        }
    }
    document.getElementById('settings-modal').classList.remove('hidden');
    populateChoreKidSelect();
    populateExceptionMemberSelect();
    switchTab(tabName);
}

export function openHouseholdSettings() {
    openSettingsForTab('household');
}

export function revealSettingsAfterUnlock(tabName = 'kids') {
    document.getElementById('settings-modal').classList.remove('hidden');
    populateChoreKidSelect();
    populateExceptionMemberSelect();
    switchTab(tabName);
}

// --- Members ---

export function showAddKidForm() {
    document.getElementById('kid-form').classList.remove('hidden');
    document.getElementById('edit-kid-id').value = '';
    document.getElementById('kid-name').value = '';
    document.getElementById('kid-role').value = 'kid';

    const activeColor = document.querySelector('input[name="kid-color"]:checked');
    if (activeColor) activeColor.checked = false;

    const defaultColor = document.querySelector('input[name="kid-color"][value="#ef4444"]');
    if (defaultColor) defaultColor.checked = true;

    const activeAvatar = document.querySelector('input[name="kid-avatar"]:checked');
    if (activeAvatar) activeAvatar.checked = false;

    const defaultAvatar = document.querySelector('input[name="kid-avatar"][value="🦄"]');
    if (defaultAvatar) defaultAvatar.checked = true;
}

export function hideKidForm() {
    document.getElementById('kid-form').classList.add('hidden');
}

export function saveKid(event) {
    event.preventDefault();
    const id = document.getElementById('edit-kid-id').value;
    const name = document.getElementById('kid-name').value.trim();
    const role = document.getElementById('kid-role').value;

    const colorRadio = document.querySelector('input[name="kid-color"]:checked');
    const color = colorRadio ? colorRadio.value : '#ef4444';

    const avatarRadio = document.querySelector('input[name="kid-avatar"]:checked');
    const avatar = avatarRadio ? avatarRadio.value : '🦄';

    if (id) {
        const kid = state.kids.find(k => k.id === id);
        if (kid) {
            kid.name = name;
            kid.role = role;
            kid.color = color;
            kid.avatar = avatar;
        }
    } else {
        const newId = `kid-${Date.now()}`;
        state.kids.push({
            id: newId,
            name: name,
            role: role,
            color: color,
            avatar: avatar,
            points: 0
        });
    }

    initializeActiveChores(getTodayString());
    saveAllToStorage();
    hideKidForm();
    renderSettingsKidsList();
    renderDashboard();
    populateChoreKidSelect();
}

function renderSettingsKidsList() {
    const container = document.getElementById('kids-list-container');
    container.innerHTML = '';

    if (state.kids.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:1rem;">No profiles yet.</div>`;
        return;
    }

    state.kids.forEach(kid => {
        const roleLabel = kid.role === 'parent' ? 'Parent' : 'Kid';
        const ptsText = kid.role === 'parent' ? 'No points' : `${kid.points} pts`;

        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <div class="kid-avatar" style="background-color: ${safeColor(kid.color)}; width: 40px; height: 40px; font-size: 1.1rem;">
                    ${escapeHTML(kid.avatar || kid.name.charAt(0).toUpperCase())}
                </div>
                <div>
                    <strong>${escapeHTML(kid.name)} <span style="font-size:0.75rem; opacity:0.6; font-weight:normal;">(${roleLabel})</span></strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${ptsText}</div>
                </div>
            </div>
            <div class="settings-item-actions">
                <button type="button" aria-label="Edit ${escapeHTML(kid.name)}" data-action="edit-kid" data-id="${kid.id}" class="icon-only-btn edit"><i data-lucide="edit-3"></i></button>
                <button type="button" aria-label="Delete ${escapeHTML(kid.name)}" data-action="delete-kid" data-id="${kid.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button>
            </div>
        `;
        container.appendChild(item);
    });
    refreshIcons();
}

export function editKid(id) {
    const kid = state.kids.find(k => k.id === id);
    if (!kid) return;

    document.getElementById('edit-kid-id').value = kid.id;
    document.getElementById('kid-name').value = kid.name;
    document.getElementById('kid-role').value = kid.role || 'kid';

    const colorVal = (kid.color || '#ef4444').toLowerCase();
    const radio = document.querySelector(`input[name="kid-color"][value="${colorVal}"]`);
    if (radio) {
        radio.checked = true;
    } else {
        const firstRadio = document.querySelector('input[name="kid-color"]');
        if (firstRadio) firstRadio.checked = true;
    }

    const avatarVal = kid.avatar || '🦄';
    const avatarRadio = document.querySelector(`input[name="kid-avatar"][value="${avatarVal}"]`);
    if (avatarRadio) {
        avatarRadio.checked = true;
    } else {
        const firstAvatar = document.querySelector('input[name="kid-avatar"]');
        if (firstAvatar) firstAvatar.checked = true;
    }

    document.getElementById('kid-form').classList.remove('hidden');
}

export async function deleteKid(id) {
    const kid = state.kids.find(k => k.id === id);
    if (!kid) return;

    const confirmed = await showConfirm("Delete Member Profile?", `Delete ${kid.name}? All points and assigned daily chores will be removed.`);
    if (confirmed) {
        state.kids = state.kids.filter(k => k.id !== id);
        state.activeChores = state.activeChores.filter(ac => ac.kidId !== id);
        state.chores = state.chores.filter(c => c.kidId !== id);
        state.approvals = (state.approvals || []).filter(approval => approval.memberId !== id);
        state.exceptions = (state.exceptions || []).filter(exception => exception.kidId !== id);

        saveAllToStorage();
        renderSettingsKidsList();
        renderDashboard();
        populateChoreKidSelect();
    }
}

// --- Chores ---

export function showAddChoreForm() {
    document.getElementById('chore-form').classList.remove('hidden');
    document.getElementById('edit-chore-id').value = '';
    document.getElementById('chore-title').value = '';
    document.getElementById('chore-points').value = '10';
    document.getElementById('chore-kid').value = 'all';
    document.getElementById('chore-frequency').value = 'daily';
    document.getElementById('chore-days-container').classList.add('hidden');
    document.getElementById('chore-date-container').classList.add('hidden');
    document.getElementById('chore-due-date').value = '';
    document.getElementById('chore-requires-approval').checked = false;
    document.querySelectorAll('input[name="chore-days"]').forEach(cb => cb.checked = false);
}

export function hideChoreForm() {
    document.getElementById('chore-form').classList.add('hidden');
}

export function populateChoreKidSelect() {
    const select = document.getElementById('chore-kid');
    select.replaceChildren();
    const everyoneOption = document.createElement('option');
    everyoneOption.value = 'all';
    everyoneOption.innerText = 'Everyone (creates one chore per member)';
    select.appendChild(everyoneOption);
    state.kids.forEach(kid => {
        const option = document.createElement('option');
        option.value = kid.id;
        option.innerText = kid.name;
        select.appendChild(option);
    });
}

export function handleChoreFrequencyChange() {
    const freq = document.getElementById('chore-frequency').value;
    const container = document.getElementById('chore-days-container');
    const dateContainer = document.getElementById('chore-date-container');
    const dueDate = document.getElementById('chore-due-date');
    if (freq === 'days') {
        container.classList.remove('hidden');
    } else {
        container.classList.add('hidden');
        document.querySelectorAll('input[name="chore-days"]').forEach(cb => cb.checked = false);
    }
    dateContainer.classList.toggle('hidden', freq !== 'once');
    dueDate.required = freq === 'once';
    if (freq !== 'once') dueDate.value = '';
}

export function saveChore(event) {
    event.preventDefault();
    const id = document.getElementById('edit-chore-id').value;
    const title = document.getElementById('chore-title').value.trim();
    const points = parseInt(document.getElementById('chore-points').value);
    const kidId = document.getElementById('chore-kid').value;
    const frequency = document.getElementById('chore-frequency').value;
    const dueDate = frequency === 'once' ? document.getElementById('chore-due-date').value : '';
    const requiresApproval = document.getElementById('chore-requires-approval').checked;

    const daysOfWeek = [];
    if (frequency === 'days') {
        document.querySelectorAll('input[name="chore-days"]:checked').forEach(cb => {
            daysOfWeek.push(cb.value);
        });
    }

    if (id) {
        const chore = state.chores.find(c => c.id === id);
        if (chore) {
            chore.title = title;
            chore.points = points;
            chore.kidId = kidId;
            chore.frequency = frequency;
            chore.daysOfWeek = daysOfWeek;
            chore.dueDate = dueDate;
            chore.requiresApproval = requiresApproval;
            if (frequency !== 'once') chore.completedAt = '';
        }

        state.activeChores = state.activeChores.map(ac => {
            if (ac.choreId === id) {
                return {
                    ...ac,
                    title: title,
                    points: points,
                    frequency: frequency,
                    daysOfWeek: daysOfWeek,
                    requiresApproval: requiresApproval
                };
            }
            return ac;
        });
    } else {
        const newId = `chore-${Date.now()}`;
        state.chores.push({
            id: newId,
            title: title,
            points: points,
            kidId: kidId,
            frequency: frequency,
            daysOfWeek: daysOfWeek,
            dueDate: dueDate,
            requiresApproval: requiresApproval,
            completedAt: ''
        });
    }

    rebuildActiveChoresForToday();
    saveAllToStorage();

    hideChoreForm();
    renderSettingsChoresList();
    renderDashboard();
}

function renderSettingsChoresList() {
    const container = document.getElementById('chores-list-container');
    container.innerHTML = '';

    if (state.chores.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:1rem;">No chores added yet.</div>`;
        return;
    }

    state.chores.forEach(chore => {
        let assignedName = 'Everyone';
        if (chore.kidId !== 'all') {
            const kid = state.kids.find(k => k.id === chore.kidId);
            assignedName = kid ? kid.name : 'Unknown';
        }

        let freqLabel = chore.frequency;
        if (chore.frequency === 'days') {
            freqLabel = (chore.daysOfWeek && chore.daysOfWeek.length > 0)
                ? `Repeat: ${chore.daysOfWeek.join(', ')}`
                : 'Scheduled';
        } else if (chore.frequency === 'once') {
            freqLabel = `One time · ${chore.dueDate}`;
        }

        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <div>
                    <strong>${escapeHTML(chore.title)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted); margin-top:0.15rem;">
                        <span style="color:var(--color-primary); font-weight:700;">+${chore.points} pts</span>
                        &bull; ${escapeHTML(freqLabel)}
                        &bull; Assigned to: <strong>${escapeHTML(assignedName)}</strong>
                        ${chore.requiresApproval ? '&bull; Approval required' : ''}
                    </div>
                </div>
            </div>
            <div class="settings-item-actions">
                <button type="button" aria-label="Edit ${escapeHTML(chore.title)}" data-action="edit-chore" data-id="${chore.id}" class="icon-only-btn edit"><i data-lucide="edit-3"></i></button>
                <button type="button" aria-label="Delete ${escapeHTML(chore.title)}" data-action="delete-chore" data-id="${chore.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button>
            </div>
        `;
        container.appendChild(item);
    });
    refreshIcons();
}

export function editChore(id) {
    const chore = state.chores.find(c => c.id === id);
    if (!chore) return;

    document.getElementById('edit-chore-id').value = chore.id;
    document.getElementById('chore-title').value = chore.title;
    document.getElementById('chore-points').value = chore.points;
    document.getElementById('chore-kid').value = chore.kidId;
    document.getElementById('chore-frequency').value = chore.frequency;
    document.getElementById('chore-due-date').value = chore.dueDate || '';
    document.getElementById('chore-requires-approval').checked = Boolean(chore.requiresApproval);

    const daysContainer = document.getElementById('chore-days-container');
    if (chore.frequency === 'days') {
        daysContainer.classList.remove('hidden');
        const checkedDays = chore.daysOfWeek || [];
        document.querySelectorAll('input[name="chore-days"]').forEach(cb => {
            cb.checked = checkedDays.includes(cb.value);
        });
    } else {
        daysContainer.classList.add('hidden');
        document.querySelectorAll('input[name="chore-days"]').forEach(cb => {
            cb.checked = false;
        });
    }
    document.getElementById('chore-date-container').classList.toggle('hidden', chore.frequency !== 'once');
    document.getElementById('chore-due-date').required = chore.frequency === 'once';

    document.getElementById('chore-form').classList.remove('hidden');
}

export async function deleteChore(id) {
    const chore = state.chores.find(c => c.id === id);
    if (!chore) return;

    const confirmed = await showConfirm("Delete Chore?", `Delete "${chore.title}" chore template? Today's instances will also be deleted.`);
    if (confirmed) {
        state.activeChores.filter(active => active.choreId === id && active.completed).forEach(active => {
            const member = state.kids.find(kid => kid.id === active.kidId);
            if (member && member.role !== 'parent') member.points = Math.max(0, member.points - active.points);
        });
        state.chores = state.chores.filter(c => c.id !== id);
        state.activeChores = state.activeChores.filter(ac => ac.choreId !== id);
        const activeChoreIds = new Set(state.activeChores.map(active => active.id));
        state.approvals = (state.approvals || []).filter(approval => (
            approval.type !== 'chore' || activeChoreIds.has(approval.activeChoreId)
        ));

        saveAllToStorage();
        renderSettingsChoresList();
        renderDashboard();
    }
}

// --- Rewards ---

export function saveReward(event) {
    event.preventDefault();
    const title = document.getElementById('reward-title').value.trim();
    const cost = parseInt(document.getElementById('reward-cost').value);
    const requiresApproval = document.getElementById('reward-requires-approval').checked;

    if (title && cost > 0) {
        state.rewards.push({
            id: `reward-${Date.now()}`,
            title: title,
            cost: cost,
            requiresApproval: requiresApproval
        });
        saveAllToStorage();
        document.getElementById('reward-title').value = '';
        document.getElementById('reward-cost').value = '';
        document.getElementById('reward-requires-approval').checked = false;
        renderSettingsRewardsList();
        renderDashboard();
    }
}

function renderSettingsRewardsList() {
    const container = document.getElementById('rewards-list-container');
    container.innerHTML = '';

    if (state.rewards.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:1rem;">No rewards added yet.</div>`;
        return;
    }

    state.rewards.forEach(reward => {
        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <div>
                    <strong>${escapeHTML(reward.title)}</strong>
                    <div style="font-size:0.8rem; color:var(--color-accent); font-weight:700;">Cost: ${reward.cost} pts</div>
                    ${reward.requiresApproval ? '<div class="settings-meta">Parent approval required</div>' : ''}
                </div>
            </div>
            <div class="settings-item-actions">
                <button type="button" aria-label="Delete ${escapeHTML(reward.title)}" data-action="delete-reward" data-id="${reward.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button>
            </div>
        `;
        container.appendChild(item);
    });
    refreshIcons();
}

export async function deleteReward(id) {
    const reward = state.rewards.find(r => r.id === id);
    if (!reward) return;

    const confirmed = await showConfirm("Delete Reward?", `Remove reward "${reward.title}"?`);
    if (confirmed) {
        state.rewards = state.rewards.filter(r => r.id !== id);
        state.approvals = (state.approvals || []).filter(approval => approval.rewardId !== id);
        saveAllToStorage();
        renderSettingsRewardsList();
        renderDashboard();
    }
}

export async function resetAllPointsConfirm() {
    const confirmed = await showConfirm("Reset All Points?", "Are you sure you want to set ALL kids' scores back to 0 points? This does not reset chores.");
    if (confirmed) {
        state.kids.forEach(k => k.points = 0);
        saveAllToStorage();
        renderDashboard();
        if (!document.getElementById('settings-modal').classList.contains('hidden')) {
            renderSettingsKidsList();
        }
    }
}

export async function resetAllChoresConfirm() {
    const confirmed = await showConfirm("Reset Today's Chores?", "Reset today's chores and refund the points earned from completed items?");
    if (confirmed) {
        state.activeChores.forEach(active => {
            if (!active.completed) return;
            const member = state.kids.find(kid => kid.id === active.kidId);
            if (member && member.role !== 'parent') member.points = Math.max(0, member.points - active.points);
            active.completed = false;
        });
        saveAllToStorage();
        renderDashboard();
    }
}

// --- Household ---

export function populateExceptionMemberSelect() {
    const select = document.getElementById('exception-member');
    if (!select) return;
    const selected = select.value || 'all';
    select.innerHTML = '<option value="all">Everyone</option>';
    state.kids.forEach(member => {
        const option = document.createElement('option');
        option.value = member.id;
        option.innerText = member.name;
        select.appendChild(option);
    });
    select.value = [...select.options].some(option => option.value === selected) ? selected : 'all';
}

function renderHouseholdSettings() {
    renderSettingsNotesList();
    renderSettingsExceptionsList();
    renderSettingsEventsList();
    const today = getTodayString();
    if (!document.getElementById('exception-start').value) document.getElementById('exception-start').value = today;
    if (!document.getElementById('exception-end').value) document.getElementById('exception-end').value = today;
}

export async function saveNote(event) {
    event.preventDefault();
    const text = document.getElementById('note-text').value.trim();
    const expiresDate = document.getElementById('note-expires').value;
    if (!text) return;
    state.notes.push({ id: `note-${Date.now()}`, text, expiresDate, createdAt: new Date().toISOString() });
    if (!await saveAllToStorage()) return;
    document.getElementById('note-text').value = '';
    document.getElementById('note-expires').value = '';
    renderSettingsNotesList();
    renderSidebarEventsList();
}

function renderSettingsNotesList() {
    const container = document.getElementById('notes-list-container');
    if (!container) return;
    container.innerHTML = '';
    if (!(state.notes || []).length) {
        container.innerHTML = '<div class="settings-empty">No household notes.</div>';
        return;
    }
    [...state.notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).forEach(note => {
        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <i data-lucide="pin"></i>
                <div><strong>${escapeHTML(note.text)}</strong><div class="settings-meta">${note.expiresDate ? `Through ${escapeHTML(friendlyDateLabel(note.expiresDate))}` : 'No expiration'}</div></div>
            </div>
            <div class="settings-item-actions"><button type="button" aria-label="Delete note" data-action="delete-note" data-id="${note.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button></div>`;
        container.appendChild(item);
    });
    refreshIcons();
}

export async function deleteNote(id) {
    state.notes = (state.notes || []).filter(note => note.id !== id);
    if (!await saveAllToStorage()) return;
    renderSettingsNotesList();
    renderSidebarEventsList();
}

export async function saveException(event) {
    event.preventDefault();
    const kidId = document.getElementById('exception-member').value;
    const reason = document.getElementById('exception-reason').value.trim();
    const startDate = document.getElementById('exception-start').value;
    const endDate = document.getElementById('exception-end').value;
    if (!startDate || !endDate || endDate < startDate) {
        showToast('Pause end date must be on or after its start date.', true);
        return;
    }
    state.exceptions.push({ id: `pause-${Date.now()}`, kidId, startDate, endDate, reason });
    if (!await saveAllToStorage()) return;
    document.getElementById('exception-reason').value = '';
    renderSettingsExceptionsList();
    renderDashboard();
    renderSidebarEventsList();
}

function renderSettingsExceptionsList() {
    const container = document.getElementById('exceptions-list-container');
    if (!container) return;
    container.innerHTML = '';
    if (!(state.exceptions || []).length) {
        container.innerHTML = '<div class="settings-empty">No routine pauses.</div>';
        return;
    }
    [...state.exceptions].sort((a, b) => b.endDate.localeCompare(a.endDate)).forEach(exception => {
        const member = exception.kidId === 'all' ? null : state.kids.find(item => item.id === exception.kidId);
        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <i data-lucide="pause"></i>
                <div><strong>${escapeHTML(exception.reason || 'Routines paused')}</strong><div class="settings-meta">${escapeHTML(member?.name || 'Everyone')} · ${escapeHTML(exception.startDate)} through ${escapeHTML(exception.endDate)}</div></div>
            </div>
            <div class="settings-item-actions"><button type="button" aria-label="Delete routine pause" data-action="delete-exception" data-id="${exception.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button></div>`;
        container.appendChild(item);
    });
    refreshIcons();
}

export async function deleteException(id) {
    state.exceptions = (state.exceptions || []).filter(exception => exception.id !== id);
    if (!await saveAllToStorage()) return;
    renderSettingsExceptionsList();
    renderDashboard();
    renderSidebarEventsList();
}

export function renderActivitySettings() {
    const approvalsContainer = document.getElementById('approvals-list-container');
    const historyContainer = document.getElementById('history-list-container');
    if (!approvalsContainer || !historyContainer) return;
    approvalsContainer.innerHTML = '';
    if (!(state.approvals || []).length) {
        approvalsContainer.innerHTML = '<div class="settings-empty"><i data-lucide="check-check"></i> Nothing needs approval.</div>';
    } else {
        [...state.approvals].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)).forEach(approval => {
            const item = document.createElement('div');
            item.className = 'settings-list-item approval-request';
            item.innerHTML = `
                <div class="settings-list-item-info">
                    <i data-lucide="${approval.type === 'chore' ? 'badge-check' : 'gift'}"></i>
                    <div><strong>${escapeHTML(approval.memberName)} · ${escapeHTML(approval.title)}</strong><div class="settings-meta">${approval.type === 'chore' ? `Award ${approval.points} points` : `Spend ${approval.points} points`} · ${escapeHTML(formatActivityTime(approval.requestedAt))}</div></div>
                </div>
                <div class="approval-actions">
                    <button type="button" class="icon-only-btn delete" data-action="reject-request" data-id="${approval.id}" aria-label="Reject request"><i data-lucide="x"></i></button>
                    <button type="button" class="icon-only-btn approve" data-action="approve-request" data-id="${approval.id}" aria-label="Approve request"><i data-lucide="check"></i></button>
                </div>`;
            approvalsContainer.appendChild(item);
        });
    }

    historyContainer.innerHTML = '';
    const history = [...(state.history || [])].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 100);
    if (!history.length) {
        historyContainer.innerHTML = '<div class="settings-empty">Completed chores and claimed rewards will appear here.</div>';
    } else {
        history.forEach(entry => {
            const row = document.createElement('div');
            row.className = 'activity-row';
            const icon = entry.type === 'reward_claimed' ? 'gift' : entry.type === 'chore_reopened' ? 'undo-2' : 'check';
            const verb = entry.type === 'reward_claimed' ? 'claimed' : entry.type === 'chore_reopened' ? 'reopened' : 'completed';
            row.innerHTML = `
                <span class="activity-icon"><i data-lucide="${icon}"></i></span>
                <span class="activity-copy"><strong>${escapeHTML(entry.memberName)}</strong> ${verb} ${escapeHTML(entry.title)}<small>${escapeHTML(formatActivityTime(entry.occurredAt))}</small></span>
                <span class="activity-points ${entry.points < 0 ? 'negative' : ''}">${entry.points > 0 ? '+' : ''}${entry.points}</span>`;
            historyContainer.appendChild(row);
        });
    }
    refreshIcons();
}

export async function reviewApproval(id, action) {
    try {
        const response = await fetch(`/api/admin/approvals/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
        const envelope = await response.json();
        if (response.status === 401) {
            document.getElementById('settings-modal').classList.add('hidden');
            openPinModal('activity');
            return;
        }
        if (!response.ok) throw new Error(envelope.error || 'Request could not be reviewed');
        applyServerEnvelope(envelope);
        renderActivitySettings();
        if (action === 'approve') {
            celebrate({ particleCount: 36, spread: 54, origin: { y: 0.7 } });
            showToast('Request approved.');
        } else showToast('Request declined.');
    } catch (error) {
        showToast(error.message, true);
    }
}

function renderSettingsEventsList() {
    const container = document.getElementById('events-list-container');
    if (!container) return;
    container.innerHTML = '';

    if (!state.events || state.events.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:1rem;">No events in the calendar yet.</div>`;
        return;
    }

    state.events.sort((a, b) => a.date.localeCompare(b.date));

    state.events.forEach(ev => {
        const item = document.createElement('div');
        item.className = 'settings-list-item';
        item.innerHTML = `
            <div class="settings-list-item-info">
                <div class="sidebar-event-dot" style="background-color: ${safeColor(ev.color)}; width:12px; height:12px;"></div>
                <div>
                    <strong>${escapeHTML(ev.title)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted); margin-top:0.15rem;">
                        ${escapeHTML(ev.date)} ${ev.time ? `&bull; ${escapeHTML(ev.time)}` : ''}
                    </div>
                </div>
            </div>
            <div class="settings-item-actions">
                <button type="button" aria-label="Delete ${escapeHTML(ev.title)}" data-action="delete-event" data-id="${ev.id}" class="icon-only-btn delete"><i data-lucide="trash-2"></i></button>
            </div>
        `;
        container.appendChild(item);
    });
    refreshIcons();
}

export function saveEvent(event) {
    event.preventDefault();
    const title = document.getElementById('event-title').value.trim();
    const date = document.getElementById('event-date').value;
    const time = document.getElementById('event-time').value.trim();
    const color = document.getElementById('event-color').value;

    if (title && date) {
        state.events.push({
            id: `event-${Date.now()}`,
            title: title,
            date: date,
            time: time,
            color: color
        });

        saveAllToStorage();
        document.getElementById('event-title').value = '';
        document.getElementById('event-date').value = '';
        document.getElementById('event-time').value = '';

        renderSettingsEventsList();
        renderSidebarEventsList();
    }
}

export async function deleteEvent(id) {
    const ev = state.events.find(e => e.id === id);
    if (!ev) return;

    const confirmed = await showConfirm("Delete Event?", `Remove "${ev.title}" from schedule?`);
    if (confirmed) {
        state.events = state.events.filter(e => e.id !== id);
        saveAllToStorage();
        renderSettingsEventsList();
        renderSidebarEventsList();
    }
}
