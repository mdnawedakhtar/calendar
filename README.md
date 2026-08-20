# AeroCalendar Project

This is a premium, fully-functional web calendar application built with Flask (Python backend) and vanilla JavaScript/CSS (frontend). 

It features month/week/day views, drag-and-drop rescheduling, task management, analytics, a dark/light mode toggle, and category filters.

## How to Run the Project

Whenever you want to open and run this project, follow these steps:

### 1. Open your Terminal
Navigate to this project folder in your terminal:
```bash
cd /Users/mdnawed/Documents/python_projects/calender
```

### 2. Start the Flask Server
Run the following command to start the backend server. We recommend using port `5002` (or another port like `8080`) because port `5000` is often occupied by macOS's "AirPlay Receiver":
```bash
flask run --port 5002
```

### 3. Open the Application
Once the server is running, open your web browser (like Chrome or Safari) and go to:
**http://127.0.0.1:5002/**

*(To stop the server when you are done, go back to your terminal and press `Control + C`)*.

---

**Note:** All of your events and tasks are safely and permanently stored locally in the `calendar.db` SQLite database file within this folder.
