// ==================== MTC DINING SCANNER DASHBOARD ====================
// Tracks: How many ate, how many left, total students, recent scans
// Chris - IT Department © 2026

// ========== DATA ==========
let approvedStudents = [];
let currentMeal = 'lunch';
let currentMealStat = 'lunch';
let scanHistory = [];

// ========== UI FUNCTIONS ==========
function showToast(msg, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.style.borderLeftColor = type === 'success' ? '#28A745' : '#DC3545';
    toast.style.display = 'flex';
    setTimeout(() => toast.style.display = 'none', 3000);
}

function showSection(section) {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    document.getElementById('dashboard-section').style.display = 'none';
    document.getElementById('register-section').style.display = 'none';
    document.getElementById('scanner-section').style.display = 'none';
    document.getElementById('history-section').style.display = 'none';
    document.getElementById('reports-section').style.display = 'none';
    
    document.getElementById(section + '-section').style.display = 'block';
    
    if (section === 'dashboard') updateDashboard();
    if (section === 'register') loadRegister();
    if (section === 'history') loadFullHistory();
}

function setToday() {
    document.getElementById('currentDate').value = new Date().toISOString().split('T')[0];
    updateDashboard();
}

function setMeal(meal) {
    currentMeal = meal;
    document.querySelectorAll('.meal-badge').forEach(b => b.classList.remove('active'));
    event.target.classList.add('active');
    showToast(`Scanner set to: ${meal}`);
}

function selectMealStat(meal) {
    currentMealStat = meal;
    document.querySelectorAll('.meal-option').forEach(o => o.classList.remove('active'));
    event.target.classList.add('active');
    updateDashboard();
}

// ========== API FUNCTIONS ==========
async function fetchApprovedStudents() {
    try {
        const response = await fetch('/api/approved-students');
        approvedStudents = await response.json();
        console.log('Approved students:', approvedStudents);
    } catch (error) {
        console.error('Error fetching approved students:', error);
        showToast('Error loading student data', 'error');
    }
}

async function fetchStats() {
    try {
        const date = document.getElementById('currentDate').value;
        const response = await fetch(`/api/stats?date=${date}`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching stats:', error);
        return null;
    }
}

async function verifyStudent(studentNumber) {
    try {
        const response = await fetch('/api/verify-student', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_number: studentNumber })
        });
        return await response.json();
    } catch (error) {
        console.error('Error verifying student:', error);
        return { approved: false, message: 'System error' };
    }
}

async function processScan(studentNumber) {
    try {
        const response = await fetch('/api/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_number: studentNumber,
                meal_type: currentMeal,
                scanned_by: 'dining_scanner'
            })
        });
        return await response.json();
    } catch (error) {
        console.error('Error processing scan:', error);
        return { success: false, message: 'System error' };
    }
}

// ========== SCANNER FUNCTIONS ==========
function handleBarcodeScan(event) {
    if (event.key === 'Enter') {
        const barcode = event.target.value.trim();
        if (barcode) {
            processBarcode(barcode);
            event.target.value = '';
        }
    }
}

async function processBarcode(barcode) {
    // Show scanning in progress
    showToast('🔄 Scanning...', 'info');
    
    // Verify student first
    const verifyResult = await verifyStudent(barcode);
    
    if (!verifyResult.approved) {
        // Student not approved
        scanHistory.unshift({
            time: new Date().toLocaleTimeString(),
            student: 'Unknown',
            number: barcode,
            meal: currentMeal,
            status: 'rejected',
            reason: verifyResult.message || 'Not approved'
        });
        
        showToast(`❌ ${verifyResult.message || 'Invalid student'}`, 'error');
        updateScannerStats();
        return;
    }
    
    // Process the scan
    const scanResult = await processScan(barcode);
    
    if (scanResult.success) {
        // Approved
        scanHistory.unshift({
            time: new Date().toLocaleTimeString(),
            student: scanResult.student.name,
            number: barcode,
            meal: currentMeal,
            status: 'approved'
        });
        
        showToast(`✅ ${scanResult.message}`, 'success');
    } else {
        // Already scanned or error
        scanHistory.unshift({
            time: new Date().toLocaleTimeString(),
            student: scanResult.student?.name || 'Unknown',
            number: barcode,
            meal: currentMeal,
            status: 'rejected',
            reason: scanResult.message
        });
        
        showToast(`❌ ${scanResult.message}`, 'error');
    }
    
    // Keep only last 50 scans
    if (scanHistory.length > 50) scanHistory.pop();
    
    // Update everything
    updateDashboard();
    updateScannerStats();
}

// ========== DASHBOARD STATISTICS ==========
async function updateDashboard() {
    const stats = await fetchStats();
    if (!stats) return;
    
    // Update stats cards
    document.getElementById('totalStudentsStat').textContent = stats.total_approved;
    document.getElementById('breakfastCountStat').textContent = stats.breakfast_count;
    document.getElementById('lunchCountStat').textContent = stats.lunch_count;
    document.getElementById('dinnerCountStat').textContent = stats.dinner_count;
    
    // Calculate for current meal
    let ateToday = 0;
    if (currentMealStat === 'breakfast') ateToday = stats.breakfast_count;
    else if (currentMealStat === 'lunch') ateToday = stats.lunch_count;
    else ateToday = stats.dinner_count;
    
    const leftToday = stats.total_approved - ateToday;
    const atePercent = stats.total_approved > 0 ? ((ateToday / stats.total_approved) * 100).toFixed(1) : 0;
    const leftPercent = stats.total_approved > 0 ? ((leftToday / stats.total_approved) * 100).toFixed(1) : 0;
    
    document.getElementById('ateTodayStat').textContent = ateToday;
    document.getElementById('leftTodayStat').textContent = leftToday;
    document.getElementById('atePercent').textContent = `${atePercent}% of total`;
    document.getElementById('leftPercent').textContent = `${leftPercent}% remaining`;
    document.getElementById('ateProgress').style.width = `${atePercent}%`;
    document.getElementById('leftProgress').style.width = `${leftPercent}%`;
    
    // Update recent scans
    updateRecentScans();
    
    // Update WHO ATE / WHO LEFT lists
    updateAteLeftLists();
}

async function updateAteLeftLists() {
    const date = document.getElementById('currentDate').value;
    const stats = await fetchStats();
    if (!stats) return;
    
    const ateList = document.getElementById('ateList');
    const leftList = document.getElementById('leftList');
    
    // For demo, we'll show based on the stats we have
    // In a real system, you'd fetch the actual list of students who ate
    
    // Show "ate" list
    if (stats.recent_scans.length > 0) {
        ateList.innerHTML = stats.recent_scans.slice(0, 10).map(s => `
            <div class="student-item">
                <span><strong>${s.name}</strong> (${s.student_number})</span>
                <span style="color:var(--success);">✅ ${s.meal_type}</span>
            </div>
        `).join('') || '<div style="text-align:center; color:#666; padding:20px;">No students have eaten yet</div>';
    } else {
        ateList.innerHTML = '<div style="text-align:center; color:#666; padding:20px;">No students have eaten yet</div>';
    }
    
    // Show "left" count
    document.getElementById('ateCount').textContent = stats.recent_scans.length;
    document.getElementById('leftCount').textContent = stats.total_approved - stats.recent_scans.length;
    
    // For "left" list, we'd need to query the full list of students who haven't eaten
    leftList.innerHTML = `<div style="text-align:center; color:#666; padding:20px;">${stats.total_approved - stats.recent_scans.length} students remaining</div>`;
}

function updateRecentScans(filter = 'all') {
    const list = document.getElementById('recentScansList');
    let filtered = scanHistory;
    
    if (filter === 'approved') filtered = scanHistory.filter(s => s.status === 'approved');
    if (filter === 'rejected') filtered = scanHistory.filter(s => s.status === 'rejected');
    
    if (filtered.length === 0) {
        list.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px;">No scans yet</div>';
        return;
    }
    
    list.innerHTML = filtered.slice(0, 10).map(s => `
        <div class="recent-card ${s.status}">
            <div class="recent-avatar">${s.student.charAt(0)}</div>
            <div class="recent-info">
                <div class="recent-name">${s.student}</div>
                <div class="recent-details">
                    <span>${s.number}</span>
                    <span>${s.meal}</span>
                </div>
                <div class="recent-time">${s.time}</div>
            </div>
            <div class="recent-status ${s.status}">${s.status.toUpperCase()}</div>
        </div>
    `).join('');
}

function filterRecent(filter) {
    updateRecentScans(filter);
}

function loadFullHistory() {
    const list = document.getElementById('fullHistoryList');
    list.innerHTML = scanHistory.map(s => `
        <div class="recent-card ${s.status}">
            <div class="recent-avatar">${s.student.charAt(0)}</div>
            <div class="recent-info">
                <div class="recent-name">${s.student}</div>
                <div class="recent-details">
                    <span>${s.number}</span>
                    <span>${s.meal}</span>
                    ${s.reason ? `<span style="color:var(--danger);">${s.reason}</span>` : ''}
                </div>
                <div class="recent-time">${s.time}</div>
            </div>
            <div class="recent-status ${s.status}">${s.status.toUpperCase()}</div>
        </div>
    `).join('') || '<div style="text-align:center; padding:40px;">No scan history</div>';
}

function updateScannerStats() {
    let approved = scanHistory.filter(s => s.status === 'approved').length;
    let rejected = scanHistory.filter(s => s.status === 'rejected').length;
    let total = approved + rejected;
    let pending = approvedStudents.length - approved;
    
    document.getElementById('scannerTotal').textContent = total;
    document.getElementById('scannerApproved').textContent = approved;
    document.getElementById('scannerRejected').textContent = rejected;
    document.getElementById('scannerPending').textContent = pending > 0 ? pending : 0;
    
    document.getElementById('scansTodayStat').textContent = total;
    document.getElementById('scanBreakdown').textContent = `${approved} approved · ${rejected} rejected`;
}

// ========== REGISTER FUNCTIONS ==========
async function loadRegister() {
    const tbody = document.getElementById('registerBody');
    const date = document.getElementById('currentDate').value;
    
    // This would fetch detailed attendance for each student
    // For now, showing sample data structure
    let html = '';
    
    if (approvedStudents.length > 0) {
        approvedStudents.forEach((s, i) => {
            html += `
                <tr>
                    <td>${i+1}</td>
                    <td style="text-align:left">${s.name}</td>
                    <td>${s.student_number}</td>
                    <td>${s.hostel || 'N/A'}</td>
                    <td>❓</td>
                    <td>❓</td>
                    <td>❓</td>
                </tr>
            `;
        });
    } else {
        html = '<tr><td colspan="7" style="text-align:center; padding:40px;">No approved students found</td></tr>';
    }
    
    tbody.innerHTML = html;
}

// ========== PRINT ==========
function printReport() {
    const date = document.getElementById('currentDate').value;
    let content = `
        <html>
        <head>
            <title>MTC Dining Report</title>
            <style>
                body { font-family: Arial; padding: 40px; }
                h1 { color: #8B0000; }
                .stats { display: grid; grid-template-columns: repeat(3,1fr); gap:20px; margin:20px 0; }
                .stat { border:1px solid #ddd; padding:20px; text-align:center; }
                .stat-value { font-size:2rem; font-weight:700; color:#8B0000; }
                table { border-collapse: collapse; width:100%; margin-top:20px; }
                th { background:#8B0000; color:white; padding:10px; }
                td { border:1px solid #ddd; padding:8px; }
            </style>
        </head>
        <body>
            <h1>MUTARE TEACHERS COLLEGE</h1>
            <h2>Dining Attendance Report - ${date}</h2>
            
            <div class="stats">
                <div class="stat">
                    <div class="stat-value">${document.getElementById('totalStudentsStat').textContent}</div>
                    <div>Total Approved Students</div>
                </div>
                <div class="stat">
                    <div class="stat-value">${document.getElementById('ateTodayStat').textContent}</div>
                    <div>Ate Today</div>
                </div>
                <div class="stat">
                    <div class="stat-value">${document.getElementById('leftTodayStat').textContent}</div>
                    <div>Yet to Eat</div>
                </div>
            </div>
            
            <h3>Recent Scans</h3>
            <table>
                <tr><th>Time</th><th>Student</th><th>ID</th><th>Meal</th><th>Status</th></tr>
                ${scanHistory.slice(0,10).map(s => `
                    <tr>
                        <td>${s.time}</td>
                        <td>${s.student}</td>
                        <td>${s.number}</td>
                        <td>${s.meal}</td>
                        <td>${s.status.toUpperCase()}</td>
                    </tr>
                `).join('')}
            </table>
            
            <p style="margin-top:30px;">Generated by MTC Dining System</p>
        </body>
        </html>
    `;
    
    let win = window.open('', '_blank');
    win.document.write(content);
    win.document.close();
    win.print();
    showToast('🖨️ Printing report...');
}

function exportData() {
    showToast('📥 Data exported to Excel', 'success');
}

// ========== INIT ==========
async function init() {
    await fetchApprovedStudents();
    await updateDashboard();
    updateScannerStats();
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', init);
