/* Up next rail */

import { state } from './state.js';
import {
    escapeHTML,
    friendlyDateLabel,
    getTodayString,
    refreshIcons,
    safeColor
} from './util.js';

export function renderSidebarEventsList() {
    const container = document.getElementById('sidebar-up-next-list');
    if (!container) return;
    const today = getTodayString();
    const items = [];

    (state.approvals || []).forEach(approval => items.push({
        priority: 0,
        date: today,
        icon: approval.type === 'chore' ? 'badge-check' : 'gift',
        color: '#f0bd3d',
        title: `${approval.memberName} · ${approval.title}`,
        meta: approval.type === 'chore' ? 'Chore needs approval' : 'Reward request'
    }));

    (state.notes || []).filter(note => !note.expiresDate || note.expiresDate >= today).forEach(note => items.push({
        priority: 1,
        date: note.expiresDate || today,
        icon: 'pin',
        color: '#3fa675',
        title: note.text,
        meta: note.expiresDate ? `Household note · through ${friendlyDateLabel(note.expiresDate)}` : 'Household note'
    }));

    (state.chores || []).filter(chore => chore.frequency === 'once' && chore.dueDate && !chore.completedAt).forEach(chore => {
        const member = chore.kidId === 'all' ? null : state.kids.find(item => item.id === chore.kidId);
        items.push({
            priority: 2,
            date: chore.dueDate,
            icon: 'circle-check-big',
            color: member?.color || '#4f7cff',
            title: chore.title,
            meta: `${member?.name || 'Everyone'} · ${friendlyDateLabel(chore.dueDate)}`
        });
    });

    (state.exceptions || []).filter(exception => exception.endDate >= today).forEach(exception => {
        const member = exception.kidId === 'all' ? null : state.kids.find(item => item.id === exception.kidId);
        items.push({
            priority: 3,
            date: exception.startDate,
            icon: 'pause',
            color: '#e84d63',
            title: exception.reason || 'Routines paused',
            meta: `${member?.name || 'Everyone'} · ${friendlyDateLabel(exception.startDate)}–${friendlyDateLabel(exception.endDate)}`
        });
    });

    (state.events || []).filter(event => event.date >= today).forEach(event => items.push({
        priority: 4,
        date: event.date,
        icon: 'calendar-days',
        color: safeColor(event.color),
        title: event.title,
        meta: event.time ? `${friendlyDateLabel(event.date)} · ${event.time}` : friendlyDateLabel(event.date)
    }));

    items.sort((a, b) => a.priority - b.priority || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
    container.innerHTML = '';
    if (!items.length) {
        container.innerHTML = '<div class="up-next-empty"><i data-lucide="check-check"></i><span>Nothing needs attention.</span></div>';
    } else {
        items.slice(0, 7).forEach(entry => {
            const item = document.createElement('div');
            item.className = 'sidebar-event-item up-next-item';
            item.innerHTML = `
                <span class="up-next-icon" style="--item-color:${safeColor(entry.color)}"><i data-lucide="${entry.icon}"></i></span>
                <span class="sidebar-event-details">
                    <span class="sidebar-event-title">${escapeHTML(entry.title)}</span>
                    <span class="sidebar-event-time">${escapeHTML(entry.meta)}</span>
                </span>`;
            container.appendChild(item);
        });
    }
    refreshIcons();
}
