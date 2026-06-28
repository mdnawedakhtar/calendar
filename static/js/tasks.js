/* ==========================================
   AeroCalendar - Tasks Checklist Widget Controller
   ========================================== */

import { api } from './api.js';

const taskListContainer = document.getElementById('task-list-container');
const quickTaskForm = document.getElementById('quick-task-form');
const quickTaskInput = document.getElementById('quick-task-input');
const taskCompletionCount = document.getElementById('task-completion-count');

export async function loadTasks() {
    try {
        const tasks = await api.getTasks();
        renderTasks(tasks);
        updateCompletionHeader(tasks);
        // Dispatch custom event to let other components (like stats.js) know tasks updated
        document.dispatchEvent(new CustomEvent('tasksUpdated', { detail: tasks }));
    } catch (error) {
        console.error("Error loading tasks:", error);
    }
}

function renderTasks(tasks) {
    if (!taskListContainer) return;
    taskListContainer.innerHTML = '';
    
    tasks.forEach(task => {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.dataset.id = task.id;
        
        li.innerHTML = `
            <div class="task-left">
                <div class="task-checkbox"></div>
                <span>${escapeHTML(task.title)}</span>
            </div>
            <button class="btn-task-delete" aria-label="Delete Task">
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
        `;
        
        // Toggle completion on clicking the checkbox or title
        li.querySelector('.task-left').addEventListener('click', async () => {
            const newCompletedState = !task.completed;
            try {
                await api.updateTask(task.id, { completed: newCompletedState });
                await loadTasks(); // Reload checklist
            } catch (err) {
                console.error("Failed to toggle task:", err);
            }
        });
        
        // Delete task click handler
        li.querySelector('.btn-task-delete').addEventListener('click', async (e) => {
            e.stopPropagation(); // Avoid triggering completion toggle
            try {
                await api.deleteTask(task.id);
                await loadTasks(); // Reload checklist
            } catch (err) {
                console.error("Failed to delete task:", err);
            }
        });
        
        taskListContainer.appendChild(li);
    });
}

function updateCompletionHeader(tasks) {
    if (!taskCompletionCount) return;
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    taskCompletionCount.textContent = `${completed}/${total}`;
}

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

export function initTasks() {
    if (quickTaskForm) {
        quickTaskForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = quickTaskInput.value.trim();
            if (!title) return;
            
            try {
                await api.createTask(title);
                quickTaskInput.value = '';
                await loadTasks();
            } catch (err) {
                console.error("Failed to create task:", err);
            }
        });
    }
}
