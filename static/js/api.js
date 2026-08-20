/* ==========================================
   AeroCalendar - API Helper & LocalStorage Fallback
   ========================================== */

let useLocalStorage = false;

function enableLocalStorage() {
    useLocalStorage = true;
    if (!localStorage.getItem('aero_events')) {
        setLocal('aero_events', adjustMockDatesToCurrent());
    }
    if (!localStorage.getItem('aero_tasks')) {
        setLocal('aero_tasks', MOCK_TASKS);
    }
}

async function requestJson(url, options) {
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        if (error instanceof TypeError) {
            enableLocalStorage();
            return null;
        }
        throw error;
    }
}

// Mock initial data if localStorage is empty
const MOCK_EVENTS = [
    {
        id: 101,
        title: "Project Kickoff Meeting",
        description: "Discussion of team roadmap and goals for Q3 deliverables.",
        category: "Work",
        start_date: "2026-06-22T10:00:00",
        end_date: "2026-06-22T11:30:00",
        all_day: false,
        location: "Conference Room B",
        recurrence: "none"
    },
    {
        id: 102,
        title: "Daily Gym Workout",
        description: "Cardio and strength training circuit.",
        category: "Health",
        start_date: "2026-06-23T07:00:00",
        end_date: "2026-06-23T08:00:00",
        all_day: false,
        location: "Planet Fitness",
        recurrence: "daily"
    },
    {
        id: 103,
        title: "Weekend Trip to Cabin",
        description: "Relaxing nature getaway with friends.",
        category: "Personal",
        start_date: "2026-06-26",
        end_date: "2026-06-28",
        all_day: true,
        location: "Lake Tahoe",
        recurrence: "none"
    },
    {
        id: 104,
        title: "Web Dev Lecture",
        description: "Advanced CSS layout techniques and animations.",
        category: "Education",
        start_date: "2026-06-24T14:00:00",
        end_date: "2026-06-24T16:00:00",
        all_day: false,
        location: "Zoom ID: 893-129-389",
        recurrence: "weekly"
    }
];

const MOCK_TASKS = [
    { id: 201, title: "Review design specifications", completed: true, due_date: "" },
    { id: 202, title: "Refactor calendar layout engine", completed: false, due_date: "" },
    { id: 203, title: "Schedule doctor's appointment", completed: false, due_date: "" },
    { id: 204, title: "Prepare slides for kickoff", completed: false, due_date: "" }
];

// Determine dynamic date offsets for mock data so they stay relevant to current week/month
function adjustMockDatesToCurrent() {
    const today = new Date();
    const diffDays = Math.floor((today - new Date("2026-06-23")) / (1000 * 60 * 60 * 24));
    
    return MOCK_EVENTS.map(evt => {
        const parseDate = (val, all_day) => {
            if (all_day && !val.includes('T')) return new Date(val + 'T00:00:00');
            return new Date(val);
        };
        let start = parseDate(evt.start_date, evt.all_day);
        let end = parseDate(evt.end_date, evt.all_day);
        
        start.setDate(start.getDate() + diffDays);
        end.setDate(end.getDate() + diffDays);
        
        // Format back to ISO strings safely
        const isAllDay = evt.all_day;
        const pad = n => String(n).padStart(2, '0');
        const formatLocal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const formatYYYYMMDD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        
        return {
            ...evt,
            start_date: isAllDay ? formatYYYYMMDD(start) : formatLocal(start),
            end_date: isAllDay ? formatYYYYMMDD(end) : formatLocal(end)
        };
    });
}

// LocalStorage helpers
function getLocal(key, defaultData) {
    const data = localStorage.getItem(key);
    if (!data) {
        localStorage.setItem(key, JSON.stringify(defaultData));
        return defaultData;
    }
    return JSON.parse(data);
}

function setLocal(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

// Check connectivity on startup
async function checkBackendConnection() {
    try {
        const response = await fetch('/api/events');
        if (response.ok) {
            useLocalStorage = false;
            console.log("AeroCalendar API: Connected to Flask Server.");
        } else {
            useLocalStorage = true;
            console.warn("AeroCalendar API: Flask server not responding correctly. Falling back to local storage.");
        }
    } catch (e) {
        enableLocalStorage();
        console.warn("AeroCalendar API: Flask server offline. Falling back to local storage.");
    }
}

// Initialize connection check immediately
await checkBackendConnection();

// Initialize local storage if needed
if (useLocalStorage) {
    enableLocalStorage();
}

// API Methods
export const api = {
    // === EVENTS CRUD ===
    async getEvents() {
        if (useLocalStorage) {
            return getLocal('aero_events', []);
        }
        const response = await requestJson('/api/events');
        return response ?? api.getEvents();
    },

    async createEvent(eventData) {
        if (useLocalStorage) {
            const events = getLocal('aero_events', []);
            const newEvent = {
                ...eventData,
                id: Date.now() // Unique ID
            };
            events.push(newEvent);
            setLocal('aero_events', events);
            return newEvent;
        }
        const response = await requestJson('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventData)
        });
        return response ?? api.createEvent(eventData);
    },

    async updateEvent(eventId, eventData) {
        if (useLocalStorage) {
            const events = getLocal('aero_events', []);
            const index = events.findIndex(e => e.id === Number(eventId));
            if (index !== -1) {
                events[index] = { ...events[index], ...eventData, id: Number(eventId) };
                setLocal('aero_events', events);
                return events[index];
            }
            throw new Error("Event not found");
        }
        const response = await requestJson(`/api/events/${eventId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventData)
        });
        return response ?? api.updateEvent(eventId, eventData);
    },

    async deleteEvent(eventId) {
        if (useLocalStorage) {
            let events = getLocal('aero_events', []);
            events = events.filter(e => e.id !== Number(eventId));
            setLocal('aero_events', events);
            return { message: 'Event deleted successfully' };
        }
        const response = await requestJson(`/api/events/${eventId}`, {
            method: 'DELETE'
        });
        return response ?? api.deleteEvent(eventId);
    },

    // === TASKS CRUD ===
    async getTasks() {
        if (useLocalStorage) {
            return getLocal('aero_tasks', []);
        }
        const response = await requestJson('/api/tasks');
        return response ?? api.getTasks();
    },

    async createTask(taskTitle) {
        if (useLocalStorage) {
            const tasks = getLocal('aero_tasks', []);
            const newTask = {
                id: Date.now(),
                title: taskTitle,
                completed: false,
                due_date: ""
            };
            tasks.push(newTask);
            setLocal('aero_tasks', tasks);
            return newTask;
        }
        const response = await requestJson('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: taskTitle })
        });
        return response ?? api.createTask(taskTitle);
    },

    async updateTask(taskId, taskData) {
        if (useLocalStorage) {
            const tasks = getLocal('aero_tasks', []);
            const index = tasks.findIndex(t => t.id === Number(taskId));
            if (index !== -1) {
                tasks[index] = { ...tasks[index], ...taskData, id: Number(taskId) };
                setLocal('aero_tasks', tasks);
                return tasks[index];
            }
            throw new Error("Task not found");
        }
        const response = await requestJson(`/api/tasks/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });
        return response ?? api.updateTask(taskId, taskData);
    },

    async deleteTask(taskId) {
        if (useLocalStorage) {
            let tasks = getLocal('aero_tasks', []);
            tasks = tasks.filter(t => t.id !== Number(taskId));
            setLocal('aero_tasks', tasks);
            return { message: 'Task deleted successfully' };
        }
        const response = await requestJson(`/api/tasks/${taskId}`, {
            method: 'DELETE'
        });
        return response ?? api.deleteTask(taskId);
    }
};
