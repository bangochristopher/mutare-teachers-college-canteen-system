# MTC Accommodation Management System - Flask Backend
# Designed by Chris - IT Department © 2026

from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
from datetime import datetime
import sqlite3
import os

app = Flask(__name__)
app.secret_key = 'mtc_secret_key_2026_chris'
CORS(app)

DATABASE = 'mtc_accommodation.db'

# ==================== DATABASE FUNCTIONS ====================

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database with tables and sample data"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Create applications table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            app_number TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            student_number TEXT NOT NULL,
            email TEXT NOT NULL,
            gender TEXT NOT NULL,
            phone TEXT,
            status TEXT DEFAULT 'pending',
            applied_date TEXT NOT NULL,
            reviewed_date TEXT,
            hostel TEXT,
            special_needs TEXT,
            rejection_reason TEXT
        )
    ''')
    
    # Add period columns if they don't exist (for existing databases)
    try:
        cursor.execute('ALTER TABLE applications ADD COLUMN period_start TEXT')
    except sqlite3.OperationalError:
        pass  # Column already exists
    
    try:
        cursor.execute('ALTER TABLE applications ADD COLUMN period_end TEXT')
    except sqlite3.OperationalError:
        pass  # Column already exists
    
    # Create hostels table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS hostels (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            gender TEXT NOT NULL,
            capacity INTEGER NOT NULL,
            current INTEGER DEFAULT 0,
            description TEXT
        )
    ''')
    
    # Create admin users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    ''')
    
    # Insert default admin
    cursor.execute('''
        INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)
    ''', ('chris', 'mtc2026'))
    
    # Insert sample hostels if empty
    cursor.execute('SELECT COUNT(*) FROM hostels')
    if cursor.fetchone()[0] == 0:
        hostels = [
            ('Tsitsi', 'female', 100, 85, 'Named after Tsitsi Munyati'),
            ('Binga', 'female', 150, 132, 'Spacious with study areas'),
            ('Inyangani', 'female', 180, 165, 'Premium hostel'),
            ('New Whole', 'Male', 130, 118, 'Recently renovated'),
            ('Chitepo Male', 'Male', 100, 90, 'Named after national hero'),
            ('Mufunda Male', 'Male', 80, 72, 'Ideal for postgraduates'),
        ]
        cursor.executemany('''
            INSERT INTO hostels (name, gender, capacity, current, description)
            VALUES (?, ?, ?, ?, ?)
        ''', hostels)
        # No sample applications to insert
    
    conn.commit()
    conn.close()
    print("Database initialized successfully!")

# ==================== HELPER FUNCTIONS ====================

def generate_app_number():
    """Generate unique application number"""
    conn = get_db()
    cursor = conn.cursor()
    year = datetime.now().year
    cursor.execute('SELECT COUNT(*) FROM applications')
    count = cursor.fetchone()[0] + 1
    conn.close()
    return f'MTC-{year}-{str(count).zfill(4)}'

def get_stats():
    """Get dashboard statistics"""
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT COUNT(*) FROM applications')
    total = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM applications WHERE status = 'pending'")
    pending = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM applications WHERE status = 'approved'")
    approved = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM applications WHERE status = 'rejected'")
    rejected = cursor.fetchone()[0]
    
    cursor.execute('SELECT SUM(capacity - current) FROM hostels')
    available = cursor.fetchone()[0] or 0
    
    conn.close()
    
    return {
        'total': total,
        'pending': pending,
        'approved': approved,
        'rejected': rejected,
        'available': available
    }

# ==================== ROUTES ====================

@app.route('/')
def index():
    """Serve the main HTML page"""
    return render_template('registry.html')

# -------------------- API: Statistics --------------------

@app.route('/api/stats', methods=['GET'])
def api_stats():
    """Get dashboard statistics"""
    return jsonify(get_stats())

# -------------------- API: Applications --------------------

@app.route('/api/applications', methods=['GET'])
def get_applications():
    """Get all applications or filter by status"""
    status = request.args.get('status')
    conn = get_db()
    cursor = conn.cursor()
    
    if status:
        cursor.execute('SELECT * FROM applications WHERE status = ? ORDER BY applied_date DESC', (status,))
    else:
        cursor.execute('SELECT * FROM applications ORDER BY applied_date DESC')
    
    rows = cursor.fetchall()
    conn.close()
    
    applications = [dict(row) for row in rows]
    return jsonify(applications)

@app.route('/api/applications/<app_number>', methods=['GET'])
def get_application(app_number):
    """Get single application by number"""
    email = request.args.get('email')
    conn = get_db()
    cursor = conn.cursor()
    
    if email:
        cursor.execute('SELECT * FROM applications WHERE app_number = ? AND email = ?', 
                      (app_number, email))
    else:
        cursor.execute('SELECT * FROM applications WHERE app_number = ?', (app_number,))
    
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return jsonify(dict(row))
    return jsonify({'error': 'Application not found'}), 404

@app.route('/api/applications/by-student/<student_number>', methods=['GET'])
def get_application_by_student(student_number):
    """Get application by student number"""
    email = request.args.get('email')
    conn = get_db()
    cursor = conn.cursor()
    
    if email:
        cursor.execute('SELECT * FROM applications WHERE student_number = ? AND email = ?', 
                      (student_number, email))
    else:
        cursor.execute('SELECT * FROM applications WHERE student_number = ?', (student_number,))
    
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return jsonify(dict(row))
    return jsonify({'error': 'Application not found'}), 404

@app.route('/api/applications', methods=['POST'])
def create_application():
    """Create new application"""
    data = request.get_json()
    
    # Validate required fields
    required = ['fullName', 'studentNumber', 'email', 'gender']
    for field in required:
        if not data.get(field):
            return jsonify({'error': f'{field} is required'}), 400
    
    # Email validation (any valid email allowed)
    if '@' not in data['email'] or '.' not in data['email'].split('@')[1]:
        return jsonify({'error': 'Please enter a valid email address'}), 400
    
    app_number = generate_app_number()
    applied_date = datetime.now().strftime('%Y-%m-%d')
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO applications 
        (app_number, name, student_number, email, gender, phone, status, 
         applied_date, special_needs)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        app_number,
        data['fullName'],
        data['studentNumber'],
        data['email'],
        data['gender'],
        data.get('phone', ''),
        'pending',
        applied_date,
        data.get('specialNeeds', '')
    ))
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True,
        'appNumber': app_number,
        'message': 'Application submitted successfully'
    })

@app.route('/api/applications/<int:app_id>/approve', methods=['POST'])
def approve_application(app_id):
    """Approve an application"""
    try:
        if not session.get('admin_logged_in'):
            return jsonify({'error': 'Unauthorized'}), 401
        
        data = request.get_json()
        print(f"DEBUG: Approving app_id {app_id} with data: {data}")  # Debug log
        
        hostel_name = data.get('hostel')
        period_preset = data.get('period_preset')
        period_start = data.get('period_start')
        period_end = data.get('period_end')
        
        if not hostel_name:
            return jsonify({'error': 'Hostel is required'}), 400
        
        # Handle preset periods
        if period_preset and period_preset != 'custom':
            period_start, period_end = period_preset.split('|')
        elif not period_start or not period_end:
            return jsonify({'error': 'Accommodation period is required'}), 400
        
        print(f"DEBUG: Using hostel={hostel_name}, period={period_start} to {period_end}")  # Debug log
        
        reviewed_date = datetime.now().strftime('%Y-%m-%d')
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Check if application exists
        cursor.execute('SELECT id, app_number FROM applications WHERE id = ?', (app_id,))
        app = cursor.fetchone()
        if not app:
            conn.close()
            return jsonify({'error': f'Application ID {app_id} not found'}), 404
        print(f"DEBUG: Found application: {app}")  # Debug log
        
        # Check if hostel exists
        cursor.execute('SELECT name, capacity, current FROM hostels WHERE name = ?', (hostel_name,))
        hostel = cursor.fetchone()
        if not hostel:
            conn.close()
            return jsonify({'error': f'Hostel "{hostel_name}" not found'}), 400
        print(f"DEBUG: Found hostel: {hostel}")  # Debug log
        
        # Check if hostel is full
        if hostel[2] >= hostel[1]:  # current >= capacity
            conn.close()
            return jsonify({'error': f'Hostel "{hostel_name}" is at full capacity'}), 400
        
        # Update application
        cursor.execute('''
            UPDATE applications 
            SET status = ?, hostel = ?, reviewed_date = ?, period_start = ?, period_end = ?
            WHERE id = ?
        ''', ('approved', hostel_name, reviewed_date, period_start, period_end, app_id))
        
        # Update hostel occupancy
        cursor.execute('''
            UPDATE hostels SET current = current + 1 WHERE name = ?
        ''', (hostel_name,))
        
        conn.commit()
        conn.close()
        
        print(f"DEBUG: Application {app_id} approved successfully")  # Debug log
        return jsonify({'success': True, 'message': 'Application approved', 'app_id': app_id})
    
    except Exception as e:
        print(f"ERROR: Exception in approve_application: {str(e)}")
        return jsonify({'error': f'Internal server error: {str(e)}'}), 500

@app.route('/api/applications/bulk-approve', methods=['POST'])
def bulk_approve_applications():
    """Bulk approve multiple applications at once"""
    if not session.get('admin_logged_in'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    app_ids = data.get('app_ids', [])
    hostel_name = data.get('hostel')
    period_preset = data.get('period_preset')
    period_start = data.get('period_start')
    period_end = data.get('period_end')
    
    if not app_ids or not hostel_name:
        return jsonify({'error': 'Application IDs and hostel are required'}), 400
    
    # Handle preset periods
    if period_preset and period_preset != 'custom':
        period_start, period_end = period_preset.split('|')
    elif not period_start or not period_end:
        return jsonify({'error': 'Accommodation period is required'}), 400
    
    reviewed_date = datetime.now().strftime('%Y-%m-%d')
    
    conn = get_db()
    cursor = conn.cursor()
    
    approved_count = 0
    for app_id in app_ids:
        # Update application
        cursor.execute('''
            UPDATE applications 
            SET status = ?, hostel = ?, reviewed_date = ?, period_start = ?, period_end = ?
            WHERE id = ? AND status = 'pending'
        ''', ('approved', hostel_name, reviewed_date, period_start, period_end, app_id))
        if cursor.rowcount > 0:
            approved_count += 1
    
    # Update hostel occupancy
    cursor.execute('''
        UPDATE hostels SET current = current + ? WHERE name = ?
    ''', (approved_count, hostel_name))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True, 
        'message': f'{approved_count} applications approved successfully'
    })

@app.route('/api/applications/<int:app_id>/reject', methods=['POST'])
def reject_application(app_id):
    """Reject an application"""
    if not session.get('admin_logged_in'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.get_json()
    reason = data.get('reason', '')
    reviewed_date = datetime.now().strftime('%Y-%m-%d')
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE applications 
        SET status = ?, rejection_reason = ?, reviewed_date = ?
        WHERE id = ?
    ''', ('rejected', reason, reviewed_date, app_id))
    conn.commit()
    conn.close()
    
    return jsonify({'success': True, 'message': 'Application rejected'})

# -------------------- API: Hostels --------------------

@app.route('/api/hostels', methods=['GET'])
def get_hostels():
    """Get all hostels"""
    gender_filter = request.args.get('gender')
    conn = get_db()
    cursor = conn.cursor()
    
    if gender_filter and gender_filter != 'all':
        cursor.execute('''
            SELECT * FROM hostels 
            WHERE gender = ? OR gender = 'both'
            ORDER BY name
        ''', (gender_filter,))
    else:
        cursor.execute('SELECT * FROM hostels ORDER BY name')
    
    rows = cursor.fetchall()
    conn.close()
    
    hostels = [dict(row) for row in rows]
    return jsonify(hostels)

@app.route('/api/hostels/available', methods=['GET'])
def get_available_hostels():
    """Get available hostels by gender"""
    gender = request.args.get('gender')
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT * FROM hostels 
        WHERE (gender = ? OR gender = 'both') AND current < capacity
        ORDER BY name
    ''', (gender,))
    
    rows = cursor.fetchall()
    conn.close()
    
    hostels = [dict(row) for row in rows]
    return jsonify(hostels)

# -------------------- API: Admin --------------------

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Admin login"""
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM admins WHERE username = ? AND password = ?',
                  (username, password))
    admin = cursor.fetchone()
    conn.close()
    
    if admin:
        session['admin_logged_in'] = True
        session['admin_username'] = username
        return jsonify({'success': True, 'message': 'Login successful'})
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/admin/logout', methods=['POST'])
def admin_logout():
    """Admin logout"""
    session.pop('admin_logged_in', None)
    session.pop('admin_username', None)
    return jsonify({'success': True, 'message': 'Logout successful'})

@app.route('/api/admin/check', methods=['GET'])
def check_admin_session():
    """Check if admin is logged in"""
    if session.get('admin_logged_in'):
        return jsonify({'logged_in': True, 'username': session.get('admin_username')})
    return jsonify({'logged_in': False})

# ==================== MAIN ====================

if __name__ == '__main__':
    init_db()
    app.run(debug=True, host='0.0.0.0', port=5000)
