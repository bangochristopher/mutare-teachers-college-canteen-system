# MTC Dining Management System - Flask Backend
# Designed by Chris - IT Department © 2026

from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
from datetime import datetime
import sqlite3
import os

app = Flask(__name__)
app.secret_key = 'mtc_dining_secret_key_2026_chris'
CORS(app)

# Use the same database as accommodation system
DATABASE = '../accomodation managemnet system/mtc_accommodation.db'

# ==================== DATABASE FUNCTIONS ====================

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_dining_tables():
    """Initialize dining management tables"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Create dining attendance table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS dining_attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_number TEXT NOT NULL,
            date TEXT NOT NULL,
            meal_type TEXT NOT NULL,  -- breakfast, lunch, dinner
            time TEXT NOT NULL,
            status TEXT DEFAULT 'present',  -- present, absent
            scanned_by TEXT,
            UNIQUE(student_number, date, meal_type)
        )
    ''')
    
    # Create dining_admins table (separate from accommodation admins)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS dining_admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    ''')
    
    # Insert default dining admin
    cursor.execute('''
        INSERT OR IGNORE INTO dining_admins (username, password) VALUES (?, ?)
    ''', ('dining', 'mtc2026'))
    
    conn.commit()
    conn.close()
    print("Dining tables initialized successfully!")

# ==================== HELPER FUNCTIONS ====================

def get_approved_students():
    """Get all approved accommodation students"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT student_number, name, hostel, period_start, period_end 
        FROM applications 
        WHERE status = 'approved'
    ''')
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def is_student_approved(student_number):
    """Check if student is approved for accommodation"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT student_number, name, hostel 
        FROM applications 
        WHERE student_number = ? AND status = 'approved'
    ''', (student_number,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_student_attendance(student_number, date):
    """Get student's attendance for a specific date"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT meal_type, time, status 
        FROM dining_attendance 
        WHERE student_number = ? AND date = ?
        ORDER BY meal_type
    ''', (student_number, date))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_daily_stats(date):
    """Get dining statistics for a specific date"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Total approved students
    cursor.execute("SELECT COUNT(*) FROM applications WHERE status = 'approved'")
    total_approved = cursor.fetchone()[0]
    
    # Students who ate breakfast
    cursor.execute('''
        SELECT COUNT(DISTINCT student_number) 
        FROM dining_attendance 
        WHERE date = ? AND meal_type = 'breakfast' AND status = 'present'
    ''', (date,))
    breakfast_count = cursor.fetchone()[0]
    
    # Students who ate lunch
    cursor.execute('''
        SELECT COUNT(DISTINCT student_number) 
        FROM dining_attendance 
        WHERE date = ? AND meal_type = 'lunch' AND status = 'present'
    ''', (date,))
    lunch_count = cursor.fetchone()[0]
    
    # Students who ate dinner
    cursor.execute('''
        SELECT COUNT(DISTINCT student_number) 
        FROM dining_attendance 
        WHERE date = ? AND meal_type = 'dinner' AND status = 'present'
    ''', (date,))
    dinner_count = cursor.fetchone()[0]
    
    # Recent scans (last 10)
    cursor.execute('''
        SELECT da.time, a.name, a.student_number, da.meal_type, da.status
        FROM dining_attendance da
        JOIN applications a ON da.student_number = a.student_number
        WHERE da.date = ?
        ORDER BY da.time DESC
        LIMIT 10
    ''', (date,))
    recent_scans = [dict(row) for row in cursor.fetchall()]
    
    conn.close()
    
    return {
        'total_approved': total_approved,
        'breakfast_count': breakfast_count,
        'lunch_count': lunch_count,
        'dinner_count': dinner_count,
        'recent_scans': recent_scans
    }

# ==================== ROUTES ====================

@app.route('/')
def index():
    """Serve the main HTML page"""
    return render_template('index.html')

# -------------------- API: Student Verification --------------------

@app.route('/api/verify-student', methods=['POST'])
def verify_student():
    """Verify if student is approved for accommodation"""
    data = request.get_json()
    student_number = data.get('student_number')
    
    if not student_number:
        return jsonify({'error': 'Student number is required'}), 400
    
    student = is_student_approved(student_number)
    
    if student:
        return jsonify({
            'approved': True,
            'student': student
        })
    else:
        return jsonify({
            'approved': False,
            'message': 'Student not approved for accommodation'
        })

# -------------------- API: Scan Processing --------------------

@app.route('/api/scan', methods=['POST'])
def process_scan():
    """Process a barcode scan"""
    data = request.get_json()
    student_number = data.get('student_number')
    meal_type = data.get('meal_type', 'lunch')  # default to lunch
    scanned_by = data.get('scanned_by', 'system')
    
    if not student_number:
        return jsonify({'error': 'Student number is required'}), 400
    
    # Verify student is approved
    student = is_student_approved(student_number)
    if not student:
        return jsonify({
            'success': False,
            'message': 'Student not approved for accommodation',
            'status': 'rejected'
        })
    
    # Check if already scanned today for this meal
    date = datetime.now().strftime('%Y-%m-%d')
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT id FROM dining_attendance 
        WHERE student_number = ? AND date = ? AND meal_type = ?
    ''', (student_number, date, meal_type))
    
    existing = cursor.fetchone()
    
    if existing:
        conn.close()
        return jsonify({
            'success': False,
            'message': f'Student already scanned for {meal_type} today',
            'status': 'duplicate'
        })
    
    # Record the scan
    time = datetime.now().strftime('%H:%M:%S')
    cursor.execute('''
        INSERT INTO dining_attendance 
        (student_number, date, meal_type, time, scanned_by)
        VALUES (?, ?, ?, ?, ?)
    ''', (student_number, date, meal_type, time, scanned_by))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True,
        'message': f'{student["name"]} approved for {meal_type}',
        'student': student,
        'status': 'approved'
    })

# -------------------- API: Statistics --------------------

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get dining statistics for current date"""
    date = request.args.get('date', datetime.now().strftime('%Y-%m-%d'))
    stats = get_daily_stats(date)
    return jsonify(stats)

@app.route('/api/attendance/<student_number>', methods=['GET'])
def get_student_attendance_api(student_number):
    """Get attendance record for a specific student"""
    date = request.args.get('date', datetime.now().strftime('%Y-%m-%d'))
    attendance = get_student_attendance(student_number, date)
    return jsonify(attendance)

@app.route('/api/approved-students', methods=['GET'])
def get_approved_students_api():
    """Get all approved students"""
    students = get_approved_students()
    return jsonify(students)

# -------------------- API: Admin --------------------

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Dining admin login"""
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM dining_admins WHERE username = ? AND password = ?',
                  (username, password))
    admin = cursor.fetchone()
    conn.close()
    
    if admin:
        session['dining_admin_logged_in'] = True
        session['dining_admin_username'] = username
        return jsonify({'success': True, 'message': 'Login successful'})
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/admin/logout', methods=['POST'])
def admin_logout():
    """Dining admin logout"""
    session.pop('dining_admin_logged_in', None)
    session.pop('dining_admin_username', None)
    return jsonify({'success': True, 'message': 'Logout successful'})

@app.route('/api/admin/check', methods=['GET'])
def check_admin_session():
    """Check if dining admin is logged in"""
    if session.get('dining_admin_logged_in'):
        return jsonify({'logged_in': True, 'username': session.get('dining_admin_username')})
    return jsonify({'logged_in': False})

# ==================== MAIN ====================

if __name__ == '__main__':
    init_dining_tables()
    app.run(debug=True, host='0.0.0.0', port=5001)
