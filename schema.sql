-- Drop existing tables if they exist
DROP TABLE IF EXISTS alerts;
DROP TABLE IF EXISTS sensors;
DROP TABLE IF EXISTS settings;

-- Create Sensors Table
CREATE TABLE sensors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Working', 'Fault', 'Maintenance')),
    battery INTEGER NOT NULL CHECK (battery >= 0 AND battery <= 100),
    last_updated TEXT NOT NULL,
    last_maintenance TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('motion', 'smoke', 'temp', 'ir', 'humidity', 'vibration', 'pressure'))
);

-- Create Alerts Table
CREATE TABLE alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sensor_id TEXT NOT NULL,
    sensor_name TEXT NOT NULL,
    description TEXT NOT NULL,
    time TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('High', 'Medium', 'Low')),
    unread INTEGER DEFAULT 1 CHECK (unread IN (0, 1)),
    FOREIGN KEY (sensor_id) REFERENCES sensors(id) ON DELETE CASCADE
);

-- Create Settings Table
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Insert Initial Settings
INSERT INTO settings (key, value) VALUES ('audio_alerts', 'true');
INSERT INTO settings (key, value) VALUES ('refresh_interval', '15');
INSERT INTO settings (key, value) VALUES ('theme_mode', 'light');

-- Insert 30 Realistic Sensors
INSERT INTO sensors (id, name, location, status, battery, last_updated, last_maintenance, type) VALUES
('S001', 'Motion Sensor', 'Gate 1', 'Working', 95, '11:40 AM', '2025-04-15', 'motion'),
('S002', 'Smoke Sensor', 'Lab', 'Fault', 78, '11:35 AM', '2025-05-02', 'smoke'),
('S003', 'Temperature Sensor', 'Server Room', 'Working', 88, '11:42 AM', '2025-04-28', 'temp'),
('S004', 'IR Sensor', 'Zone A', 'Maintenance', 65, '11:20 AM', '2025-05-01', 'ir'),
('S005', 'Humidity Sensor', 'Store Room', 'Working', 92, '11:44 AM', '2025-05-03', 'humidity'),
('S006', 'Vibration Sensor', 'Machine Room', 'Fault', 45, '11:30 AM', '2025-04-30', 'vibration'),
('S007', 'Pressure Sensor', 'Power Room', 'Working', 99, '11:15 AM', '2025-05-10', 'pressure'),
('S008', 'Smoke Sensor', 'Cafeteria', 'Working', 82, '11:00 AM', '2025-05-12', 'smoke'),
('S009', 'Motion Sensor', 'Loading Dock', 'Working', 71, '10:55 AM', '2025-03-20', 'motion'),
('S010', 'Temperature Sensor', 'Power Room', 'Working', 80, '11:22 AM', '2025-04-11', 'temp'),
('S011', 'Humidity Sensor', 'Server Room', 'Working', 87, '11:25 AM', '2025-05-05', 'humidity'),
('S012', 'IR Sensor', 'Office Lobby', 'Working', 94, '10:45 AM', '2025-04-22', 'ir'),
('S013', 'Pressure Sensor', 'Lab', 'Working', 60, '10:30 AM', '2025-04-18', 'pressure'),
('S014', 'Vibration Sensor', 'Power Room', 'Maintenance', 55, '10:15 AM', '2025-05-14', 'vibration'),
('S015', 'Motion Sensor', 'Office Lobby', 'Working', 90, '11:05 AM', '2025-05-08', 'motion'),
('S016', 'Smoke Sensor', 'Store Room', 'Working', 76, '09:45 AM', '2025-03-15', 'smoke'),
('S017', 'Temperature Sensor', 'Cafeteria', 'Working', 84, '10:50 AM', '2025-05-19', 'temp'),
('S018', 'Humidity Sensor', 'Lab', 'Working', 91, '10:58 AM', '2025-05-18', 'humidity'),
('S019', 'IR Sensor', 'Gate 2', 'Working', 79, '10:20 AM', '2025-04-05', 'ir'),
('S020', 'Pressure Sensor', 'Machine Room', 'Working', 68, '10:10 AM', '2025-04-29', 'pressure'),
('S021', 'Vibration Sensor', 'Lab', 'Working', 73, '09:30 AM', '2025-03-12', 'vibration'),
('S022', 'Motion Sensor', 'Hallway East', 'Working', 85, '11:12 AM', '2025-05-09', 'motion'),
('S023', 'Smoke Sensor', 'Server Room', 'Working', 98, '11:18 AM', '2025-05-22', 'smoke'),
('S024', 'Temperature Sensor', 'Office Lobby', 'Working', 89, '10:35 AM', '2025-04-14', 'temp'),
('S025', 'Humidity Sensor', 'Loading Dock', 'Working', 66, '09:15 AM', '2025-03-28', 'humidity'),
('S026', 'IR Sensor', 'Roof Deck', 'Working', 50, '08:45 AM', '2025-02-18', 'ir'),
('S027', 'Pressure Sensor', 'Cafeteria', 'Working', 93, '09:50 AM', '2025-04-08', 'pressure'),
('S028', 'Vibration Sensor', 'Server Room', 'Working', 81, '11:14 AM', '2025-05-15', 'vibration'),
('S029', 'Motion Sensor', 'Hallway West', 'Working', 87, '11:08 AM', '2025-05-20', 'motion'),
('S030', 'Smoke Sensor', 'Power Room', 'Fault', 29, '10:05 AM', '2025-04-02', 'smoke');

-- Insert Initial Alerts
INSERT INTO alerts (sensor_id, sensor_name, description, time, severity, unread) VALUES
('S002', 'Smoke Sensor (S002)', 'Smoke level threshold exceeded in Lab', '11:35 AM', 'High', 1),
('S006', 'Vibration Sensor (S006)', 'Abnormal vibration detected', '11:30 AM', 'High', 1),
('S004', 'IR Sensor (S004)', 'Scheduled maintenance in Zone A', '11:20 AM', 'Medium', 1),
('S003', 'Temperature Sensor (S003)', 'Temperature back to normal', '11:10 AM', 'Low', 0),
('S030', 'Smoke Sensor (S030)', 'Power Room smoke sensor failure warning', '10:05 AM', 'High', 1),
('S005', 'Humidity Sensor (S005)', 'Humidity level above normal', '11:15 AM', 'Low', 0);
