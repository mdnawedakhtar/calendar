from flask import Flask, jsonify, request, render_template
import db

app = Flask(__name__, template_folder='templates', static_folder='static')

# Initialize DB on startup
db.init_db()

@app.route('/')
def index():
    return render_template('index.html')

# === EVENTS API ===

@app.route('/api/events', methods=['GET'])
def get_events():
    conn = db.get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM events')
    rows = cursor.fetchall()
    conn.close()
    
    events = []
    for row in rows:
        events.append({
            'id': row['id'],
            'title': row['title'],
            'description': row['description'],
            'category': row['category'],
            'start_date': row['start_date'],
            'end_date': row['end_date'],
            'all_day': bool(row['all_day']),
            'location': row['location'],
            'recurrence': row['recurrence']
        })
    return jsonify(events)

@app.route('/api/events', methods=['POST'])
def create_event():
    data = request.get_json() or {}
    title = data.get('title')
    if not title:
        return jsonify({'error': 'Title is required'}), 400
        
    start_date = data.get('start_date')
    end_date = data.get('end_date')
    if not start_date or not end_date:
        return jsonify({'error': 'Start date and end date are required'}), 400
        
    description = data.get('description', '')
    category = data.get('category', 'Other')
    all_day = 1 if data.get('all_day') else 0
    location = data.get('location', '')
    recurrence = data.get('recurrence', 'none')
    
    conn = db.get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO events (title, description, category, start_date, end_date, all_day, location, recurrence)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, description, category, start_date, end_date, all_day, location, recurrence))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    
    return jsonify({
        'id': new_id,
        'title': title,
        'description': description,
        'category': category,
        'start_date': start_date,
        'end_date': end_date,
        'all_day': bool(all_day),
        'location': location,
        'recurrence': recurrence
    }), 201

@app.route('/api/events/<int:event_id>', methods=['PUT'])
def update_event(event_id):
    data = request.get_json() or {}
    
    conn = db.get_db_connection()
    cursor = conn.cursor()
    
    # Check if event exists
    cursor.execute('SELECT * FROM events WHERE id = ?', (event_id,))
    event = cursor.fetchone()
    if not event:
        conn.close()
        return jsonify({'error': 'Event not found'}), 404
        
    title = data.get('title', event['title'])
    description = data.get('description', event['description'])
    category = data.get('category', event['category'])
    start_date = data.get('start_date', event['start_date'])
    end_date = data.get('end_date', event['end_date'])
    all_day = 1 if 'all_day' in data and data['all_day'] else event['all_day']
    if 'all_day' in data:
        all_day = 1 if data['all_day'] else 0
    location = data.get('location', event['location'])
    recurrence = data.get('recurrence', event['recurrence'])
    
    cursor.execute('''
        UPDATE events
        SET title = ?, description = ?, category = ?, start_date = ?, end_date = ?, all_day = ?, location = ?, recurrence = ?
        WHERE id = ?
    ''', (title, description, category, start_date, end_date, all_day, location, recurrence, event_id))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'id': event_id,
        'title': title,
        'description': description,
        'category': category,
        'start_date': start_date,
        'end_date': end_date,
        'all_day': bool(all_day),
        'location': location,
        'recurrence': recurrence
    })

@app.route('/api/events/<int:event_id>', methods=['DELETE'])
def delete_event(event_id):
    conn = db.get_db_connection()
    cursor = conn.cursor()
    
    # Check if event exists
    cursor.execute('SELECT * FROM events WHERE id = ?', (event_id,))
    if not cursor.fetchone():
        conn.close()
        return jsonify({'error': 'Event not found'}), 404
        
    cursor.execute('DELETE FROM events WHERE id = ?', (event_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Event deleted successfully'})

# === TASKS API ===

@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    conn = db.get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM tasks')
    rows = cursor.fetchall()
    conn.close()
    
    tasks = []
    for row in rows:
        tasks.append({
            'id': row['id'],
            'title': row['title'],
            'completed': bool(row['completed']),
            'due_date': row['due_date']
        })
    return jsonify(tasks)

@app.route('/api/tasks', methods=['POST'])
def create_task():
    data = request.get_json() or {}
    title = data.get('title')
    if not title:
        return jsonify({'error': 'Title is required'}), 400
        
    completed = 1 if data.get('completed') else 0
    due_date = data.get('due_date', '')
    
    conn = db.get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO tasks (title, completed, due_date)
        VALUES (?, ?, ?)
    ''', (title, completed, due_date))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    
    return jsonify({
        'id': new_id,
        'title': title,
        'completed': bool(completed),
        'due_date': due_date
    }), 201

@app.route('/api/tasks/<int:task_id>', methods=['PUT'])
def update_task(task_id):
    data = request.get_json() or {}
    
    conn = db.get_db_connection()
    cursor = conn.cursor()
    
    # Check if task exists
    cursor.execute('SELECT * FROM tasks WHERE id = ?', (task_id,))
    task = cursor.fetchone()
    if not task:
        conn.close()
        return jsonify({'error': 'Task not found'}), 404
        
    title = data.get('title', task['title'])
    completed = 1 if 'completed' in data and data['completed'] else task['completed']
    if 'completed' in data:
        completed = 1 if data['completed'] else 0
    due_date = data.get('due_date', task['due_date'])
    
    cursor.execute('''
        UPDATE tasks
        SET title = ?, completed = ?, due_date = ?
        WHERE id = ?
    ''', (title, completed, due_date, task_id))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'id': task_id,
        'title': title,
        'completed': bool(completed),
        'due_date': due_date
    })

@app.route('/api/tasks/<int:task_id>', methods=['DELETE'])
def delete_task(task_id):
    conn = db.get_db_connection()
    cursor = conn.cursor()
    
    # Check if task exists
    cursor.execute('SELECT * FROM tasks WHERE id = ?', (task_id,))
    if not cursor.fetchone():
        conn.close()
        return jsonify({'error': 'Task not found'}), 404
        
    cursor.execute('DELETE FROM tasks WHERE id = ?', (task_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Task deleted successfully'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
