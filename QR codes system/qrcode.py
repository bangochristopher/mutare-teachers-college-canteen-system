from flask import Flask, request, jsonify, render_template
import sqlite3
from datetime import datetime
import json
import os

app = Flask(__name__)
DATABASE = 'students.db'

def init_db():
    """Initialize the database with our schema"""
    with sqlite3.connect(DATABASE) as conn:
        cursor = conn.cursor()
        
        # Create students table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_number TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                id_number TEXT NOT NULL,
                department TEXT NOT NULL,
                year_of_study INTEGER NOT NULL,
                date_registered TEXT DEFAULT (datetime('now','localtime')),
                qr_data TEXT NOT NULL,
                qr_code TEXT
            )
        ''')
        
        # Create indexes
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_student_number ON students(student_number)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_name ON students(name)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_department ON students(department)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_year_of_study ON students(year_of_study)')
        
        conn.commit()

def get_db_connection():
    """Get a database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row  # This enables column access by name
    return conn

@app.route('/')
def index():
    """Serve the main HTML page"""
    return render_template('qrcode.html')

@app.route('/api/students', methods=['GET'])
def get_students():
    """Get all students"""
    try:
        conn = get_db_connection()
        students = conn.execute('SELECT * FROM students ORDER BY date_registered DESC').fetchall()
        conn.close()
        
        # Convert to list of dictionaries
        students_list = [dict(student) for student in students]
        return jsonify({'success': True, 'students': students_list})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/students', methods=['POST'])
def add_student():
    """Add a new student"""
    try:
        data = request.json
        
        # Validate required fields
        required_fields = ['student_number', 'name', 'id_number', 'department', 'year_of_study']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({'success': False, 'error': f'{field} is required'}), 400
        
        # Check if student number or ID already exists
        conn = get_db_connection()
        existing = conn.execute(
            'SELECT id FROM students WHERE student_number = ? OR id_number = ?', 
            (data['student_number'], data['id_number'])
        ).fetchone()
        
        if existing:
            conn.close()
            return jsonify({'success': False, 'error': 'Student number or ID already exists'}), 400
        
        # Generate QR data
        qr_data = f"""Student Number: {data['student_number']}
Name: {data['name']}
ID Number: {data['id_number']}
Department: {data['department']}
Year: {data['year_of_study']}
Registered: {str(datetime.now().date())}"""
        
        # Insert new student
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO students (student_number, name, id_number, department, year_of_study, qr_data)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (
            data['student_number'],
            data['name'],
            data['id_number'],
            data['department'],
            data['year_of_study'],
            json.dumps(qr_data)
        ))
        
        student_id = cursor.lastrowid
        conn.commit()  # Commit the transaction
        
        # Get the newly created student
        new_student = conn.execute('SELECT * FROM students WHERE id = ?', (student_id,)).fetchone()
        conn.close()
        
        return jsonify({'success': True, 'student': dict(new_student)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/students/<student_number>', methods=['GET'])
def get_student(student_number):
    """Get a specific student by student number"""
    try:
        conn = get_db_connection()
        student = conn.execute(
            'SELECT * FROM students WHERE student_number = ?', 
            (student_number,)
        ).fetchone()
        conn.close()
        
        if student:
            return jsonify({'success': True, 'student': dict(student)})
        else:
            return jsonify({'success': False, 'error': 'Student not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/students/<student_number>', methods=['PUT'])
def update_student(student_number):
    """Update a student record"""
    try:
        data = request.json
        
        conn = get_db_connection()
        
        # Update the student record
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE students 
            SET name = ?, id_number = ?, department = ?, year_of_study = ?
            WHERE student_number = ?
        ''', (
            data['name'],
            data['id_number'],
            data['department'],
            data['year_of_study'],
            student_number
        ))
        
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({'success': False, 'error': 'Student not found'}), 404
        
        # Get updated student
        updated_student = conn.execute(
            'SELECT * FROM students WHERE student_number = ?', 
            (student_number,)
        ).fetchone()
        conn.close()
        
        return jsonify({'success': True, 'student': dict(updated_student)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/students/<student_number>', methods=['DELETE'])
def delete_student(student_number):
    """Delete a student record"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM students WHERE student_number = ?', (student_number,))
        
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({'success': False, 'error': 'Student not found'}), 404
        
        conn.commit()
        conn.close()
        
        return jsonify({'success': True, 'message': 'Student deleted successfully'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/search', methods=['GET'])
def search_students():
    """Search students by query"""
    try:
        query = request.args.get('q', '').strip()
        year_filter = request.args.get('year', '')
        
        conn = get_db_connection()
        
        # Build query dynamically based on filters
        base_query = 'SELECT * FROM students'
        params = []
        where_conditions = []
        
        if query:
            where_conditions.append('(name LIKE ? OR student_number LIKE ? OR id_number LIKE ? OR department LIKE ?)')
            search_term = f'%{query}%'
            params.extend([search_term, search_term, search_term, search_term])
        
        if year_filter:
            where_conditions.append('year_of_study = ?')
            params.append(year_filter)
        
        # Add WHERE clause only if we have conditions
        if where_conditions:
            base_query += ' WHERE ' + ' AND '.join(where_conditions)
        
        base_query += ' ORDER BY date_registered DESC'
        
        students = conn.execute(base_query, params).fetchall()
        conn.close()
        
        students_list = [dict(student) for student in students]
        return jsonify({'success': True, 'students': students_list})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get statistics about students"""
    try:
        conn = get_db_connection()
        
        total = conn.execute('SELECT COUNT(*) as count FROM students').fetchone()['count']
        with_photos = conn.execute('SELECT COUNT(*) as count FROM students WHERE qr_code IS NOT NULL').fetchone()['count']
        year2 = conn.execute('SELECT COUNT(*) as count FROM students WHERE year_of_study = 2').fetchone()['count']
        year3 = conn.execute('SELECT COUNT(*) as count FROM students WHERE year_of_study = 3').fetchone()['count']
        
        today = datetime.now().strftime('%Y-%m-%d')
        today_added = conn.execute('SELECT COUNT(*) as count FROM students WHERE date_registered = ?', (today,)).fetchone()['count']
        
        conn.close()
        
        return jsonify({
            'success': True,
            'total': total,
            'with_photos': with_photos,
            'year2': year2,
            'year3': year3,
            'today_added': today_added
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    init_db()
    app.run(debug=True, host='0.0.0.0', port=5002)