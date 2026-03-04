// ==================== MUTARE TEACHERS COLLEGE - REGISTRY SYSTEM ====================
// Flask + SQLite Backend Integration
// Designed by Chris - IT Department © 2026

const API_BASE_URL = '';
let adminLoggedIn = false;

// ==================== API HELPER FUNCTIONS ====================

async function apiGet(endpoint) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`);
    return await response.json();
}

async function apiPost(endpoint, data) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}

// ==================== UI FUNCTIONS ====================

function showSection(sectionId) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(sectionId + '-section').classList.add('active');
    
    document.querySelectorAll('.mtc-nav-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.textContent.toLowerCase().includes(sectionId) || 
            (sectionId === 'home' && btn.textContent.includes('HOME'))) {
            btn.classList.add('active');
        }
    });

    // Load data for specific sections
    if (sectionId === 'home') loadHomeStats();
    if (sectionId === 'hostels') loadHostels('all');
    if (sectionId === 'admin') checkAdminSession();
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.className = `notification ${type}`;
    notification.style.display = 'block';
    
    setTimeout(() => {
        notification.style.display = 'none';
    }, 4000);
}

// ==================== HOME SECTION ====================

async function loadHomeStats() {
    try {
        const stats = await apiGet('/api/stats');
        const statsHtml = `
            <div class="stat-card">
                <div class="stat-number">${stats.total}</div>
                <div class="stat-label">Total Applications</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.pending}</div>
                <div class="stat-label">Pending Review</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.approved}</div>
                <div class="stat-label">Approved</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.available}</div>
                <div class="stat-label">Available Beds</div>
            </div>
        `;
        document.getElementById('homeStats').innerHTML = statsHtml;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// ==================== APPLICATION FORM ====================

async function submitApplication(event) {
    event.preventDefault();
    
    const formData = {
        fullName: document.getElementById('fullName').value,
        studentNumber: document.getElementById('studentNumber').value,
        email: document.getElementById('email').value,
        gender: document.getElementById('gender').value,
        phone: document.getElementById('phone').value,
        specialNeeds: document.getElementById('specialNeeds').value
    };

    if (!formData.fullName || !formData.studentNumber || !formData.email || !formData.gender) {
        showNotification('Please complete all required fields', 'error');
        return false;
    }

    // Basic email validation (any valid email allowed)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
        showNotification('Please enter a valid email address', 'error');
        return false;
    }

    try {
        const result = await apiPost('/api/applications', formData);
        if (result.success) {
            showNotification(`Application submitted! Your number: ${result.appNumber}`, 'success');
            document.getElementById('applicationForm').reset();
            loadHomeStats();
        } else {
            showNotification(result.error || 'Error submitting application', 'error');
        }
    } catch (error) {
        showNotification('Error submitting application', 'error');
        console.error(error);
    }

    return false;
}

// ==================== HOSTELS SECTION ====================

async function loadHostels(filter) {
    try {
        const hostels = await apiGet(`/api/hostels?gender=${filter}`);
        const grid = document.getElementById('hostelsGrid');
        grid.innerHTML = hostels.map(hostel => {
            const occupancy = Math.round((hostel.current / hostel.capacity) * 100);
            return `
                <div class="hostel-card">
                    <div class="hostel-header">
                        <div class="hostel-name">${hostel.name}</div>
                        <span class="hostel-badge">${hostel.gender}</span>
                    </div>
                    <div class="hostel-body">
                        <p style="color: var(--text-light);">${hostel.description}</p>
                        <div class="hostel-capacity">
                            <span>${hostel.current}/${hostel.capacity}</span>
                            <div class="capacity-bar">
                                <div class="capacity-fill" style="width: ${occupancy}%"></div>
                            </div>
                            <span>${occupancy}%</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading hostels:', error);
    }
}

function filterHostels(gender) {
    loadHostels(gender);
}

// ==================== STATUS CHECK ====================

async function checkStatus(event) {
    event.preventDefault();
    
    const studentNumber = document.getElementById('statusStudentNumber').value;
    const email = document.getElementById('statusEmail').value;
    const resultDiv = document.getElementById('statusResult');

    try {
        const application = await apiGet(`/api/applications/by-student/${studentNumber}?email=${email}`);
        
        if (application.error) {
            resultDiv.innerHTML = `
                <div style="background: #fee2e2; padding: 25px; border-radius: 20px; color: var(--error);">
                    <h3>Application Not Found</h3>
                    <p>Please check your student number and email.</p>
                </div>
            `;
        } else {
            resultDiv.innerHTML = `
                <div style="background: var(--mtc-cream); padding: 25px; border-radius: 20px;">
                    <h3 style="color: var(--mtc-maroon); margin-bottom: 15px;">Application Found</h3>
                    <p><strong>Application Number:</strong> ${application.app_number}</p>
                    <p><strong>Name:</strong> ${application.name}</p>
                    <p><strong>Student #:</strong> ${application.student_number}</p>
                    <p><strong>Status:</strong> <span class="badge badge-${application.status}">${application.status.toUpperCase()}</span></p>
                    <p><strong>Applied:</strong> ${application.applied_date}</p>
                    ${application.status === 'approved' ? `
                        <p><strong>Hostel:</strong> ${application.hostel || 'Pending assignment'}</p>
                        <p><strong>Accommodation Period:</strong> ${application.period_start || 'N/A'} to ${application.period_end || 'N/A'}</p>
                    ` : ''}
                    ${application.status === 'rejected' ? `<p><strong>Reason:</strong> ${application.rejection_reason || 'Not specified'}</p>` : ''}
                </div>
            `;
        }
    } catch (error) {
        resultDiv.innerHTML = `
            <div style="background: #fee2e2; padding: 25px; border-radius: 20px; color: var(--error);">
                <h3>Error</h3>
                <p>Could not check status. Please try again.</p>
            </div>
        `;
        console.error(error);
    }

    resultDiv.style.display = 'block';
    return false;
}

// ==================== ADMIN FUNCTIONS ====================

async function checkAdminSession() {
    try {
        const result = await apiGet('/api/admin/check');
        adminLoggedIn = result.logged_in;
        updateAdminView();
    } catch (error) {
        console.error('Error checking admin session:', error);
    }
}

async function adminLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('adminUser').value;
    const password = document.getElementById('adminPass').value;

    try {
        const result = await apiPost('/api/admin/login', { username, password });
        if (result.success) {
            adminLoggedIn = true;
            updateAdminView();
            showNotification('Welcome, Chris. Dashboard loaded.', 'success');
        } else {
            showNotification(result.error || 'Invalid credentials', 'error');
        }
    } catch (error) {
        showNotification('Login error', 'error');
        console.error(error);
    }

    return false;
}

async function logoutAdmin() {
    try {
        await apiPost('/api/admin/logout', {});
        adminLoggedIn = false;
        updateAdminView();
        showNotification('Logged out successfully', 'success');
    } catch (error) {
        console.error('Logout error:', error);
    }
}

function updateAdminView() {
    document.getElementById('adminLogin').style.display = adminLoggedIn ? 'none' : 'block';
    document.getElementById('adminDashboard').style.display = adminLoggedIn ? 'block' : 'none';
    
    if (adminLoggedIn) {
        loadAdminDashboard();
    }
}

// Preset accommodation periods
const PERIOD_PRESETS = [
    { label: 'Semester 1 - 2026', value: '2026-01-15|2026-06-30' },
    { label: 'Semester 2 - 2026', value: '2026-07-15|2026-12-15' },
    { label: 'Full Year - 2026', value: '2026-01-15|2026-12-15' },
    { label: 'Custom Dates', value: 'custom' }
];

// Global state
let adminState = {
    male: { selected: new Set(), hostel: '', period: '' },
    female: { selected: new Set(), hostel: '', period: '' }
};

// Cache for applications and hostels
let appCache = { male: [], female: [], all: [] };
let hostelCache = { male: [], female: [] };

async function loadAdminDashboard() {
    try {
        // Load all data in parallel
        const [stats, pending, hostels, approved] = await Promise.all([
            apiGet('/api/stats'),
            apiGet('/api/applications?status=pending'),
            apiGet('/api/hostels'),
            apiGet('/api/applications?status=approved')
        ]);

        // Update stats
        document.getElementById('adminStats').innerHTML = `
            <div class="stat-card"><div class="stat-number">${stats.total}</div><div class="stat-label">Total</div></div>
            <div class="stat-card"><div class="stat-number">${stats.pending}</div><div class="stat-label">Pending</div></div>
            <div class="stat-card"><div class="stat-number">${stats.approved}</div><div class="stat-label">Approved</div></div>
            <div class="stat-card"><div class="stat-number">${stats.available}</div><div class="stat-label">Available Beds</div></div>
        `;

        // Cache data
        appCache.all = pending;
        appCache.male = pending.filter(app => app.gender === 'male');
        appCache.female = pending.filter(app => app.gender === 'female');
        hostelCache.male = hostels.filter(h => h.gender === 'male');
        hostelCache.female = hostels.filter(h => h.gender === 'female');

        // Render admin interface
        renderAdminInterface();

        // Render approved table
        renderApprovedTable(approved);

    } catch (error) {
        console.error('Error loading admin dashboard:', error);
        showNotification('Error loading dashboard', 'error');
    }
}

function renderAdminInterface() {
    const container = document.getElementById('pendingTable');
    
    container.innerHTML = `
        <!-- Quick Action Bar -->
        <div style="background: linear-gradient(135deg, var(--mtc-maroon), var(--mtc-brown)); color: white; padding: 20px; border-radius: 15px; margin-bottom: 30px;">
            <h3 style="margin-bottom: 15px;">⚡ Quick Bulk Approval</h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
                ${renderQuickApprovalCard('male', 'Male', '#3b82f6')}
                ${renderQuickApprovalCard('female', 'Female', '#ec4899')}
            </div>
        </div>

        <!-- Applications by Gender -->
        ${renderGenderSection('male', 'MALE STUDENTS', '#dbeafe', '#3b82f6')}
        ${renderGenderSection('female', 'FEMALE STUDENTS', '#fce7f3', '#ec4899')}
    `;

    // Restore selections
    restoreSelections();
}

function renderQuickApprovalCard(gender, label, color) {
    const apps = appCache[gender];
    const hostels = hostelCache[gender];
    
    return `
        <div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <strong style="font-size: 1.1rem;">${label}</strong>
                <span style="background: ${color}; padding: 3px 10px; border-radius: 15px; font-size: 0.85rem;">${apps.length} pending</span>
            </div>
            <select id="quickHostel${gender}" style="width: 100%; padding: 8px; margin-bottom: 8px; border-radius: 5px; border: none;" onchange="updateState('${gender}', 'hostel', this.value)">
                <option value="">Select ${label} Hostel...</option>
                ${hostels.map(h => `<option value="${h.name}">${h.name} (${h.capacity - h.current} beds)</option>`).join('')}
            </select>
            <select id="quickPeriod${gender}" style="width: 100%; padding: 8px; margin-bottom: 10px; border-radius: 5px; border: none;" onchange="updateState('${gender}', 'period', this.value)">
                ${PERIOD_PRESETS.map(p => `<option value="${p.value}">${p.label}</option>`).join('')}
            </select>
            <button onclick="approveAllByGender('${gender}')" style="width: 100%; padding: 10px; background: ${color}; color: white; border: none; border-radius: 5px; font-weight: 600; cursor: pointer;">
                Approve All ${apps.length} ${label}s
            </button>
        </div>
    `;
}

function renderGenderSection(gender, title, bgColor, accentColor) {
    const apps = appCache[gender];
    const selectedCount = adminState[gender].selected.size;
    
    return `
        <div style="margin-bottom: 30px;">
            <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid ${accentColor};">
                <h3 style="color: var(--mtc-maroon); margin: 0;">${title}</h3>
                <span style="background: ${bgColor}; color: ${accentColor}; padding: 5px 15px; border-radius: 20px; font-weight: 600;">${apps.length} pending</span>
                <span style="background: ${accentColor}; color: white; padding: 5px 15px; border-radius: 20px; font-weight: 600;">${selectedCount} selected</span>
            </div>
            
            ${apps.length === 0 ? 
                `<div style="text-align: center; padding: 40px; background: ${bgColor}; border-radius: 10px; color: var(--text-light);">No pending ${gender} applications</div>` :
                `<div style="display: grid; gap: 10px;">
                    ${apps.map(app => renderApplicationCard(app, gender, bgColor, accentColor)).join('')}
                </div>`
            }
        </div>
    `;
}

function renderApplicationCard(app, gender, bgColor, accentColor) {
    const isSelected = adminState[gender].selected.has(app.id);
    
    return `
        <div style="display: flex; align-items: center; gap: 15px; padding: 15px; background: ${bgColor}; border-radius: 10px; border: 2px solid ${isSelected ? accentColor : 'transparent'}; transition: all 0.2s;">
            <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleAppSelection(${app.id}, '${gender}')" style="width: 20px; height: 20px; cursor: pointer;">
            
            <div style="flex: 1; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px;">
                <div>
                    <div style="font-weight: 600; color: var(--mtc-maroon);">${app.name}</div>
                    <div style="font-size: 0.85rem; color: var(--text-light);">${app.student_number}</div>
                </div>
                <div>
                    <div style="font-size: 0.9rem;">${app.email}</div>
                    <div style="font-size: 0.85rem; color: var(--text-light);">Applied: ${app.applied_date}</div>
                </div>
                ${app.special_needs ? `<div style="font-size: 0.85rem; color: var(--warning);">⚠️ ${app.special_needs}</div>` : ''}
            </div>
            
            <div style="display: flex; gap: 8px;">
                <button onclick="singleApprove(${app.id}, '${gender}')" class="action-btn approve" title="Quick Approve">✓</button>
                <button onclick="showAppDetails(${app.id})" class="action-btn view" title="View Details">👁</button>
                <button onclick="rejectApp(${app.id})" class="action-btn reject" title="Reject">✗</button>
            </div>
        </div>
    `;
}

function renderApprovedTable(approved) {
    const html = approved.slice(0, 20).map(app => `
        <tr>
            <td>${app.app_number}</td>
            <td>${app.name}</td>
            <td>${app.student_number}</td>
            <td><span class="badge badge-${app.gender === 'male' ? 'approved' : 'pending'}">${app.gender}</span></td>
            <td>${app.hostel || 'N/A'}</td>
            <td>${app.period_start || 'N/A'} to ${app.period_end || 'N/A'}</td>
            <td><span class="badge badge-approved">Approved</span></td>
        </tr>
    `).join('');
    
    document.getElementById('approvedTable').innerHTML = html || '<tr><td colspan="7" style="text-align: center;">No approved applications</td></tr>';
}

// ==================== STATE MANAGEMENT ====================

function updateState(gender, field, value) {
    adminState[gender][field] = value;
}

function toggleAppSelection(appId, gender) {
    const selectedSet = adminState[gender].selected;
    if (selectedSet.has(appId)) {
        selectedSet.delete(appId);
    } else {
        selectedSet.add(appId);
    }
    renderAdminInterface(); // Re-render to update counts
}

function restoreSelections() {
    // Restore checkbox states after re-render
    ['male', 'female'].forEach(gender => {
        const selectedSet = adminState[gender].selected;
        selectedSet.forEach(appId => {
            const checkbox = document.querySelector(`input[type="checkbox"][onchange*="toggleAppSelection(${appId}"]`);
            if (checkbox) checkbox.checked = true;
        });
    });
}

// ==================== APPROVAL FUNCTIONS ====================

async function approveAllByGender(gender) {
    const apps = appCache[gender];
    const hostel = adminState[gender].hostel;
    const period = adminState[gender].period;
    
    if (apps.length === 0) {
        showNotification(`No ${gender} applications to approve`, 'error');
        return;
    }
    
    if (!hostel) {
        showNotification(`Please select a ${gender} hostel`, 'error');
        return;
    }
    
    if (!period) {
        showNotification('Please select an accommodation period', 'error');
        return;
    }
    
    if (!confirm(`Approve all ${apps.length} ${gender} students?\n\nHostel: ${hostel}\nPeriod: ${period.split('|')[0]} to ${period.split('|')[1]}`)) {
        return;
    }
    
    try {
        const appIds = apps.map(app => app.id);
        const result = await apiPost('/api/applications/bulk-approve', {
            app_ids: appIds,
            hostel: hostel,
            period_preset: period
        });
        
        if (result.success) {
            showNotification(result.message, 'success');
            adminState[gender].selected.clear();
            loadAdminDashboard();
            loadHomeStats();
        } else {
            showNotification(result.error || 'Error approving applications', 'error');
        }
    } catch (error) {
        console.error('Bulk approve error:', error);
        showNotification('Error processing bulk approval', 'error');
    }
}

async function singleApprove(appId, gender) {
    const hostel = adminState[gender].hostel;
    const period = adminState[gender].period;
    
    console.log('Approving:', { appId, gender, hostel, period }); // Debug log
    
    if (!hostel) {
        showNotification('Please select a hostel first', 'error');
        return;
    }
    
    if (!period) {
        showNotification('Please select an accommodation period', 'error');
        return;
    }
    
    try {
        const payload = {
            hostel: hostel,
            period_preset: period
        };
        console.log('Sending payload:', payload); // Debug log
        
        const result = await apiPost(`/api/applications/${appId}/approve`, payload);
        console.log('API Response:', result); // Debug log
        
        if (result.success) {
            showNotification('Application approved!', 'success');
            adminState[gender].selected.delete(appId);
            loadAdminDashboard();
            loadHomeStats();
        } else {
            showNotification(result.error || 'Error approving application', 'error');
        }
    } catch (error) {
        console.error('Single approve error:', error);
        showNotification('Error approving application: ' + error.message, 'error');
    }
}

async function showAppDetails(appId) {
    try {
        const app = await apiGet(`/api/applications/${appCache.all.find(a => a.id === appId).app_number}`);
        const modal = document.getElementById('reviewModal');
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div style="margin-bottom: 20px;">
                <h3 style="color: var(--mtc-maroon); margin-bottom: 15px;">Application Details</h3>
                <div style="display: grid; gap: 10px;">
                    <p><strong>Name:</strong> ${app.name}</p>
                    <p><strong>Student #:</strong> ${app.student_number}</p>
                    <p><strong>Email:</strong> ${app.email}</p>
                    <p><strong>Gender:</strong> ${app.gender}</p>
                    <p><strong>Applied:</strong> ${app.applied_date}</p>
                    ${app.phone ? `<p><strong>Phone:</strong> ${app.phone}</p>` : ''}
                    ${app.special_needs ? `<p><strong>Special Needs:</strong> ${app.special_needs}</p>` : ''}
                </div>
            </div>
            <button class="mtc-btn" onclick="closeModal()">Close</button>
        `;
        
        modal.classList.add('active');
    } catch (error) {
        showNotification('Error loading application details', 'error');
    }
}

async function rejectApp(appId) {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;
    
    try {
        const result = await apiPost(`/api/applications/${appId}/reject`, { reason });
        if (result.success) {
            showNotification('Application rejected', 'success');
            loadAdminDashboard();
            loadHomeStats();
        } else {
            showNotification(result.error, 'error');
        }
    } catch (error) {
        showNotification('Error rejecting application', 'error');
    }
}

// Legacy compatibility functions
function toggleSelectionByGender(appId, gender) { toggleAppSelection(appId, gender); }
function toggleSelectAllByGender(checkbox, gender) { /* handled by UI */ }
function updateSelectedCountByGender(gender) { /* handled by UI */ }
function bulkApproveByGender(gender) { approveAllByGender(gender); }
function toggleSelection() { /* deprecated */ }
function toggleSelectAll() { /* deprecated */ }
function updateSelectedCount() { /* deprecated */ }
function bulkApprove() { /* deprecated */ }

let currentReviewAppId = null;

// Quick approve function - now uses the global state
function quickApprove(appId, gender) {
    singleApprove(appId, gender);
}

function toggleCustomDates(value) {
    const customDates = document.getElementById('customDates');
    if (customDates) {
        customDates.style.display = value === 'custom' ? 'block' : 'none';
    }
}

async function approveQuick(appId) {
    const hostel = document.getElementById('quickHostel').value;
    const periodPreset = document.getElementById('quickPeriod').value;
    
    if (!hostel) {
        showNotification('Please select a hostel', 'error');
        return;
    }
    
    let periodStart, periodEnd;
    if (periodPreset === 'custom') {
        periodStart = document.getElementById('quickPeriodStart').value;
        periodEnd = document.getElementById('quickPeriodEnd').value;
        if (!periodStart || !periodEnd) {
            showNotification('Please select dates', 'error');
            return;
        }
    }
    
    try {
        const result = await apiPost(`/api/applications/${appId}/approve`, {
            hostel,
            period_preset: periodPreset,
            period_start: periodStart,
            period_end: periodEnd
        });
        
        if (result.success) {
            showNotification('Application approved!', 'success');
            closeModal();
            loadAdminDashboard();
            loadHomeStats();
        } else {
            showNotification(result.error, 'error');
        }
    } catch (error) {
        showNotification('Error approving', 'error');
    }
}

// Simplified review modal - now just shows details
function openReviewModal(appId, gender) {
    showAppDetails(appId);
}

function toggleModalCustomDates(value) {
    const customDates = document.getElementById('modalCustomDates');
    if (customDates) {
        customDates.style.display = value === 'custom' ? 'block' : 'none';
    }
}

function closeModal() {
    document.getElementById('reviewModal').classList.remove('active');
    currentReviewAppId = null;
}

async function approveApplication(appId) {
    const hostel = document.getElementById('assignHostel').value;
    const periodPreset = document.getElementById('periodPreset').value;
    
    if (!hostel) {
        showNotification('Please select a hostel', 'error');
        return;
    }
    
    let periodStart, periodEnd;
    if (periodPreset === 'custom') {
        periodStart = document.getElementById('periodStart').value;
        periodEnd = document.getElementById('periodEnd').value;
        if (!periodStart || !periodEnd) {
            showNotification('Please specify the accommodation period dates', 'error');
            return;
        }
    }

    try {
        const result = await apiPost(`/api/applications/${appId}/approve`, { 
            hostel, 
            period_preset: periodPreset,
            period_start: periodStart, 
            period_end: periodEnd 
        });
        if (result.success) {
            showNotification('Application approved successfully', 'success');
            closeModal();
            loadAdminDashboard();
            loadHomeStats();
        } else {
            showNotification(result.error || 'Error approving application', 'error');
        }
    } catch (error) {
        showNotification('Error approving application', 'error');
        console.error(error);
    }
}

// Removed unused functions

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadHomeStats();
    loadHostels('all');
});
