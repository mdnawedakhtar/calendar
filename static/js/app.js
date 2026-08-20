/* ==========================================
   AeroCalendar - Main Coordinator
   ========================================== */

import { api } from './api.js';
import { loadTasks, initTasks } from './tasks.js';
import { updateStatistics } from './stats.js';
import { 
    getCurrentDate, 
    setCurrentDate, 
    renderMonthView, 
    renderWeekView, 
    renderDayView, 
    renderAgendaView, 
    renderMiniCalendar,
    setEventsCache
} from './calendar.js';

// Application state
let currentView = 'month'; // 'month' | 'week' | 'day' | 'agenda' | 'stats'
let activeCategories = new Set(['Work', 'Personal', 'Health', 'Education', 'Holiday', 'Other']);
let searchQuery = '';
let allRawEvents = [];
let allRawTasks = [];

// DOM Elements
const calendarTitle = document.getElementById('calendar-title');
const btnToday = document.getElementById('btn-today');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const searchInput = document.getElementById('search-events-input');
const viewTabs = document.querySelectorAll('.view-tabs .tab-item');
const btnStatsToggle = document.getElementById('btn-stats-toggle');
const btnThemeToggle = document.getElementById('btn-theme-toggle');

// Modal Elements
const eventModal = document.getElementById('event-modal');
const eventForm = document.getElementById('event-form');
const modalTitleLabel = document.getElementById('modal-title-label');
const btnCloseEventModal = document.getElementById('btn-close-event-modal');
const btnCancelEvent = document.getElementById('btn-cancel-event');
const btnDeleteEvent = document.getElementById('btn-delete-event');
const eventAllDay = document.getElementById('event-all-day');
const timeInputsWrapper = document.getElementById('time-inputs-wrapper');

const detailModal = document.getElementById('event-details-modal');
const btnCloseDetailModal = document.getElementById('btn-close-detail-modal');

// Category Checkboxes
const filterCheckboxes = document.querySelectorAll('.category-filters input');

// View Containers
const views = {
    month: document.getElementById('view-month'),
    week: document.getElementById('view-week'),
    day: document.getElementById('view-day'),
    agenda: document.getElementById('view-agenda'),
    stats: document.getElementById('view-stats')
};

/* ==========================================
   INITIALIZATION
   ========================================== */
async function initializeApp() {
    // 1. Initialize Tasks checklist
    initTasks();
    await loadTasks();

    // 2. Fetch and render initial calendar state
    await refreshCalendarData();

    // 3. Bind UI listeners
    bindHeaderListeners();
    bindSidebarListeners();
    bindModalListeners();
    bindGlobalCustomEvents();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp, { once: true });
} else {
    initializeApp();
}

/* ==========================================
   DATA HANDLING
   ========================================== */
async function refreshCalendarData() {
    try {
        allRawEvents = await api.getEvents();
        allRawTasks = await api.getTasks();
        
        // Cache original values in calendar engine for editing
        setEventsCache(allRawEvents);

        // Apply filters locally (categories + search)
        const filteredEvents = allRawEvents.filter(evt => {
            const matchesCategory = activeCategories.has(evt.category);
            const matchesSearch = searchQuery === '' || 
                evt.title.toLowerCase().includes(searchQuery) || 
                (evt.description && evt.description.toLowerCase().includes(searchQuery));
            return matchesCategory && matchesSearch;
        });

        // Trigger updates in views and statistics dashboard
        renderActiveView(filteredEvents);
        renderMiniCalendar(getCurrentDate(), allRawEvents); // Mini preview has dots for all events
        updateStatistics(filteredEvents, allRawTasks);
    } catch (err) {
        console.error("Error refreshing calendar data:", err);
    }
}

/* ==========================================
   RENDER SWITCHER
   ========================================== */
function renderActiveView(events) {
    const activeDate = getCurrentDate();
    
    // Hide all view panels first
    Object.values(views).forEach(container => container.classList.add('hidden'));

    // Display title & active layout container
    if (currentView === 'month') {
        views.month.classList.remove('hidden');
        calendarTitle.textContent = activeDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        renderMonthView(activeDate, events);
    } else if (currentView === 'week') {
        views.week.classList.remove('hidden');
        // Render Title as range (e.g. Jun 22 - Jun 28, 2026)
        const startOfWeek = new Date(activeDate);
        startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        
        const startStr = startOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const endStr = endOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        calendarTitle.textContent = `${startStr} - ${endStr}`;
        renderWeekView(activeDate, events);
    } else if (currentView === 'day') {
        views.day.classList.remove('hidden');
        calendarTitle.textContent = activeDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        renderDayView(activeDate, events);
    } else if (currentView === 'agenda') {
        views.agenda.classList.remove('hidden');
        calendarTitle.textContent = "Agenda Plan";
        renderAgendaView(activeDate, events);
    } else if (currentView === 'stats') {
        views.stats.classList.remove('hidden');
        calendarTitle.textContent = "Data Analytics";
    }
}

/* ==========================================
   UI EVENT LISTENERS
   ========================================== */
function bindHeaderListeners() {
    // Navigate Previous
    btnPrev.addEventListener('click', () => {
        const date = new Date(getCurrentDate());
        if (currentView === 'month' || currentView === 'stats') {
            date.setDate(1); // Prevent overflow
            date.setMonth(date.getMonth() - 1);
        } else if (currentView === 'week') {
            date.setDate(date.getDate() - 7);
        } else if (currentView === 'day') {
            date.setDate(date.getDate() - 1);
        } else if (currentView === 'agenda') {
            date.setDate(date.getDate() - 30);
        }
        setCurrentDate(date);
        refreshCalendarData();
    });

    // Navigate Next
    btnNext.addEventListener('click', () => {
        const date = new Date(getCurrentDate());
        if (currentView === 'month' || currentView === 'stats') {
            date.setDate(1); // Prevent overflow
            date.setMonth(date.getMonth() + 1);
        } else if (currentView === 'week') {
            date.setDate(date.getDate() + 7);
        } else if (currentView === 'day') {
            date.setDate(date.getDate() + 1);
        } else if (currentView === 'agenda') {
            date.setDate(date.getDate() + 30);
        }
        setCurrentDate(date);
        refreshCalendarData();
    });

    // Today Button
    btnToday.addEventListener('click', () => {
        setCurrentDate(new Date());
        refreshCalendarData();
    });

    // View tab switchers
    viewTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            viewTabs.forEach(t => t.classList.remove('active'));
            btnStatsToggle.classList.remove('active'); // Unselect stats icon
            tab.classList.add('active');
            currentView = tab.dataset.view;
            refreshCalendarData();
        });
    });

    // Stats View Toggle Icon
    btnStatsToggle.addEventListener('click', () => {
        viewTabs.forEach(t => t.classList.remove('active'));
        btnStatsToggle.classList.add('active');
        currentView = 'stats';
        refreshCalendarData();
    });

    // Live search filtering
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        refreshCalendarData();
    });

    // Theme Toggle Theme logic
    btnThemeToggle.addEventListener('click', () => {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', nextTheme);
    });
}

function bindSidebarListeners() {
    // Category checks toggling
    filterCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            const cat = checkbox.dataset.category;
            if (checkbox.checked) {
                activeCategories.add(cat);
            } else {
                activeCategories.delete(cat);
            }
            refreshCalendarData();
        });
    });

    // Mini Calendar nav arrows
    document.getElementById('mini-prev').addEventListener('click', () => {
        const date = new Date(getCurrentDate());
        date.setDate(1);
        date.setMonth(date.getMonth() - 1);
        setCurrentDate(date);
        refreshCalendarData();
    });

    document.getElementById('mini-next').addEventListener('click', () => {
        const date = new Date(getCurrentDate());
        date.setDate(1);
        date.setMonth(date.getMonth() + 1);
        setCurrentDate(date);
        refreshCalendarData();
    });

    // Create Event triggering
    document.getElementById('btn-create-event').addEventListener('click', () => {
        openCreateModal();
    });
}

function bindModalListeners() {
    // Close creators
    btnCloseEventModal.addEventListener('click', closeCreateModal);
    btnCancelEvent.addEventListener('click', closeCreateModal);
    
    // Close detail popover
    btnCloseDetailModal.addEventListener('click', () => {
        detailModal.classList.add('hidden');
    });

    // Checkbox toggling for all-day field (show/hide time inputs)
    eventAllDay.addEventListener('change', (e) => {
        if (e.target.checked) {
            timeInputsWrapper.classList.add('hidden');
        } else {
            timeInputsWrapper.classList.remove('hidden');
        }
    });

    // Save Event submit logic
    eventForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const eventId = document.getElementById('event-id-input').value;
        const title = document.getElementById('event-title').value.trim();
        const start_date = document.getElementById('event-start-date').value;
        const end_date = document.getElementById('event-end-date').value;
        const category = document.getElementById('event-category').value;
        const all_day = eventAllDay.checked;
        const start_time = document.getElementById('event-start-time').value;
        const end_time = document.getElementById('event-end-time').value;
        const location = document.getElementById('event-location').value.trim();
        const description = document.getElementById('event-description').value.trim();
        const recurrence = document.getElementById('event-recurrence').value;

        // Date assembly
        let apiStart = start_date;
        let apiEnd = end_date;
        if (!all_day) {
            apiStart = `${start_date}T${start_time}:00`;
            apiEnd = `${end_date}T${end_time}:00`;
        }

        const payload = {
            title,
            start_date: apiStart,
            end_date: apiEnd,
            category,
            all_day,
            location,
            description,
            recurrence
        };

        try {
            if (eventId) {
                // Update
                await api.updateEvent(eventId, payload);
            } else {
                // Create
                await api.createEvent(payload);
            }
            closeCreateModal();
            refreshCalendarData();
        } catch (err) {
            console.error("Failed to save event:", err);
        }
    });

    // Delete Event inside modal
    btnDeleteEvent.addEventListener('click', async () => {
        const eventId = document.getElementById('event-id-input').value;
        if (eventId && confirm("Are you sure you want to delete this event?")) {
            try {
                await api.deleteEvent(eventId);
                closeCreateModal();
                refreshCalendarData();
            } catch (err) {
                console.error("Failed to delete event:", err);
            }
        }
    });
}

function bindGlobalCustomEvents() {
    // Inter-module listeners
    document.addEventListener('requestRefresh', () => {
        refreshCalendarData();
    });

    document.addEventListener('requestEditEvent', (e) => {
        openEditModal(e.detail);
    });

    // Hook task completion rate change events
    document.addEventListener('tasksUpdated', (e) => {
        allRawTasks = e.detail;
        updateStatistics(allRawEvents.filter(evt => activeCategories.has(evt.category)), allRawTasks);
    });
}

/* ==========================================
   MODAL CONTROLLERS
   ========================================== */
function openCreateModal() {
    eventForm.reset();
    document.getElementById('event-id-input').value = '';
    modalTitleLabel.textContent = 'Create Event';
    
    // Set default values (today)
    const todayStr = getYYYYMMDD(getCurrentDate());
    document.getElementById('event-start-date').value = todayStr;
    document.getElementById('event-end-date').value = todayStr;
    document.getElementById('event-start-time').value = '09:00';
    document.getElementById('event-end-time').value = '10:00';
    eventAllDay.checked = false;
    timeInputsWrapper.classList.remove('hidden');

    btnDeleteEvent.classList.add('hidden');
    eventModal.classList.remove('hidden');
}

function openEditModal(eventItem) {
    document.getElementById('event-id-input').value = eventItem.id;
    modalTitleLabel.textContent = 'Edit Event';

    document.getElementById('event-title').value = eventItem.title;
    document.getElementById('event-category').value = eventItem.category;
    document.getElementById('event-location').value = eventItem.location || '';
    document.getElementById('event-description').value = eventItem.description || '';
    document.getElementById('event-recurrence').value = eventItem.recurrence || 'none';
    
    const isAllDay = eventItem.all_day;
    eventAllDay.checked = isAllDay;
    
    if (isAllDay) {
        document.getElementById('event-start-date').value = eventItem.start_date.split('T')[0];
        document.getElementById('event-end-date').value = eventItem.end_date.split('T')[0];
        timeInputsWrapper.classList.add('hidden');
    } else {
        const startParts = eventItem.start_date.split('T');
        const endParts = eventItem.end_date.split('T');
        
        document.getElementById('event-start-date').value = startParts[0];
        document.getElementById('event-end-date').value = endParts[0];
        
        if (startParts[1]) {
            document.getElementById('event-start-time').value = startParts[1].slice(0, 5);
        }
        if (endParts[1]) {
            document.getElementById('event-end-time').value = endParts[1].slice(0, 5);
        }
        timeInputsWrapper.classList.remove('hidden');
    }

    btnDeleteEvent.classList.remove('hidden');
    eventModal.classList.remove('hidden');
}

function closeCreateModal() {
    eventModal.classList.add('hidden');
}

function getYYYYMMDD(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
