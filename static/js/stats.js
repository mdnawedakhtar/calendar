/* ==========================================
   AeroCalendar - Statistics & Dynamic SVG Insights
   ========================================== */

const CATEGORY_COLORS = {
    'Work': '#6366f1',
    'Personal': '#f97316',
    'Health': '#10b981',
    'Education': '#8b5cf6',
    'Other': '#64748b'
};

export function updateStatistics(events, tasks) {
    // 1. Total events
    const totalEvents = events.length;
    document.getElementById('stat-total-events').textContent = totalEvents;
    document.getElementById('chart-total-count').textContent = totalEvents;

    // 2. Task Completion Rate
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.completed).length;
    const taskPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    document.getElementById('stat-task-completion').textContent = `${taskPercent}%`;
    const completionBar = document.getElementById('stat-task-completion-bar');
    if (completionBar) {
        completionBar.style.width = `${taskPercent}%`;
    }

    // 3. Most Busy Day
    updateBusyDay(events);

    // 4. Render Charts
    renderDonutChart(events);
    renderBarChart(events);
}

function updateBusyDay(events) {
    const busyDayVal = document.getElementById('stat-busy-day');
    const busyDayMeta = document.getElementById('stat-busy-day-meta');
    
    if (events.length === 0) {
        busyDayVal.textContent = 'N/A';
        busyDayMeta.textContent = 'No events scheduled';
        return;
    }

    const dateCounts = {};
    events.forEach(evt => {
        // Extract YYYY-MM-DD
        const dateStr = evt.start_date.split('T')[0];
        dateCounts[dateStr] = (dateCounts[dateStr] || 0) + 1;
    });

    let maxDate = '';
    let maxCount = 0;
    for (const [date, count] of Object.entries(dateCounts)) {
        if (count > maxCount) {
            maxCount = count;
            maxDate = date;
        }
    }

    if (maxCount > 0) {
        const parsedDate = new Date(maxDate + 'T00:00:00');
        const formatted = parsedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        busyDayVal.textContent = formatted;
        busyDayMeta.textContent = `${maxCount} event${maxCount > 1 ? 's' : ''} scheduled`;
    } else {
        busyDayVal.textContent = 'N/A';
        busyDayMeta.textContent = 'No events scheduled';
    }
}

function renderDonutChart(events) {
    const donutSvg = document.getElementById('category-donut-chart');
    const legendContainer = document.getElementById('category-chart-legend');
    if (!donutSvg || !legendContainer) return;

    donutSvg.innerHTML = '';
    legendContainer.innerHTML = '';

    const categoryCounts = { Work: 0, Personal: 0, Health: 0, Education: 0, Other: 0 };
    events.forEach(evt => {
        const cat = evt.category in categoryCounts ? evt.category : 'Other';
        categoryCounts[cat]++;
    });

    const total = events.length;
    if (total === 0) {
        // Empty state circle
        donutSvg.innerHTML = `
            <circle cx="100" cy="100" r="50" class="donut-sector" stroke="#334155" stroke-dasharray="314.159" stroke-dashoffset="0" />
        `;
        legendContainer.innerHTML = '<span class="text-muted">No data to display</span>';
        return;
    }

    const radius = 50;
    const circumference = 2 * Math.PI * radius; // ~314.159
    let accumulatedPercent = 0;

    Object.entries(categoryCounts).forEach(([category, count]) => {
        if (count === 0) return;

        const percent = count / total;
        const strokeLength = percent * circumference;
        const strokeOffset = circumference - strokeLength + (accumulatedPercent * circumference);
        const color = CATEGORY_COLORS[category];

        // Create circle segment
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', '100');
        circle.setAttribute('cy', '100');
        circle.setAttribute('r', radius.toString());
        circle.setAttribute('class', 'donut-sector');
        circle.setAttribute('stroke', color);
        circle.setAttribute('stroke-dasharray', circumference.toString());
        circle.setAttribute('stroke-dashoffset', strokeOffset.toString());
        
        // Add tooltip / title
        const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        title.textContent = `${category}: ${count} (${Math.round(percent * 100)}%)`;
        circle.appendChild(title);

        donutSvg.appendChild(circle);

        // Add Legend Item
        const legendItem = document.createElement('div');
        legendItem.className = 'legend-item';
        legendItem.innerHTML = `
            <span class="legend-color" style="background-color: ${color}"></span>
            <span>${category} (${count})</span>
        `;
        legendContainer.appendChild(legendItem);

        accumulatedPercent -= percent; // Subtract to move clockwise
    });
}

function renderBarChart(events) {
    const barChartContainer = document.getElementById('category-bar-chart');
    if (!barChartContainer) return;

    barChartContainer.innerHTML = '';

    const categoryCounts = { Work: 0, Personal: 0, Health: 0, Education: 0, Other: 0 };
    events.forEach(evt => {
        const cat = evt.category in categoryCounts ? evt.category : 'Other';
        categoryCounts[cat]++;
    });

    const maxCount = Math.max(...Object.values(categoryCounts), 1);

    Object.entries(categoryCounts).forEach(([category, count]) => {
        const percent = (count / maxCount) * 100;
        const color = CATEGORY_COLORS[category];

        const row = document.createElement('div');
        row.className = 'bar-chart-row';
        row.innerHTML = `
            <span class="bar-label">${category}</span>
            <div class="bar-wrapper">
                <div class="bar-fill" style="width: ${percent}%; background-color: ${color}"></div>
                <span class="bar-value">${count}</span>
            </div>
        `;
        barChartContainer.appendChild(row);
    });
}
