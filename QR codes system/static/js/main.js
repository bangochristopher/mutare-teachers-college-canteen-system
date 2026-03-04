// QR Code Student Management System - Client Side

// Global variables
let currentQR = null;
let currentStudent = null;
let allStudents = [];

// DOM Elements
const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.section');
const studentForm = document.getElementById('studentForm');
const qrcodeContainer = document.getElementById('qrcode');
const downloadQRBtn = document.getElementById('downloadQRBtn');
const extractQRBtn = document.getElementById('extractQRBtn');
const searchInput = document.getElementById('searchInput');
const filterYear = document.getElementById('filterYear');
const searchBtn = document.getElementById('searchBtn');
const studentsTableBody = document.getElementById('studentsTableBody');
const studentModal = document.getElementById('studentModal');
const closeModal = document.getElementById('closeModal');
const modalContent = document.getElementById('modalContent');
const toast = document.getElementById('toast');

// Event Listeners
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

// Initialize the application
async function initializeApp() {
    setupEventListeners();
    await loadDashboard();
    loadStudentsTable();
}

// Set up event listeners
function setupEventListeners() {
    // Navigation buttons
    navButtons.forEach(button => {
        button.addEventListener('click', () => {
            const section = button.getAttribute('data-section');
            showSection(section);
            button.classList.add('active');
            navButtons.forEach(btn => {
                if (btn !== button) btn.classList.remove('active');
            });
        });
    });

    // Form submission
    studentForm.addEventListener('submit', handleStudentSubmit);

    // Search functionality
    searchBtn.addEventListener('click', searchStudents);
    searchInput.addEventListener('keyup', function(e) {
        if (e.key === 'Enter') {
            searchStudents();
        }
    });

    // Modal close button
    closeModal.addEventListener('click', () => {
        studentModal.classList.remove('active');
    });

    // Close modal when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target === studentModal) {
            studentModal.classList.remove('active');
        }
    });

    // Export buttons
    document.getElementById('exportAllQR').addEventListener('click', exportAllQR);
    document.getElementById('exportSelectedQR').addEventListener('click', exportSelectedQR);
    document.getElementById('exportCSV').addEventListener('click', exportCSV);
}

// Show specific section
function showSection(sectionName) {
    sections.forEach(section => {
        section.classList.remove('active');
        if (section.id === `${sectionName}-section`) {
            section.classList.add('active');
        }
    });

    // Load specific data based on section
    switch(sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'students':
            loadStudentsTable();
            break;
        case 'export':
            updateExportStats();
            break;
    }
}

// Handle student form submission
async function handleStudentSubmit(e) {
    e.preventDefault();

    const formData = {
        student_number: document.getElementById('studentNumber').value.trim(),
        name: document.getElementById('studentName').value.trim(),
        id_number: document.getElementById('idNumber').value.trim(),
        department: document.getElementById('department').value.trim(),
        year_of_study: parseInt(document.getElementById('yearOfStudy').value)
    };

    // Validation
    if (!validateStudentData(formData)) {
        return;
    }

    try {
        const response = await fetch('/api/students', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });

        const result = await response.json();

        if (result.success) {
            showToast('Student registered successfully!', 'success');
            
            // Update UI
            document.getElementById('studentForm').reset();
            currentStudent = result.student;
            
            // Generate QR code
            generateQRCode(result.student.qr_data);
            
            // Refresh tables
            loadStudentsTable();
            loadDashboard();
        } else {
            showToast(result.error || 'Error registering student', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showToast('An error occurred while registering student', 'error');
    }
}

// Validate student data
function validateStudentData(data) {
    if (!data.student_number) {
        showToast('Student number is required', 'error');
        return false;
    }
    
    if (!data.name) {
        showToast('Student name is required', 'error');
        return false;
    }
    
    if (!data.id_number) {
        showToast('ID number is required', 'error');
        return false;
    }
    
    if (!data.department) {
        showToast('Department is required', 'error');
        return false;
    }
    
    if (!data.year_of_study) {
        showToast('Year of study is required', 'error');
        return false;
    }
    
    return true;
}

// Generate QR code
function generateQRCode(qrData) {
    // Clear previous QR code
    qrcodeContainer.innerHTML = '';
    
    // Create new QR code
    currentQR = new QRCode(qrcodeContainer, {
        text: qrData,
        width: 200,
        height: 200,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H
    });
    
    // Enable download buttons
    downloadQRBtn.disabled = false;
    extractQRBtn.disabled = false;
}

// Download QR code
function downloadQR() {
    if (!currentStudent) {
        showToast('No QR code to download', 'error');
        return;
    }
    
    const canvas = qrcodeContainer.querySelector('canvas');
    if (canvas) {
        const link = document.createElement('a');
        link.download = `QR_${currentStudent.student_number}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('QR code downloaded successfully!', 'success');
    }
}

// Extract QR code
function extractQR() {
    if (!currentStudent) {
        showToast('No QR code to extract', 'error');
        return;
    }
    
    const canvas = qrcodeContainer.querySelector('canvas');
    if (canvas) {
        // Create high-resolution version for printing
        const highRes = document.createElement('canvas');
        highRes.width = 600;
        highRes.height = 600;
        const ctx = highRes.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 600, 600);
        ctx.drawImage(canvas, 0, 0, 600, 600);
        
        const link = document.createElement('a');
        link.download = `QR_${currentStudent.student_number}_high_res.png`;
        link.href = highRes.toDataURL('image/png');
        link.click();
        
        showToast('High resolution QR code extracted!', 'success');
    }
}

// Load dashboard data
async function loadDashboard() {
    try {
        const response = await fetch('/api/stats');
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('totalStudents').textContent = result.total;
            document.getElementById('totalQR').textContent = result.total;
            document.getElementById('todayAdded').textContent = result.today_added;
            document.getElementById('year2Students').textContent = result.year2;
            
            // Load recent students
            loadRecentStudents();
            
            // Load year distribution
            loadYearDistribution(result);
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Load recent students
async function loadRecentStudents() {
    try {
        const response = await fetch('/api/students?limit=5');
        const result = await response.json();
        
        if (result.success) {
            const recentContainer = document.getElementById('recentStudentsList');
            recentContainer.innerHTML = '';
            
            result.students.slice(0, 5).forEach(student => {
                const studentEl = document.createElement('div');
                studentEl.className = 'recent-student-item';
                studentEl.innerHTML = `
                    <div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid var(--primary-color);">
                        <strong>${student.student_number}</strong> - ${student.name}<br>
                        <small>${student.department} · Year ${student.year_of_study}</small>
                    </div>
                `;
                recentContainer.appendChild(studentEl);
            });
        }
    } catch (error) {
        console.error('Error loading recent students:', error);
    }
}

// Load year distribution
function loadYearDistribution(stats) {
    const distContainer = document.getElementById('yearDistribution');
    distContainer.innerHTML = `
        <div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>Year 1 Students:</span>
                <strong>${stats.year1 || 0}</strong>
            </div>
            <div style="height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                <div style="height: 100%; width: ${(stats.year1 / (stats.total || 1)) * 100}%; background: var(--primary-color);"></div>
            </div>
        </div>
        <div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>Year 2 Students:</span>
                <strong>${stats.year2}</strong>
            </div>
            <div style="height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                <div style="height: 100%; width: ${(stats.year2 / (stats.total || 1)) * 100}%; background: var(--secondary-color);"></div>
            </div>
        </div>
        <div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>Year 3 Students:</span>
                <strong>${stats.year3 || 0}</strong>
            </div>
            <div style="height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                <div style="height: 100%; width: ${(stats.year3 / (stats.total || 1)) * 100}%; background: var(--warning-color);"></div>
            </div>
        </div>
        <div style="background: white; padding: 15px; border-radius: 8px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>Year 4 Students:</span>
                <strong>${stats.year4 || 0}</strong>
            </div>
            <div style="height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                <div style="height: 100%; width: ${(stats.year4 / (stats.total || 1)) * 100}%; background: var(--accent-color);"></div>
            </div>
        </div>
    `;
}

// Load students table
async function loadStudentsTable() {
    try {
        const response = await fetch('/api/students');
        const result = await response.json();
        
        if (result.success) {
            allStudents = result.students;
            renderStudentsTable(allStudents);
        }
    } catch (error) {
        console.error('Error loading students table:', error);
    }
}

// Render students table
function renderStudentsTable(students) {
    studentsTableBody.innerHTML = '';
    
    students.forEach(student => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${student.student_number}</strong></td>
            <td>${student.name}</td>
            <td>${student.id_number}</td>
            <td>${student.department}</td>
            <td>Year ${student.year_of_study}</td>
            <td>${student.date_registered}</td>
            <td>
                <button class="btn btn-outline" onclick="viewStudent(${student.id})">View</button>
                <button class="btn btn-outline" onclick="exportStudentQR('${student.student_number}')">QR</button>
            </td>
        `;
        studentsTableBody.appendChild(row);
    });
}

// Search students
async function searchStudents() {
    const query = searchInput.value.trim();
    const year = filterYear.value;
    
    let url = '/api/search?q=' + encodeURIComponent(query);
    if (year) {
        url += '&year=' + year;
    }
    
    try {
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            renderStudentsTable(result.students);
        }
    } catch (error) {
        console.error('Error searching students:', error);
        showToast('Error searching students', 'error');
    }
}

// View student details
async function viewStudent(id) {
    try {
        // Find student by ID since we have all students loaded
        const student = allStudents.find(s => s.id === id);
        
        if (student) {
            modalContent.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <h3>${student.name}</h3>
                    <p><strong>Student Number:</strong> ${student.student_number}</p>
                    <p><strong>ID Number:</strong> ${student.id_number}</p>
                    <p><strong>Department:</strong> ${student.department}</p>
                    <p><strong>Year of Study:</strong> ${student.year_of_study}</p>
                    <p><strong>Date Registered:</strong> ${student.date_registered}</p>
                    <div style="margin-top: 20px;">
                        <div id="modalQR" style="display: inline-block;"></div>
                    </div>
                </div>
            `;
            
            // Generate QR in modal
            setTimeout(() => {
                new QRCode(document.getElementById('modalQR'), {
                    text: student.qr_data,
                    width: 150,
                    height: 150,
                    colorDark: "#000000",
                    colorLight: "#ffffff",
                    correctLevel: QRCode.CorrectLevel.H
                });
            }, 100);
            
            studentModal.classList.add('active');
        }
    } catch (error) {
        console.error('Error viewing student:', error);
        showToast('Error viewing student details', 'error');
    }
}

// Export student QR
async function exportStudentQR(studentNumber) {
    try {
        const response = await fetch(`/api/students/${studentNumber}`);
        const result = await response.json();
        
        if (result.success) {
            const student = result.student;
            const tempDiv = document.createElement('div');
            const qr = new QRCode(tempDiv, {
                text: student.qr_data,
                width: 300,
                height: 300,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
            
            // Wait for QR to generate then download
            setTimeout(() => {
                const canvas = tempDiv.querySelector('canvas');
                if (canvas) {
                    const link = document.createElement('a');
                    link.download = `QR_${student.student_number}.png`;
                    link.href = canvas.toDataURL('image/png');
                    link.click();
                    showToast(`QR code for ${student.name} downloaded`, 'success');
                }
            }, 500);
        }
    } catch (error) {
        console.error('Error exporting student QR:', error);
        showToast('Error exporting QR code', 'error');
    }
}

// Export all QR codes
function exportAllQR() {
    showToast('Preparing all QR codes for export...', 'info');
    // In a real implementation, this would zip and download all QR codes
    setTimeout(() => {
        showToast('All QR codes prepared for download', 'success');
    }, 2000);
}

// Export selected QR codes
function exportSelectedQR() {
    showToast('Exporting selected QR codes...', 'info');
}

// Export as CSV
function exportCSV() {
    showToast('Exporting student data as CSV...', 'info');
    // In a real implementation, this would generate a CSV file
    setTimeout(() => {
        showToast('CSV file ready for download', 'success');
    }, 2000);
}

// Update export stats
async function updateExportStats() {
    try {
        const response = await fetch('/api/stats');
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('exportCount').textContent = result.total;
        }
    } catch (error) {
        console.error('Error updating export stats:', error);
    }
}

// Show toast notification
function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.style.display = 'block';
    
    setTimeout(() => {
        toast.style.display = 'none';
    }, 3000);
}

// Initialize download and extract buttons
downloadQRBtn.addEventListener('click', downloadQR);
extractQRBtn.addEventListener('click', extractQR);