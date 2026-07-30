import { onAuthChange, signOutUser, getCurrentUser, requireAuth } from './auth.js';
import { loadTasks, saveTasks, deleteAllTasks, setupRealtimeSync, debouncedSave } from './database.js';

// Check auth state - redirect to login if not authenticated
requireAuth();

const SUBJECTS = [
    { name: 'Accounts', total: 13, chapters: [1, 2, 3, '4A', '4B', '4C', '4D', 5, 6, 7, 8, 9, 10], type: 'Practical' },
    { name: 'FM', total: 15, chapters: null, type: 'Practical' },
    { name: 'DT', total: 16, chapters: null, type: 'Practical' },
    { name: 'IDT', total: 30, chapters: null, type: 'Practical' },
    { name: 'SBILL', total: 20, chapters: null, type: 'Theory' },
    { name: 'CoLaw', total: 17, chapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18, 19], type: 'Theory' },
    { name: 'JIGL', total: 15, chapters: [1, 2, 3, 4, 5, 6, '7A', '7B', 8, 10, 11, 14, 15, 16, 18], type: 'Theory' },
    { name: 'ECIPL', total: 23, chapters: ['1A', '1B', '2-P1', '2-P2', '2-P4A', '2-P4B', 3, 4, 5, 6, '7A', '7B', '7C', 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], type: 'Theory' },
    { name: 'CMSL', total: 18, chapters: null, type: 'Theory' }
];

const PHASES = ['R1 - Mastery', 'R2 - Revision'];

function generateDefaultData() {
    const practicalQueue = [];
    const theoryQueue = [];

    PHASES.forEach(phase => {
        SUBJECTS.filter(s => s.type === 'Practical').forEach(sub => {
            const list = sub.chapters || Array.from({length: sub.total}, (_, i) => i + 1);
            list.forEach(ch => practicalQueue.push({ subject: sub.name, chapter: `Ch. ${ch}`, type: 'Practical', phase: phase }));
        });

        SUBJECTS.filter(s => s.type === 'Theory').forEach(sub => {
            const list = sub.chapters || Array.from({length: sub.total}, (_, i) => i + 1);
            list.forEach(ch => theoryQueue.push({ subject: sub.name, chapter: `Ch. ${ch}`, type: 'Theory', phase: phase }));
        });
    });

    const rows = [];
    const startDate = new Date(2026, 7, 1);
    const endDate = new Date(2026, 10, 30);
    const totalDays = 122;

    const pRate = practicalQueue.length / totalDays;
    const tRate = theoryQueue.length / totalDays;

    let pRem = 0;
    let tRem = 0;
    let currentDate = new Date(startDate);
    let dayIdx = 1;
    let rowIndex = 1;

    while (currentDate <= endDate) {
        const dateStr = currentDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const dayLabel = `Day ${dayIdx}`;

        pRem += pRate;
        const pTake = Math.floor(pRem);
        pRem -= pTake;
        for (let i = 0; i < (pTake || (practicalQueue.length > 0 && dayIdx === totalDays ? practicalQueue.length : 0)); i++) {
            const item = practicalQueue.shift();
            if (item) {
                rows.push({ id: rowIndex++, date: dateStr, day: dayLabel, type: item.type, subject: item.subject, chapter: item.chapter, phase: item.phase, status: 'Pending' });
            }
        }

        tRem += tRate;
        const tTake = Math.floor(tRem);
        tRem -= tTake;
        for (let i = 0; i < (tTake || (theoryQueue.length > 0 && dayIdx === totalDays ? theoryQueue.length : 0)); i++) {
            const item = theoryQueue.shift();
            if (item) {
                rows.push({ id: rowIndex++, date: dateStr, day: dayLabel, type: item.type, subject: item.subject, chapter: item.chapter, phase: item.phase, status: 'Pending' });
            }
        }

        currentDate.setDate(currentDate.getDate() + 1);
        dayIdx++;
    }

    return rows;
}

let ALL_DATA = [];

async function loadData() {
    const user = getCurrentUser();
    if (!user) return;
    
    showLoadingOverlay(true);
    const tasks = await loadTasks(user.uid);
    if (tasks && tasks.length > 0) {
        ALL_DATA = tasks;
    } else {
        // First time user - generate default schedule and save to Firebase
        ALL_DATA = generateDefaultData();
        await saveTasks(user.uid, ALL_DATA);
    }
    showLoadingOverlay(false);
}

function saveData() {
    const user = getCurrentUser();
    if (!user) return;
    updateStats();
    debouncedSave(user.uid, ALL_DATA);
    showToast("Changes saved automatically");
}

function updateStats() {
    const total = ALL_DATA.length;
    const completed = ALL_DATA.filter(r => r.status === 'Completed').length;
    const inProgress = ALL_DATA.filter(r => r.status === 'In Progress').length;
    const pending = ALL_DATA.filter(r => r.status === 'Pending').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    document.getElementById('stat-total-tasks').textContent = total;
    document.getElementById('stat-completed-tasks').textContent = completed;
    document.getElementById('stat-inprogress-tasks').textContent = inProgress;
    document.getElementById('stat-pending-tasks').textContent = pending;
    document.getElementById('stat-completion-pct').textContent = `${pct}%`;
    document.getElementById('stat-progress-bar').style.width = `${pct}%`;
}

function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2000);
}

function renderTable(data) {
    const tbody = document.getElementById('excel-table-body');
    tbody.innerHTML = '';

    data.forEach((row) => {
        const tr = document.createElement('tr');
        
        let statusBgClass = 'bg-slate-100 text-slate-700';
        if (row.status === 'Completed') statusBgClass = 'bg-emerald-100 text-emerald-800 font-bold';
        else if (row.status === 'In Progress') statusBgClass = 'bg-amber-100 text-amber-800 font-bold';

        tr.innerHTML = `
            <td class="p-2 text-center text-xs font-mono text-slate-400 bg-slate-50">${row.id}</td>
            <td class="p-1">
                <input type="text" class="cell-input font-medium text-slate-800" value="${escapeHtml(row.date)}" data-id="${row.id}" data-field="date">
            </td>
            <td class="p-1">
                <input type="text" class="cell-input text-slate-500 font-semibold text-xs" value="${escapeHtml(row.day)}" data-id="${row.id}" data-field="day">
            </td>
            <td class="p-1">
                <select class="cell-select text-xs font-bold rounded ${row.type === 'Practical' ? 'text-emerald-800' : 'text-blue-800'}" data-id="${row.id}" data-field="type">
                    <option value="Practical" ${row.type === 'Practical' ? 'selected' : ''}>Practical</option>
                    <option value="Theory" ${row.type === 'Theory' ? 'selected' : ''}>Theory</option>
                </select>
            </td>
            <td class="p-1">
                <input type="text" class="cell-input font-bold text-slate-800" value="${escapeHtml(row.subject)}" data-id="${row.id}" data-field="subject">
            </td>
            <td class="p-1">
                <input type="text" class="cell-input font-semibold text-slate-700" value="${escapeHtml(row.chapter)}" data-id="${row.id}" data-field="chapter">
            </td>
            <td class="p-1">
                <select class="cell-select text-xs font-bold ${row.phase.includes('R1') ? 'text-indigo-700' : 'text-purple-700'}" data-id="${row.id}" data-field="phase">
                    <option value="R1 - Mastery" ${row.phase.includes('R1') ? 'selected' : ''}>R1 - Mastery</option>
                    <option value="R2 - Revision" ${row.phase.includes('R2') ? 'selected' : ''}>R2 - Revision</option>
                </select>
            </td>
            <td class="p-1">
                <select class="cell-select text-xs rounded ${statusBgClass}" data-id="${row.id}" data-field="status">
                    <option value="Pending" ${row.status === 'Pending' ? 'selected' : ''}>Pending</option>
                    <option value="In Progress" ${row.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Completed" ${row.status === 'Completed' ? 'selected' : ''}>Completed</option>
                </select>
            </td>
            <td class="p-1 text-center">
                <button class="delete-btn text-slate-300 hover:text-red-600 transition p-1" data-id="${row.id}" title="Delete Row">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('row-count-display').textContent = `Showing ${data.length} of ${ALL_DATA.length} tasks`;
    attachCellListeners();
}

function escapeHtml(str) {
    return (str || '').replace(/"/g, '&quot;');
}

function attachCellListeners() {
    document.querySelectorAll('.cell-input, .cell-select').forEach(element => {
        element.addEventListener('change', (e) => {
            const id = parseInt(e.target.dataset.id, 10);
            const field = e.target.dataset.field;
            const value = e.target.value;

            const row = ALL_DATA.find(r => r.id === id);
            if (row) {
                row[field] = value;
                saveData();
                filterData(); // Refresh UI to maintain formatting
            }
        });
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(e.currentTarget.dataset.id, 10);
            ALL_DATA = ALL_DATA.filter(r => r.id !== id);
            saveData();
            filterData();
        });
    });
}

function filterData() {
    const sub = document.getElementById('subject-filter').value;
    const phase = document.getElementById('phase-filter').value;
    const status = document.getElementById('status-filter').value;
    const query = document.getElementById('search-input').value.toLowerCase();

    const filtered = ALL_DATA.filter(row => {
        const matchesSub = sub === 'ALL' || row.subject === sub;
        const matchesPhase = phase === 'ALL' || row.phase.startsWith(phase);
        const matchesStatus = status === 'ALL' || row.status === status;
        const matchesQuery = (row.subject || '').toLowerCase().includes(query) ||
                             (row.chapter || '').toLowerCase().includes(query) ||
                             (row.date || '').toLowerCase().includes(query) ||
                             (row.day || '').toLowerCase().includes(query);
        return matchesSub && matchesPhase && matchesStatus && matchesQuery;
    });

    renderTable(filtered);
}

function addNewTask() {
    const newId = ALL_DATA.length > 0 ? Math.max(...ALL_DATA.map(r => r.id)) + 1 : 1;
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    
    ALL_DATA.unshift({
        id: newId,
        date: todayStr,
        day: `Custom`,
        type: 'Practical',
        subject: 'Accounts',
        chapter: 'Ch. New',
        phase: 'R1 - Mastery',
        status: 'Pending'
    });

    saveData();
    filterData();
    showToast("New task added at top");
}

function exportToExcel() {
    const wb = XLSX.utils.book_new();

    const scheduleSheetData = ALL_DATA.map(r => ({
        "Task ID": r.id,
        "Date": r.date,
        "Day": r.day,
        "Subject Type": r.type,
        "Subject": r.subject,
        "Chapter": r.chapter,
        "Phase": r.phase,
        "Status": r.status
    }));
    const ws1 = XLSX.utils.json_to_sheet(scheduleSheetData);
    
    ws1['!cols'] = [
        { wch: 10 }, { wch: 15 }, { wch: 10 }, { wch: 15 }, 
        { wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 15 }
    ];

    XLSX.utils.book_append_sheet(wb, ws1, "Daily_Schedule");

    XLSX.writeFile(wb, "Study_Sprint_Schedule_Edited.xlsx");
}

function exportToCSV() {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Task ID,Date,Day,Subject Type,Subject,Chapter,Phase,Status\n";
    ALL_DATA.forEach(r => {
        csvContent += `${r.id},"${r.date}","${r.day}","${r.type}","${r.subject}","${r.chapter}","${r.phase}","${r.status}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Study_Sprint_Schedule_Edited.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Setup real-time sync after initial load
let unsubscribeSync = null;
function startRealtimeSync(userId) {
    unsubscribeSync = setupRealtimeSync(userId, (tasks) => {
        if (tasks && tasks.length > 0) {
            ALL_DATA = tasks;
            filterData();
            updateStats();
        }
    });
}

function showLoadingOverlay(show) {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.classList.toggle('hidden', !show);
    }
}

window.addEventListener('DOMContentLoaded', async () => {
    // Wait for auth state
    onAuthChange(async (user) => {
        if (!user) {
            window.location.href = 'index.html';
            return;
        }
        
        document.getElementById('user-email').textContent = user.email;
        await loadData();
        updateStats();
        filterData();
        startRealtimeSync(user.uid);
    });
    
    // Attach filter listeners
    document.getElementById('subject-filter').addEventListener('change', filterData);
    document.getElementById('phase-filter').addEventListener('change', filterData);
    document.getElementById('status-filter').addEventListener('change', filterData);
    document.getElementById('search-input').addEventListener('input', filterData);
    
    document.getElementById('add-task-btn').addEventListener('click', addNewTask);
    document.getElementById('download-excel-btn').addEventListener('click', exportToExcel);
    document.getElementById('download-csv-btn').addEventListener('click', exportToCSV);
    
    document.getElementById('logout-btn').addEventListener('click', async () => {
        if (unsubscribeSync) unsubscribeSync();
        await signOutUser();
        window.location.href = 'index.html';
    });
    
    document.getElementById('reset-data-btn').addEventListener('click', async () => {
        const user = getCurrentUser();
        if (!user) return;
        ALL_DATA = generateDefaultData();
        await saveTasks(user.uid, ALL_DATA);
        filterData();
        showToast("Schedule reset to default template");
    });
});
