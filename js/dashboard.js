/* Main household lineup board */

import {
    applyServerEnvelope,
    selectedMemberId,
    setSelectedMemberId,
    setSyncStatus,
    state
} from './state.js';
import {
    celebrate,
    celebrateKidCompletion,
    escapeHTML,
    friendlyDateLabel,
    getTodayString,
    refreshIcons,
    safeColor,
    showConfirm,
    showToast
} from './util.js';

export function renderDashboard() {
    const kidsGrid = document.getElementById('kids-grid');
    const emptyState = document.getElementById('empty-state');

    kidsGrid.innerHTML = '';

    if (state.kids.length === 0) {
        emptyState.classList.remove('hidden');
        kidsGrid.classList.add('hidden');
        updateFamilyProgressCircle(0, 0);
        return;
    }

    emptyState.classList.add('hidden');
    kidsGrid.classList.remove('hidden');

    let totalChoresCount = 0;
    let totalCompletedCount = 0;

    if (!state.kids.some(kid => kid.id === selectedMemberId)) setSelectedMemberId(state.kids[0].id);
    renderMemberSwitcher();

    state.kids.forEach(kid => {
        const role = kid.role || 'kid';

        const kidChores = state.activeChores.filter(ac => ac.kidId === kid.id);
        const completedChores = kidChores.filter(ac => ac.completed);

        totalChoresCount += kidChores.length;
        totalCompletedCount += completedChores.length;

        const isAllDone = kidChores.length > 0 && kidChores.length === completedChores.length;

        const progressPercentage = kidChores.length > 0
            ? Math.round((completedChores.length / kidChores.length) * 100)
            : 0;

        const card = document.createElement('div');
        card.className = `kid-card ${isAllDone ? 'all-done' : ''} ${role === 'parent' ? 'parent-role' : ''} ${kid.id === selectedMemberId ? 'mobile-selected' : ''}`;
        card.style.setProperty('--kid-accent-color', safeColor(kid.color));
        card.dataset.memberId = kid.id;

        const roleLabel = role === 'parent' ? 'Parent' : 'Kid';

        const scoreBadgeHTML = role !== 'parent'
            ? `
            <div class="kid-score-badge">
                <span class="kid-score-val">${kid.points}</span>
                <span class="kid-score-lbl">Points</span>
            </div>
            `
            : '';

        let cardHTML = `
            <div class="kid-card-header">
                <div class="kid-info">
                    <div class="kid-avatar">${escapeHTML(kid.avatar || kid.name.charAt(0).toUpperCase())}</div>
                    <div class="kid-name-container">
                        <span class="kid-name">${escapeHTML(kid.name)}</span>
                        <span class="kid-sub-stat"><span class="role-label">${roleLabel}</span> · ${completedChores.length}/${kidChores.length} done</span>
                    </div>
                </div>
                ${scoreBadgeHTML}
            </div>
            
            <div class="kid-progress-bar-container">
                <div class="kid-progress-header">
                    <span>Daily Progress</span>
                    <span>${progressPercentage}%</span>
                </div>
                <div class="kid-progress-track">
                    <div class="kid-progress-fill" style="width: ${progressPercentage}%"></div>
                </div>
            </div>
        `;

        if (isAllDone) {
            cardHTML += `
                <div class="congrats-card">
                    <h4><i data-lucide="trophy"></i> Lineup complete</h4>
                    <p>Everything for today is checked off.</p>
                </div>
            `;
        }

        cardHTML += `<div class="chores-list">`;
        if (kidChores.length === 0) {
            cardHTML += `<div style="text-align:center; color:var(--text-dim); padding: 1.5rem; font-size: 0.95rem;">No chores assigned today.</div>`;
        } else {
            kidChores.forEach(chore => {
                let frequencyText = chore.frequency;
                if (chore.frequency === 'days') {
                    frequencyText = (chore.daysOfWeek && chore.daysOfWeek.length > 0)
                        ? chore.daysOfWeek.join(', ')
                        : 'Scheduled';
                } else if (chore.frequency === 'once') {
                    frequencyText = chore.dateAssigned === getTodayString() ? 'One time' : `Due ${friendlyDateLabel(chore.dateAssigned)}`;
                }

                const pointsIndicatorHTML = role !== 'parent'
                    ? `<div class="chore-right"><span class="chore-points">${chore.pendingApproval ? 'Review' : `+${chore.points}`}</span></div>`
                    : '';

                cardHTML += `
                    <button type="button" class="chore-item ${chore.completed ? 'completed' : ''} ${chore.pendingApproval ? 'pending' : ''}" data-chore-id="${escapeHTML(chore.id)}" aria-pressed="${chore.completed}">
                        <div class="chore-left">
                            <div class="chore-checkbox">
                                <i data-lucide="${chore.pendingApproval ? 'clock-3' : 'check'}"></i>
                            </div>
                            <div>
                                <div class="chore-title">${escapeHTML(chore.title)}</div>
                                <div class="chore-badge-row">
                                    <span class="chore-frequency-badge">${escapeHTML(frequencyText)}</span>
                                    ${chore.pendingApproval ? '<span class="chore-frequency-badge approval-badge">Awaiting approval</span>' : ''}
                                </div>
                            </div>
                        </div>
                        ${pointsIndicatorHTML}
                    </button>
                `;
            });
        }
        cardHTML += `</div>`;

        if (state.rewards.length > 0 && role !== 'parent') {
            cardHTML += `
                <h4 class="rewards-section-title">Claim Rewards</h4>
                <div class="rewards-grid-small">
            `;

            state.rewards.forEach(reward => {
                const isPending = (state.approvals || []).some(approval => approval.type === 'reward' && approval.memberId === kid.id && approval.rewardId === reward.id);
                const canAfford = kid.points >= reward.cost && !isPending;
                const claimLabel = isPending ? 'Pending' : canAfford ? (reward.requiresApproval ? 'Request' : 'Claim') : 'Locked';
                cardHTML += `
                    <button type="button" class="reward-claim-card ${!canAfford ? 'disabled' : ''}"
                         data-kid-id="${escapeHTML(kid.id)}" data-reward-id="${escapeHTML(reward.id)}" ${canAfford ? '' : 'disabled'}>
                        <div class="reward-claim-title">${escapeHTML(reward.title)}</div>
                        <div class="reward-claim-footer">
                            <span class="reward-cost-tag">${reward.cost} pts</span>
                            <span class="claim-indicator">${claimLabel}</span>
                        </div>
                    </button>
                `;
            });

            cardHTML += `</div>`;
        }

        card.innerHTML = cardHTML;
        card.querySelectorAll('[data-chore-id]').forEach(button => {
            button.addEventListener('click', () => toggleChore(button.dataset.choreId));
        });
        card.querySelectorAll('[data-reward-id]').forEach(button => {
            button.addEventListener('click', () => claimReward(button.dataset.kidId, button.dataset.rewardId));
        });
        kidsGrid.appendChild(card);
    });

    updateFamilyProgressCircle(totalCompletedCount, totalChoresCount);
    refreshIcons();
}

export function renderMemberSwitcher() {
    const switcher = document.getElementById('member-switcher');
    if (!switcher) return;
    switcher.innerHTML = '';
    state.kids.forEach(kid => {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerText = kid.name;
        button.classList.toggle('active', kid.id === selectedMemberId);
        button.style.setProperty('--member-color', safeColor(kid.color));
        button.addEventListener('click', () => selectMember(kid.id));
        switcher.appendChild(button);
    });
}

export function selectMember(memberId) {
    setSelectedMemberId(memberId);
    document.querySelectorAll('.kid-card').forEach(card => {
        card.classList.toggle('mobile-selected', card.dataset.memberId === memberId);
    });
    renderMemberSwitcher();
}

export function updateFamilyProgressCircle(completed, total) {
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    document.getElementById('family-percentage').innerText = `${percentage}%`;
    document.getElementById('family-done').innerText = completed;
    document.getElementById('family-total').innerText = total;

    const ring = document.getElementById('family-progress-ring');
    const radius = ring.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;

    ring.style.strokeDasharray = `${circumference} ${circumference}`;
    const offset = circumference - (percentage / 100) * circumference;
    ring.style.strokeDashoffset = offset;
}

export async function toggleChore(activeChoreId) {
    const previous = state.activeChores.find(chore => chore.id === activeChoreId);
    if (!previous) return;
    try {
        const response = await fetch('/api/actions/toggle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activeChoreId })
        });
        const envelope = await response.json();
        if (!response.ok) throw new Error(envelope.error || 'Chore could not be updated');
        applyServerEnvelope(envelope);
        const updated = state.activeChores.find(chore => chore.id === activeChoreId);
        if (updated?.pendingApproval && !previous.pendingApproval) {
            showToast(`${updated.title} is ready for parent review.`);
        }
        if (updated?.completed && !previous.completed) {
            celebrate({ particleCount: 28, spread: 46, origin: { y: 0.72 } });
            const memberChores = state.activeChores.filter(chore => chore.kidId === updated.kidId);
            if (memberChores.length && memberChores.every(chore => chore.completed)) {
                window.setTimeout(celebrateKidCompletion, 250);
            }
        }
    } catch (error) {
        setSyncStatus(false);
        showToast(error.message, true);
    }
}

export async function claimReward(kidId, rewardId) {
    const kid = state.kids.find(k => k.id === kidId);
    const reward = state.rewards.find(r => r.id === rewardId);

    if (!kid || !reward || kid.points < reward.cost) return;

    const confirmTitle = reward.requiresApproval ? 'Request Reward?' : 'Claim Reward?';
    const confirmText = reward.requiresApproval
        ? `Request "${reward.title}" for ${kid.name}? ${reward.cost} points will be spent after parent approval.`
        : `Deduct ${reward.cost} points from ${kid.name} for "${reward.title}"?`;
    const confirmed = await showConfirm(confirmTitle, confirmText);

    if (confirmed) {
        try {
            const response = await fetch('/api/actions/claim', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kidId, rewardId })
            });
            const envelope = await response.json();
            if (!response.ok) throw new Error(envelope.error || 'Reward could not be claimed');
            applyServerEnvelope(envelope);
            if (envelope.pendingApproval) {
                showToast(`${reward.title} is ready for parent review.`);
            } else {
                celebrate({
                    particleCount: 64,
                    spread: 76,
                    colors: ['#f0bd3d', '#e84d63', '#4f7cff', '#3fa675'],
                    origin: { y: 0.62 }
                });
                showToast(`${kid.name} claimed ${reward.title}.`);
            }
        } catch (error) {
            showToast(error.message, true);
        }
    }
}
