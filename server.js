const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const DATA_FILE = path.join(__dirname, 'data', 'tasks.json');

// Read tasks safely; handle missing or corrupted file
function readTasks() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
    return [];
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('Data is not an array');
    return data;
  } catch (err) {
    console.error('Error reading tasks.json (will reset and backup):', err.message);
    // Backup corrupted file if possible
    try {
      fs.renameSync(DATA_FILE, DATA_FILE + '.bak');
      console.warn('Corrupted tasks.json renamed to tasks.json.bak');
    } catch (e) {
      console.warn('Failed to backup corrupted tasks.json:', e.message);
    }
    // Recreate an empty tasks file
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
    return [];
  }
}

function writeTasks(tasks) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
  } catch (err) {
    throw new Error('Failed to write tasks.json: ' + err.message);
  }
}

/**
 * GET /api/tasks
 * Returns an array of tasks
 */
app.get('/api/tasks', (req, res) => {
  try {
    const tasks = readTasks();
    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Unable to read tasks' });
  }
});

/**
 * POST /api/tasks
 * Accepts JSON { title, description, priority }
 * - title: required, non-empty string
 * - priority: required, one of ['low','medium','high','urgent']
 * Generates: taskId, status (pending), createdAt
 */
app.post('/api/tasks', (req, res) => {
  try {
    const { title, description = '', priority } = req.body;

    const allowed = ['low', 'medium', 'high', 'urgent'];

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'title is required and must be a non-empty string' });
    }
    if (!priority || typeof priority !== 'string' || !allowed.includes(priority)) {
      return res.status(400).json({ error: 'priority is required and must be one of: ' + allowed.join(', ') });
    }

    const taskId = 'TASK-' + Date.now();
    const createdAt = new Date().toISOString();

    const newTask = {
      taskId,
      title: title.trim(),
      description: description ? String(description) : '',
      priority,
      status: 'pending',
      createdAt
    };

    const tasks = readTasks();
    tasks.unshift(newTask); // newest first
    writeTasks(tasks);

    res.status(201).json(newTask);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Unable to create task' });
  }
});

// health check
app.get('/', (req, res) => res.send('TaskFlow API is running'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
