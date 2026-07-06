const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, 'database.db');

// Connect to SQLite Database
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database connection failed:', err.message);
    } else {
        console.log('Connected to SQLite Database at:', dbPath);
        // Enable Foreign Keys for cascading deletes
        db.run('PRAGMA foreign_keys = ON');
        
        // Create Maintenance Schedule Table
        db.run(`
            CREATE TABLE IF NOT EXISTS maintenance_schedule (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sensor_id TEXT NOT NULL,
                scheduled_date TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('Pending', 'Completed')),
                notes TEXT,
                FOREIGN KEY (sensor_id) REFERENCES sensors(id) ON DELETE CASCADE
            )
        `, (err) => {
            if (err) console.error('Failed to create maintenance_schedule table:', err.message);
            else {
                // Populate default tasks if empty
                db.get("SELECT COUNT(*) as count FROM maintenance_schedule", (err, row) => {
                    if (!err && row.count === 0) {
                        db.run("INSERT INTO maintenance_schedule (sensor_id, scheduled_date, status, notes) VALUES ('S004', '2026-07-02', 'Pending', 'Bi-monthly IR alignment check')");
                        db.run("INSERT INTO maintenance_schedule (sensor_id, scheduled_date, status, notes) VALUES ('S014', '2026-07-05', 'Pending', 'Vibration mounting bolts tightening')");
                        db.run("INSERT INTO maintenance_schedule (sensor_id, scheduled_date, status, notes) VALUES ('S002', '2026-07-08', 'Pending', 'Smoke chamber calibration')");
                        db.run("INSERT INTO maintenance_schedule (sensor_id, scheduled_date, status, notes) VALUES ('S030', '2026-07-12', 'Pending', 'Battery backup cell replacement')");
                    }
                });
            }
        });
    }
});

// Helper wrapper to run queries with promises (easier async/await in Express)
const dbQuery = {
    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, changes: this.changes });
            });
        });
    }
};

// --- SENSOR DATABASE OPERATIONS ---
const SensorDB = {
    // Get all sensors
    async getAll() {
        return await dbQuery.all("SELECT * FROM sensors ORDER BY id ASC");
    },

    // Get sensor by ID
    async getById(id) {
        return await dbQuery.get("SELECT * FROM sensors WHERE id = ?", [id]);
    },

    // Add a new sensor
    async add(sensor) {
        const { id, name, location, status, battery, lastUpdated, lastMaintenance, type } = sensor;
        const sql = `INSERT INTO sensors (id, name, location, status, battery, last_updated, last_maintenance, type) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        return await dbQuery.run(sql, [id, name, location, status, battery, lastUpdated, lastMaintenance, type]);
    },

    // Delete a sensor by ID
    async delete(id) {
        return await dbQuery.run("DELETE FROM sensors WHERE id = ?", [id]);
    },

    // Update sensor status (used by simulators/web actions)
    async updateStatus(id, status, lastUpdated) {
        return await dbQuery.run("UPDATE sensors SET status = ?, last_updated = ? WHERE id = ?", [status, lastUpdated, id]);
    },

    // Update battery level
    async updateBattery(id, battery) {
        return await dbQuery.run("UPDATE sensors SET battery = ? WHERE id = ?", [battery, id]);
    }
};

// --- ALERT DATABASE OPERATIONS ---
const AlertDB = {
    // Get all alerts
    async getAll() {
        return await dbQuery.all("SELECT * FROM alerts ORDER BY id DESC");
    },

    // Get unread alerts
    async getUnread() {
        return await dbQuery.all("SELECT * FROM alerts WHERE unread = 1 ORDER BY id DESC");
    },

    // Add a new alert log
    async add(alert) {
        const { sensorId, sensorName, description, time, severity } = alert;
        const sql = `INSERT INTO alerts (sensor_id, sensor_name, description, time, severity, unread) 
                     VALUES (?, ?, ?, ?, ?, 1)`;
        return await dbQuery.run(sql, [sensorId, sensorName, description, time, severity]);
    },

    // Mark alert as read
    async markAsRead(id) {
        return await dbQuery.run("UPDATE alerts SET unread = 0 WHERE id = ?", [id]);
    },

    // Mark all alerts as read
    async markAllAsRead() {
        return await dbQuery.run("UPDATE alerts SET unread = 0");
    },

    // Get count of alerts per sensor (sensors creating most problems)
    async getProblemSensors() {
        return await dbQuery.all(`
            SELECT s.id, s.name, COUNT(a.id) as count 
            FROM sensors s
            LEFT JOIN alerts a ON s.id = a.sensor_id
            GROUP BY s.id, s.name
            ORDER BY count DESC
        `);
    }
};

// --- SETTINGS DATABASE OPERATIONS ---
const SettingsDB = {
    // Get all settings
    async getAll() {
        const rows = await dbQuery.all("SELECT * FROM settings");
        const config = {};
        rows.forEach(row => {
            config[row.key] = row.value;
        });
        return config;
    },

    // Get specific setting
    async get(key) {
        const row = await dbQuery.get("SELECT value FROM settings WHERE key = ?", [key]);
        return row ? row.value : null;
    },

    // Set setting value
    async set(key, value) {
        return await dbQuery.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, String(value)]);
    }
};

// --- MAINTENANCE DATABASE OPERATIONS ---
const MaintenanceDB = {
    // Get all schedules
    async getAll() {
        return await dbQuery.all(`
            SELECT m.*, s.name as sensor_name, s.location as sensor_location 
            FROM maintenance_schedule m
            JOIN sensors s ON m.sensor_id = s.id
            ORDER BY m.scheduled_date ASC
        `);
    },

    // Add a new maintenance task
    async add(task) {
        const { sensorId, scheduledDate, notes } = task;
        const sql = `INSERT INTO maintenance_schedule (sensor_id, scheduled_date, status, notes) 
                     VALUES (?, ?, 'Pending', ?)`;
        return await dbQuery.run(sql, [sensorId, scheduledDate, notes]);
    },

    // Mark maintenance task as completed
    async markCompleted(id) {
        // First get the task to find the sensor and date
        const task = await dbQuery.get("SELECT * FROM maintenance_schedule WHERE id = ?", [id]);
        if (!task) return { success: false, error: 'Task not found' };

        // Update task status to Completed
        await dbQuery.run("UPDATE maintenance_schedule SET status = 'Completed' WHERE id = ?", [id]);
        
        // Also update the sensor's status to 'Working' and update last_maintenance date!
        const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        await dbQuery.run("UPDATE sensors SET status = 'Working', last_maintenance = ?, last_updated = ? WHERE id = ?", [task.scheduled_date, timeStr, task.sensor_id]);
        
        // Also add an alert notification that maintenance was completed!
        const sensor = await dbQuery.get("SELECT name FROM sensors WHERE id = ?", [task.sensor_id]);
        const alertSql = `INSERT INTO alerts (sensor_id, sensor_name, description, time, severity, unread) 
                          VALUES (?, ?, ?, ?, 'Low', 0)`;
        const desc = `Maintenance task "${task.notes || 'Routine check'}" completed. Sensor returned to Working.`;
        await dbQuery.run(alertSql, [task.sensor_id, sensor.name, desc, timeStr]);

        return { success: true };
    }
};

module.exports = {
    db,
    SensorDB,
    AlertDB,
    SettingsDB,
    MaintenanceDB
};
