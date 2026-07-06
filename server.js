const express = require('express');
const path = require('path');
const { SensorDB, AlertDB, SettingsDB, MaintenanceDB } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
// Serve client-side static files from the root of the project folder
app.use(express.static(path.join(__dirname)));

// --- SENSOR API ENDPOINTS ---

// GET: Retrieve all sensors
app.get('/api/sensors', async (req, res) => {
    try {
        const list = await SensorDB.getAll();
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: 'Failed to retrieve sensors: ' + err.message });
    }
});

// GET: Retrieve single sensor details
app.get('/api/sensors/:id', async (req, res) => {
    try {
        const sensor = await SensorDB.getById(req.params.id);
        if (!sensor) {
            return res.status(404).json({ error: 'Sensor not found' });
        }
        res.json(sensor);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST: Add new sensor
app.post('/api/sensors', async (req, res) => {
    try {
        const { name, location, status, battery, lastMaintenance } = req.body;
        if (!name || !location || !status || battery === undefined || !lastMaintenance) {
            return res.status(400).json({ error: 'Missing required sensor fields' });
        }

        // Generate ID based on current total length (e.g. S031, S032)
        const currentList = await SensorDB.getAll();
        const nextNum = currentList.length + 1;
        const nextId = 'S' + String(nextNum).padStart(3, '0');

        // Derive sensor type based on its name (for front-end icon styling)
        let type = 'motion';
        const lowerName = name.toLowerCase();
        if (lowerName.includes('smoke') || lowerName.includes('fire')) type = 'smoke';
        else if (lowerName.includes('temp') || lowerName.includes('heat')) type = 'temp';
        else if (lowerName.includes('ir') || lowerName.includes('infra')) type = 'ir';
        else if (lowerName.includes('humid') || lowerName.includes('water')) type = 'humidity';
        else if (lowerName.includes('vib') || lowerName.includes('shake')) type = 'vibration';
        else if (lowerName.includes('press') || lowerName.includes('weight')) type = 'pressure';

        const lastUpdated = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const newSensor = {
            id: nextId,
            name,
            location,
            status,
            battery: parseInt(battery),
            lastUpdated,
            lastMaintenance,
            type
        };

        await SensorDB.add(newSensor);

        // If added in Fault state, automatically trigger an alert log
        if (status === 'Fault') {
            await AlertDB.add({
                sensorId: nextId,
                sensorName: `${name} (${nextId})`,
                description: `Alert triggered. Fault state initiated in ${location}`,
                time: lastUpdated,
                severity: 'High'
            });
        }

        res.status(201).json(newSensor);
    } catch (err) {
        res.status(500).json({ error: 'Failed to add sensor: ' + err.message });
    }
});

// PATCH: Update sensor status or battery
app.patch('/api/sensors/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, battery } = req.body;
        
        const sensor = await SensorDB.getById(id);
        if (!sensor) {
            return res.status(404).json({ error: 'Sensor not found' });
        }

        const lastUpdated = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (status) {
            await SensorDB.updateStatus(id, status, lastUpdated);
            
            // Log alert if transitioning to Fault state
            if (status === 'Fault' && sensor.status !== 'Fault') {
                await AlertDB.add({
                    sensorId: id,
                    sensorName: `${sensor.name} (${id})`,
                    description: `Critical: Status changed to Fault in ${sensor.location}`,
                    time: lastUpdated,
                    severity: 'High'
                });
            }
        }

        if (battery !== undefined) {
            await SensorDB.updateBattery(id, parseInt(battery));
        }

        const updatedSensor = await SensorDB.getById(id);
        res.json(updatedSensor);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update sensor: ' + err.message });
    }
});

// DELETE: Remove sensor
app.delete('/api/sensors/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const sensor = await SensorDB.getById(id);
        if (!sensor) {
            return res.status(404).json({ error: 'Sensor not found' });
        }

        await SensorDB.delete(id);
        res.json({ message: `Sensor ${id} successfully deleted`, deletedId: id });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete sensor: ' + err.message });
    }
});


// --- ALERT API ENDPOINTS ---

// GET: Get all alerts
app.get('/api/alerts', async (req, res) => {
    try {
        const list = await AlertDB.getAll();
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET: Get unread alerts
app.get('/api/alerts/unread', async (req, res) => {
    try {
        const unread = await AlertDB.getUnread();
        res.json(unread);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST: Mark all alerts as read
app.post('/api/alerts/mark-read', async (req, res) => {
    try {
        await AlertDB.markAllAsRead();
        res.json({ message: 'All alerts marked as read' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST: Mark single alert as read
app.post('/api/alerts/:id/mark-read', async (req, res) => {
    try {
        await AlertDB.markAsRead(req.params.id);
        res.json({ message: `Alert ${req.params.id} marked as read` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// --- SETTINGS API ENDPOINTS ---

// GET: Retrieve all settings
app.get('/api/settings', async (req, res) => {
    try {
        const config = await SettingsDB.getAll();
        res.json(config);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST: Update or create a setting key-value pair
app.post('/api/settings', async (req, res) => {
    try {
        const { key, value } = req.body;
        if (!key || value === undefined) {
            return res.status(400).json({ error: 'Key and value are required' });
        }
        await SettingsDB.set(key, value);
        res.json({ message: `Setting ${key} updated successfully`, key, value });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// GET: Retrieve sensors creating most problems based on alerts counts
app.get('/api/reports/problems', async (req, res) => {
    try {
        const list = await AlertDB.getProblemSensors();
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// --- MAINTENANCE SCHEDULE API ENDPOINTS ---

// GET: Retrieve all maintenance tasks
app.get('/api/maintenance', async (req, res) => {
    try {
        const list = await MaintenanceDB.getAll();
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: 'Failed to retrieve maintenance tasks: ' + err.message });
    }
});

// POST: Add a new maintenance task
app.post('/api/maintenance', async (req, res) => {
    try {
        const { sensorId, scheduledDate, notes } = req.body;
        if (!sensorId || !scheduledDate) {
            return res.status(400).json({ error: 'Sensor ID and Scheduled Date are required' });
        }
        const result = await MaintenanceDB.add({ sensorId, scheduledDate, notes });
        res.json({ message: 'Maintenance task scheduled successfully', id: result.id });
    } catch (err) {
        res.status(500).json({ error: 'Failed to schedule maintenance task: ' + err.message });
    }
});

// POST: Mark a maintenance task as completed
app.post('/api/maintenance/complete', async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) {
            return res.status(400).json({ error: 'Task ID is required' });
        }
        const result = await MaintenanceDB.markCompleted(id);
        if (!result.success) {
            return res.status(404).json({ error: result.error });
        }
        res.json({ message: 'Maintenance task marked completed successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to complete maintenance task: ' + err.message });
    }
});


// --- CARD STATS ENDPOINT ---

// GET: Calculate dashboard status cards values dynamically from database
app.get('/api/cards', async (req, res) => {
    try {
        const sensorList = await SensorDB.getAll();
        const unreadAlerts = await AlertDB.getUnread();

        const total = sensorList.length;
        const working = sensorList.filter(s => s.status === 'Working').length;
        const fault = sensorList.filter(s => s.status === 'Fault').length;
        const maintenance = sensorList.filter(s => s.status === 'Maintenance').length;
        
        const alertsToday = unreadAlerts.length;
        
        // Critical is defined as: Fault status + Battery Level < 80%
        const critical = sensorList.filter(s => s.status === 'Fault' && s.battery < 80).length;

        res.json({
            total,
            working,
            fault,
            maintenance,
            alertsToday,
            critical
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to calculate stats: ' + err.message });
    }
});

// --- LIVE MONITORING SIMULATOR ---

/**
 * Starts the background sensor monitoring simulator (running every 30 seconds).
 * Selects a random sensor, cycles its state, alters battery levels, and writes alert logs to SQLite.
 */
function startSensorSimulation() {
    console.log("[SIMULATOR] Live monitoring simulator initialized (running every 30 seconds)");
    
    setInterval(async () => {
        try {
            const list = await SensorDB.getAll();
            if (list.length === 0) return;

            // Pick a random sensor
            const randomIndex = Math.floor(Math.random() * list.length);
            const sensor = list[randomIndex];

            // Change status cycle: Working -> Fault -> Maintenance -> Working
            const statuses = ['Working', 'Fault', 'Maintenance'];
            const currentStatusIndex = statuses.indexOf(sensor.status);
            const nextStatusIndex = (currentStatusIndex + 1) % statuses.length;
            const newStatus = statuses[nextStatusIndex];

            const lastUpdated = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            // Random battery change
            let newBattery = sensor.battery;
            if (newStatus === 'Working') {
                newBattery = Math.min(100, sensor.battery + Math.floor(Math.random() * 5));
            } else {
                newBattery = Math.max(0, sensor.battery - Math.floor(Math.random() * 15));
            }

            // Update database values
            await SensorDB.updateStatus(sensor.id, newStatus, lastUpdated);
            await SensorDB.updateBattery(sensor.id, newBattery);

            // Log corresponding alert automatically
            let alertDesc = '';
            let severity = 'Low';

            if (newStatus === 'Fault') {
                alertDesc = `${sensor.name} experienced a critical threshold breach in ${sensor.location}.`;
                severity = 'High';
            } else if (newStatus === 'Maintenance') {
                alertDesc = `${sensor.name} transitioned to Maintenance for review in ${sensor.location}.`;
                severity = 'Medium';
            } else {
                alertDesc = `${sensor.name} in ${sensor.location} is back online and Working fine.`;
                severity = 'Low';
            }

            await AlertDB.add({
                sensorId: sensor.id,
                sensorName: `${sensor.name} (${sensor.id})`,
                description: alertDesc,
                time: lastUpdated,
                severity: severity
            });

            console.log(`[SIMULATOR] Sensor ${sensor.id} changed status from ${sensor.status} to ${newStatus}. Battery: ${newBattery}%. Alert logged.`);
        } catch (err) {
            console.error('[SIMULATOR ERROR]:', err.message);
        }
    }, 30000);
}

// --- Server Startup ---
app.listen(PORT, () => {
    console.log(`=================================================`);
    console.log(`SENSORS MONITORING DASHBOARD SERVER ACTIVE`);
    console.log(`Local Access: http://localhost:${PORT}`);
    console.log(`=================================================`);
    
    // Start the simulator
    startSensorSimulation();
});
