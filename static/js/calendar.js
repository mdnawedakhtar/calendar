/* ==========================================
   AeroCalendar - Calendar Rendering Engine
   ========================================== */

import { api } from './api.js';

// Global state variables for navigation
let currentDate = new Date(); // Focus date
let eventsCache = [];

// Exports
export function setEventsCache(events) {
    eventsCache = events;
}

export function getCurrentDate() {
    return currentDate;
}

export function setCurrentDate(date) {
    currentDate = new Date(date);
}

// Format helpers
export function getYYYYMMDD(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getLocalISOString(date) {
    const pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function parseEventDate(evt, key) {
    const val = evt[key];
    if (!val) return new Date();
    if (evt.all_day && !val.includes('T')) {
        return new Date(val + 'T00:00:00');
    }
    return new Date(val);
}

// Expands recurring events within a given date window [windowStart, windowEnd]
export function getExpandedEvents(events, windowStart, windowEnd) {
    const expanded = [];
    const startLimit = new Date(windowStart);
    const endLimit = new Date(windowEnd);

    events.forEach(evt => {
        const evtStart = parseEventDate(evt, 'start_date');
        const evtEnd = parseEventDate(evt, 'end_date');
        const durationMs = evtEnd - evtStart;

        if (evt.recurrence === 'none') {
            // Check if non-recurring event falls in window
            if (evtStart <= endLimit && evtEnd >= startLimit) {
                expanded.push(evt);
            }
            return;
        }

        // Handle Recurrence
        let currentInstanceStart = new Date(evtStart);
        
        // Loop and generate instances
        // To prevent infinite loops, cap iterations at 366
        let iterations = 0;
        while (currentInstanceStart <= endLimit && iterations < 366) {
            iterations++;
            
            const currentInstanceEnd = new Date(currentInstanceStart.getTime() + durationMs);

            // If instance overlaps with active view window, keep it
            if (currentInstanceStart <= endLimit && currentInstanceEnd >= startLimit) {
                // Create instance object
                expanded.push({
                    ...evt,
                    isInstance: true,
                    originalId: evt.id,
                    // Unique instance ID
                    id: `${evt.id}_${getYYYYMMDD(currentInstanceStart)}`,
                    start_date: evt.all_day ? getYYYYMMDD(currentInstanceStart) : getLocalISOString(currentInstanceStart),
                    end_date: evt.all_day ? getYYYYMMDD(currentInstanceEnd) : getLocalISOString(currentInstanceEnd)
                });
            }

            // Move to next occurrence
            if (evt.recurrence === 'daily') {
                currentInstanceStart.setDate(currentInstanceStart.getDate() + 1);
            } else if (evt.recurrence === 'weekly') {
                currentInstanceStart.setDate(currentInstanceStart.getDate() + 7);
            } else if (evt.recurrence === 'monthly') {
                const currentMonth = currentInstanceStart.getMonth();
                currentInstanceStart.setMonth(currentMonth + 1);
                if (currentInstanceStart.getMonth() !== (currentMonth + 1) % 12) {
                    currentInstanceStart.setDate(0);
                }
            } else {
                break;
            }
        }
    });

    return expanded;
}

/* ==========================================
   MONTH VIEW RENDERING
   ========================================== */
export function renderMonthView(activeDate, events) {
    const gridBody = document.getElementById('month-days-grid');
    if (!gridBody) return;
    gridBody.innerHTML = '';

    const year = activeDate.getFullYear();
    const month = activeDate.getMonth();

    // First day of current month
    const firstDayOfMonth = new Date(year, month, 1);
    // Last day of current month
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Number of days in previous month to fill the first row
    const prevMonthPadding = firstDayOfMonth.getDay(); // 0 is Sunday
    const totalDays = lastDayOfMonth.getDate();

    // Calculate grid range for recurrence expansion
    const rangeStart = new Date(year, month, 1 - prevMonthPadding);
    const rangeEnd = new Date(year, month + 1, 42 - prevMonthPadding - totalDays); // 42 cells total

    // Expand events
    const activeEvents = getExpandedEvents(events, rangeStart, rangeEnd);

    // Generate days (42 cells: 6 weeks * 7 days)
    for (let i = 0; i < 42; i++) {
        const dayDate = new Date(year, month, 1 - prevMonthPadding + i);
        const dateStr = getYYYYMMDD(dayDate);
        
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        cell.dataset.date = dateStr;
        
        // Highlight month boundary
        if (dayDate.getMonth() !== month) {
            cell.classList.add('prev-next-month');
        }

        // Highlight today
        const today = new Date();
        if (dayDate.getDate() === today.getDate() && 
            dayDate.getMonth() === today.getMonth() && 
            dayDate.getFullYear() === today.getFullYear()) {
            cell.classList.add('today');
        }

        // Day label
        const numLabel = document.createElement('span');
        numLabel.className = 'day-number';
        numLabel.textContent = dayDate.getDate();
        cell.appendChild(numLabel);

        // Event container
        const eventsContainer = document.createElement('div');
        eventsContainer.className = 'day-events-container';
        cell.appendChild(eventsContainer);

        // Add events to container
        const cellEvents = activeEvents.filter(evt => {
            const startStr = evt.start_date.split('T')[0];
            return startStr === dateStr;
        });

        cellEvents.forEach(evt => {
            const badge = document.createElement('div');
            badge.className = `event-badge category-${evt.category.toLowerCase()}`;
            badge.textContent = evt.title;
            badge.draggable = true;
            badge.dataset.eventId = evt.id; // Could be virtual instance ID
            badge.dataset.dbId = evt.originalId || evt.id; // DB Key
            
            // Open info dialog on click
            badge.addEventListener('click', (e) => {
                e.stopPropagation();
                showEventDetails(evt);
            });

            // HTML5 Drag and Drop Handlers
            badge.addEventListener('dragstart', (e) => {
                badge.classList.add('dragging');
                e.dataTransfer.setData('text/plain', badge.dataset.dbId);
                e.dataTransfer.effectAllowed = 'move';
            });

            badge.addEventListener('dragend', () => {
                badge.classList.remove('dragging');
            });

            eventsContainer.appendChild(badge);
        });

        // Cell Drop Targets
        cell.addEventListener('dragover', (e) => {
            e.preventDefault();
        });

        cell.addEventListener('dragenter', (e) => {
            e.preventDefault();
            cell.classList.add('drag-over');
        });

        cell.addEventListener('dragleave', () => {
            cell.classList.remove('drag-over');
        });

        cell.addEventListener('drop', async (e) => {
            cell.classList.remove('drag-over');
            const eventId = e.dataTransfer.getData('text/plain');
            const targetDate = cell.dataset.date;
            
            if (eventId && targetDate) {
                try {
                    // Update event start and end dates
                    const matchedEvent = events.find(evt => evt.id === Number(eventId));
                    if (matchedEvent) {
                        const originalStart = new Date(matchedEvent.start_date);
                        const originalEnd = new Date(matchedEvent.end_date);
                        const durationMs = originalEnd - originalStart;

                        // Create new date objects keeping times intact
                        const newStartDate = new Date(targetDate + 'T00:00:00');
                        if (!matchedEvent.all_day) {
                            newStartDate.setHours(originalStart.getHours(), originalStart.getMinutes());
                        }
                        const newEndDate = new Date(newStartDate.getTime() + durationMs);

                        const payload = {
                            start_date: matchedEvent.all_day ? targetDate : getLocalISOString(newStartDate),
                            end_date: matchedEvent.all_day ? getYYYYMMDD(newEndDate) : getLocalISOString(newEndDate)
                        };

                        await api.updateEvent(eventId, payload);
                        
                        // Fire event reload
                        document.dispatchEvent(new CustomEvent('requestRefresh'));
                    }
                } catch (err) {
                    console.error("Failed to reschedule event:", err);
                }
            }
        });

        gridBody.appendChild(cell);
    }
}

/* ==========================================
   WEEK VIEW RENDERING
   ========================================== */
export function renderWeekView(activeDate, events) {
    const headerRow = document.getElementById('week-header-days');
    const hoursGrid = document.getElementById('week-hours-grid');
    if (!headerRow || !hoursGrid) return;

    headerRow.innerHTML = '';
    hoursGrid.innerHTML = '';

    // Calculate start of week (Sunday)
    const startOfWeek = new Date(activeDate);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day);

    // Expand events for this week
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 7);
    const activeEvents = getExpandedEvents(events, startOfWeek, endOfWeek);

    // 1. Render Headers
    // Corner empty cell
    const cornerCell = document.createElement('div');
    cornerCell.className = 'week-header-cell';
    headerRow.appendChild(cornerCell);

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weekDates = [];

    for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);
        weekDates.push(d);

        const headerCell = document.createElement('div');
        headerCell.className = 'week-header-cell';
        
        const today = new Date();
        if (d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()) {
            headerCell.classList.add('today');
        }

        headerCell.innerHTML = `
            <span>${weekDays[i]}</span>
            <span class="day-num">${d.getDate()}</span>
        `;
        headerRow.appendChild(headerCell);
    }

    // 2. Render Hour Rows & Columns
    // Hour labels column
    const labelsCol = document.createElement('div');
    labelsCol.className = 'hour-label-col';
    for (let hour = 0; hour < 24; hour++) {
        const label = document.createElement('div');
        label.className = 'hour-label';
        const displayHour = hour === 0 ? '12 AM' : hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
        label.textContent = displayHour;
        labelsCol.appendChild(label);
    }
    hoursGrid.appendChild(labelsCol);

    // Draw horizontal lines across the grid
    for (let hour = 0; hour < 24; hour++) {
        const line = document.createElement('div');
        line.className = 'hour-row-line';
        line.style.top = `${hour * 50}px`;
        hoursGrid.appendChild(line);
    }

    // Render 7 columns for events
    for (let col = 0; col < 7; col++) {
        const dayDate = weekDates[col];
        const dateStr = getYYYYMMDD(dayDate);
        
        const colContainer = document.createElement('div');
        colContainer.className = 'week-day-col';
        colContainer.dataset.date = dateStr;

        // Find events on this day
        const dayEvents = activeEvents.filter(evt => {
            const startStr = evt.start_date.split('T')[0];
            return startStr === dateStr && !evt.all_day; // Hide all-day from hour slots for simplicity
        });

        dayEvents.forEach(evt => {
            const start = parseEventDate(evt, 'start_date');
            const end = parseEventDate(evt, 'end_date');
            
            const startHour = start.getHours() + (start.getMinutes() / 60);
            const endHour = end.getHours() + (end.getMinutes() / 60);
            const duration = Math.max(0.5, endHour - startHour); // Minimum 30 mins

            const eventBlock = document.createElement('div');
            eventBlock.className = `hour-grid-event category-${evt.category.toLowerCase()}`;
            eventBlock.style.top = `${startHour * 50}px`;
            eventBlock.style.height = `${duration * 50}px`;
            
            const timeFormat = { hour: 'numeric', minute: '2-digit', hour12: true };
            const startFormatted = start.toLocaleTimeString('en-US', timeFormat);
            
            eventBlock.innerHTML = `
                <div>${escapeHTML(evt.title)}</div>
                <div class="event-time-meta">${startFormatted}</div>
            `;

            eventBlock.addEventListener('click', () => {
                showEventDetails(evt);
            });

            colContainer.appendChild(eventBlock);
        });

        hoursGrid.appendChild(colContainer);
    }
}

/* ==========================================
   DAY VIEW RENDERING
   ========================================== */
export function renderDayView(activeDate, events) {
    const header = document.getElementById('day-header-day');
    const hoursGrid = document.getElementById('day-hours-grid');
    if (!header || !hoursGrid) return;

    // Formatting date header
    const formattedDate = activeDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    header.textContent = formattedDate;
    
    hoursGrid.innerHTML = '';

    // Expand events
    const nextDay = new Date(activeDate);
    nextDay.setDate(nextDay.getDate() + 1);
    const activeEvents = getExpandedEvents(events, activeDate, nextDay);
    const dateStr = getYYYYMMDD(activeDate);

    // 1. Hour labels column
    const labelsCol = document.createElement('div');
    labelsCol.className = 'hour-label-col';
    for (let hour = 0; hour < 24; hour++) {
        const label = document.createElement('div');
        label.className = 'hour-label';
        const displayHour = hour === 0 ? '12 AM' : hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
        label.textContent = displayHour;
        labelsCol.appendChild(label);
    }
    hoursGrid.appendChild(labelsCol);

    // Draw horizontal lines across the grid
    for (let hour = 0; hour < 24; hour++) {
        const line = document.createElement('div');
        line.className = 'hour-row-line';
        line.style.top = `${hour * 50}px`;
        hoursGrid.appendChild(line);
    }

    // 2. Day column
    const colContainer = document.createElement('div');
    colContainer.className = 'week-day-col';
    colContainer.dataset.date = dateStr;

    // Filter non-all-day events for today
    const dayEvents = activeEvents.filter(evt => {
        const startStr = evt.start_date.split('T')[0];
        return startStr === dateStr && !evt.all_day;
    });

    dayEvents.forEach(evt => {
        const start = parseEventDate(evt, 'start_date');
        const end = parseEventDate(evt, 'end_date');
        
        const startHour = start.getHours() + (start.getMinutes() / 60);
        const endHour = end.getHours() + (end.getMinutes() / 60);
        const duration = Math.max(0.5, endHour - startHour);

        const eventBlock = document.createElement('div');
        eventBlock.className = `hour-grid-event category-${evt.category.toLowerCase()}`;
        eventBlock.style.top = `${startHour * 50}px`;
        eventBlock.style.height = `${duration * 50}px`;
        
        const timeFormat = { hour: 'numeric', minute: '2-digit', hour12: true };
        const startFormatted = start.toLocaleTimeString('en-US', timeFormat);
        const endFormatted = end.toLocaleTimeString('en-US', timeFormat);
        
        eventBlock.innerHTML = `
            <div style="font-size: 0.9rem;">${escapeHTML(evt.title)}</div>
            <div class="event-time-meta">${startFormatted} - ${endFormatted}</div>
            ${evt.location ? `<div class="event-time-meta" style="margin-top:2px;">📍 ${escapeHTML(evt.location)}</div>` : ''}
        `;

        eventBlock.addEventListener('click', () => {
            showEventDetails(evt);
        });

        colContainer.appendChild(eventBlock);
    });

    hoursGrid.appendChild(colContainer);
}

/* ==========================================
   AGENDA VIEW RENDERING
   ========================================== */
export function renderAgendaView(activeDate, events) {
    const agendaContainer = document.getElementById('agenda-events-list');
    if (!agendaContainer) return;
    agendaContainer.innerHTML = '';

    // Expand events starting from current date up to 30 days later
    const agendaEnd = new Date(activeDate);
    agendaEnd.setDate(agendaEnd.getDate() + 30);
    const activeEvents = getExpandedEvents(events, activeDate, agendaEnd);

    if (activeEvents.length === 0) {
        agendaContainer.innerHTML = `
            <div class="agenda-no-events">
                <svg viewBox="0 0 24 24" width="48" height="48" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <p>No events scheduled for the next 30 days.</p>
            </div>
        `;
        return;
    }

    // Group activeEvents by date
    const groups = {};
    activeEvents.forEach(evt => {
        const dStr = evt.start_date.split('T')[0];
        if (!groups[dStr]) groups[dStr] = [];
        groups[dStr].push(evt);
    });

    // Sort dates ascending
    const sortedDates = Object.keys(groups).sort();

    sortedDates.forEach(dateKey => {
        const dateObj = new Date(dateKey + 'T00:00:00');
        const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
        const dayDate = dateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });

        const groupDiv = document.createElement('div');
        groupDiv.className = 'agenda-day-group';
        
        const dateCol = document.createElement('div');
        dateCol.className = 'agenda-date-column';
        dateCol.innerHTML = `
            <span class="agenda-day-name">${dayName}</span>
            <span class="agenda-day-date">${dayDate}</span>
        `;
        groupDiv.appendChild(dateCol);

        const eventsCol = document.createElement('div');
        eventsCol.className = 'agenda-events-column';

        // Sort events inside the day chronologically
        const dayEvts = groups[dateKey].sort((a,b) => {
            if (a.all_day && !b.all_day) return -1;
            if (!a.all_day && b.all_day) return 1;
            return a.start_date.localeCompare(b.start_date);
        });

        dayEvts.forEach(evt => {
            const card = document.createElement('div');
            card.className = 'agenda-card';
            
            // Format time range
            let timeText = 'All Day';
            if (!evt.all_day) {
                const sTime = parseEventDate(evt, 'start_date').toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
                const eTime = parseEventDate(evt, 'end_date').toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
                timeText = `${sTime} - ${eTime}`;
            }

            card.innerHTML = `
                <div class="agenda-card-left">
                    <span class="agenda-card-title">${escapeHTML(evt.title)}</span>
                    <div class="agenda-card-meta">
                        <div>
                            <span class="agenda-category-dot dot-${evt.category.toLowerCase()}"></span>
                            <span>${evt.category}</span>
                        </div>
                        <div>🕒 ${timeText}</div>
                        ${evt.location ? `<div>📍 ${escapeHTML(evt.location)}</div>` : ''}
                    </div>
                </div>
                <div class="agenda-card-right">
                    <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
            `;

            card.addEventListener('click', () => {
                showEventDetails(evt);
            });

            eventsCol.appendChild(card);
        });

        groupDiv.appendChild(eventsCol);
        agendaContainer.appendChild(groupDiv);
    });
}

/* ==========================================
   MINI PREVIEW CALENDAR RENDERING
   ========================================== */
export function renderMiniCalendar(activeDate, events) {
    const miniMonthYear = document.getElementById('mini-calendar-month-year');
    const miniDaysGrid = document.getElementById('mini-days-grid');
    if (!miniMonthYear || !miniDaysGrid) return;

    miniDaysGrid.innerHTML = '';

    const year = activeDate.getFullYear();
    const month = activeDate.getMonth();

    miniMonthYear.textContent = activeDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const firstDay = new Date(year, month, 1).getDay();
    const numDays = new Date(year, month + 1, 0).getDate();

    // Fill offset from previous month
    const prevMonthNumDays = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i--) {
        const d = prevMonthNumDays - i;
        const miniDay = document.createElement('div');
        miniDay.className = 'mini-day prev-next';
        miniDay.textContent = d;
        miniDaysGrid.appendChild(miniDay);
    }

    // Fill days of current month
    for (let dayNum = 1; dayNum <= numDays; dayNum++) {
        const miniDay = document.createElement('div');
        miniDay.className = 'mini-day';
        miniDay.textContent = dayNum;

        const dayDate = new Date(year, month, dayNum);
        const dayDateStr = getYYYYMMDD(dayDate);

        // Check if today
        const today = new Date();
        if (dayNum === today.getDate() && month === today.getMonth() && year === today.getFullYear()) {
            miniDay.classList.add('today');
        }

        // Highlight selected focus day
        if (dayNum === currentDate.getDate() && month === currentDate.getMonth() && year === currentDate.getFullYear()) {
            miniDay.classList.add('active');
        }

        // Check if date has events or holidays
        const dayExpanded = getExpandedEvents(events, dayDate, new Date(year, month, dayNum + 1));
        const hasHoliday = dayExpanded.some(evt => evt.category === 'Holiday');
        const hasEvent = dayExpanded.some(evt => evt.category !== 'Holiday');

        if (hasHoliday) {
            miniDay.classList.add('has-holiday');
        }
        if (hasEvent) {
            miniDay.classList.add('has-event');
        }

        // Select mini day listener
        miniDay.addEventListener('click', () => {
            currentDate = dayDate;
            document.dispatchEvent(new CustomEvent('requestRefresh'));
        });

        miniDaysGrid.appendChild(miniDay);
    }

    // Fill next month offset to complete rows
    const totalRendered = firstDay + numDays;
    const remaining = totalRendered % 7 === 0 ? 0 : 7 - (totalRendered % 7);
    for (let i = 1; i <= remaining; i++) {
        const miniDay = document.createElement('div');
        miniDay.className = 'mini-day prev-next';
        miniDay.textContent = i;
        miniDaysGrid.appendChild(miniDay);
    }
}

/* ==========================================
   EVENT DETAIL POPOVER DISPATCHER
   ========================================== */
function showEventDetails(eventInstance) {
    const detailModal = document.getElementById('event-details-modal');
    if (!detailModal) return;

    // Fill information
    document.getElementById('detail-title').textContent = eventInstance.title;
    
    // Category Tag
    const catBadge = document.getElementById('detail-category-badge');
    catBadge.textContent = eventInstance.category;
    catBadge.className = `category-tag tag-${eventInstance.category.toLowerCase()}`;

    // Time text
    const start = parseEventDate(eventInstance, 'start_date');
    const end = parseEventDate(eventInstance, 'end_date');
    const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
    const dateFormatted = start.toLocaleDateString('en-US', options);
    
    let timeFormatted = '';
    if (eventInstance.all_day) {
        timeFormatted = `${dateFormatted} · All Day`;
    } else {
        const tOpts = { hour: 'numeric', minute: '2-digit', hour12: true };
        const sTime = start.toLocaleTimeString('en-US', tOpts);
        const eTime = end.toLocaleTimeString('en-US', tOpts);
        timeFormatted = `${dateFormatted} · ${sTime} - ${eTime}`;
    }
    document.getElementById('detail-time-text').textContent = timeFormatted;

    // Location
    const locRow = document.getElementById('detail-location-container');
    const locText = document.getElementById('detail-location-text');
    if (eventInstance.location) {
        locRow.classList.remove('hidden');
        locText.textContent = eventInstance.location;
    } else {
        locRow.classList.add('hidden');
    }

    // Recurrence
    const recRow = document.getElementById('detail-recurrence-container');
    const recText = document.getElementById('detail-recurrence-text');
    if (eventInstance.recurrence && eventInstance.recurrence !== 'none') {
        recRow.classList.remove('hidden');
        recText.textContent = `Repeats ${eventInstance.recurrence.charAt(0).toUpperCase() + eventInstance.recurrence.slice(1)}`;
    } else {
        recRow.classList.add('hidden');
    }

    // Description
    const descSection = document.querySelector('.detail-description-section');
    const descText = document.getElementById('detail-description');
    if (eventInstance.description) {
        descSection.classList.remove('hidden');
        descText.textContent = eventInstance.description;
    } else {
        descSection.classList.add('hidden');
    }

    // Bind edit and delete clicks (passing DB identifiers)
    const dbId = eventInstance.originalId || eventInstance.id;
    
    // Store reference to close handler
    const editBtn = document.getElementById('btn-edit-detail');
    const deleteBtn = document.getElementById('btn-delete-detail');

    // Replace elements with clean clones to purge old event listeners
    const newEditBtn = editBtn.cloneNode(true);
    const newDeleteBtn = deleteBtn.cloneNode(true);
    editBtn.parentNode.replaceChild(newEditBtn, editBtn);
    deleteBtn.parentNode.replaceChild(newDeleteBtn, deleteBtn);

    // Edit handler
    newEditBtn.addEventListener('click', () => {
        detailModal.classList.add('hidden');
        // Retrieve original event item to load edit fields
        const originalEvt = eventsCache.find(e => e.id === Number(dbId));
        if (originalEvt) {
            document.dispatchEvent(new CustomEvent('requestEditEvent', { detail: originalEvt }));
        }
    });

    // Delete handler
    newDeleteBtn.addEventListener('click', async () => {
        if (confirm("Are you sure you want to delete this event?")) {
            try {
                await api.deleteEvent(dbId);
                detailModal.classList.add('hidden');
                document.dispatchEvent(new CustomEvent('requestRefresh'));
            } catch (err) {
                console.error("Failed to delete event:", err);
            }
        }
    });

    // Open popover
    detailModal.classList.remove('hidden');
}

// Helpers
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
