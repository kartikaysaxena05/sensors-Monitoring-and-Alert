const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, 'database.db');
const schemaPath = path.join(__dirname, 'schema.sql');

// Delete existing database file to start fresh
if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    console.log('Removed existing database.db');
}

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
        process.exit(1);
    }
    console.log('Connected to database.db');
});

// Read and execute schema
const schema = fs.readFileSync(schemaPath, 'utf8');

// sqlite3's db.exec executes multi-statement SQL files
db.exec(schema, (err) => {
    if (err) {
        console.error('Error running schema.sql:', err.message);
        db.close();
        process.exit(1);
    }
    console.log('Successfully initialized database structure and seeded 30 sensors!');
    
    // Quick verification query
    db.all("SELECT COUNT(*) as count FROM sensors", [], (err, rows) => {
        if (err) {
            console.error('Verification failed:', err.message);
        } else {
            console.log(`Verified: ${rows[0].count} sensors found in sensors table.`);
        }
        db.close();
    });
});
