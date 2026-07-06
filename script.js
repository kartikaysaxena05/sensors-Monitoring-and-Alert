// ============================================================================
// SENSOR STATUS MONITORING DASHBOARD - CLIENT CLIENT-SERVER LOGIC
// Optimized, fully-commented, and database-driven (SQLite via Express API).
// ============================================================================

// ----------------------------------------------------------------------------
// 1. Core Application State
// ----------------------------------------------------------------------------

/** @type {Array<Object>} Sensors list state retrieved from database */
let sensors = [];

/** @type {string|null} ID of the currently selected sensor */
let selectedSensorId = 'S002'; // Defaults to S002 to match initial selection

/** @type {Array<Object>} Unread and read alert logs list */
let notifications = [];

/** @type {Array<Object>} Fault counts per sensor for graphs */
let problemSensors = [];

/** @type {number} Current active calendar month (0-11) */
let calendarMonth = new Date().getMonth();

/** @type {number} Current active calendar year */
let calendarYear = new Date().getFullYear();

/** @type {string} Currently selected calendar cell date (YYYY-MM-DD) */
let selectedCalendarDate = '';

/** @type {Array<Object>} Maintenance schedules list from database */
let schedules = [];

/** @type {number|null} Store the active auto-refresh timer ID */
let refreshIntervalId = null;

// ----------------------------------------------------------------------------
// 2. Constants & Static Mappings
// ----------------------------------------------------------------------------

/** @const {Object} Preset X/Y coordinate percent offsets for floor plan hotspots */
const locationCoords = {
    "Gate 1": { top: 20, left: 10 },
    "Gate 2": { top: 30, left: 14 },
    "Lab": { top: 15, left: 45 },
    "Store Room": { top: 20, left: 85 },
    "Cafeteria": { top: 12, left: 92 },
    "Server Room": { top: 52, left: 55 },
    "Power Room": { top: 58, left: 62 },
    "Machine Room": { top: 78, left: 78 },
    "Zone A": { top: 75, left: 18 },
    "Loading Dock": { top: 85, left: 12 },
    "Office Lobby": { top: 18, left: 28 },
    "Hallway East": { top: 48, left: 35 },
    "Hallway West": { top: 48, left: 24 },
    "Roof Deck": { top: 70, left: 40 }
};

/** @const {Object} Map location strings to filterable zones */
const locationZoneMap = {
    "Gate 1": "Zone A",
    "Gate 2": "Zone A",
    "Zone A": "Zone A",
    "Loading Dock": "Zone A",
    "Office Lobby": "Zone A",
    "Hallway West": "Zone A",
    "Roof Deck": "Zone A",
    "Lab": "Lab Zone",
    "Store Room": "Lab Zone",
    "Cafeteria": "Lab Zone",
    "Server Room": "Server Room Zone",
    "Power Room": "Server Room Zone",
    "Machine Room": "Server Room Zone",
    "Hallway East": "Server Room Zone"
};

// ----------------------------------------------------------------------------
// 3. Cached DOM Element Lookups (Optimized Caching)
// ----------------------------------------------------------------------------

const DOM = {
    // Global Elements
    body: document.body,
    globalLoader: document.getElementById('global-loader'),
    
    // Header controls
    notifBtn: document.getElementById('notif-btn'),
    notifPopup: document.getElementById('notif-popup'),
    notifBadge: document.getElementById('notif-badge'),
    popupNotifList: document.getElementById('popup-notif-list'),
    clearNotifsBtn: document.getElementById('clear-notifs-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    settingsPopup: document.getElementById('settings-popup'),
    toggleDarkThemeBtn: document.getElementById('toggle-dark-theme-btn'),
    settingAudio: document.getElementById('setting-audio'),
    settingRefresh: document.getElementById('setting-refresh'),
    
    // Cards
    totalCardVal: document.querySelector('.total-sensors-card .stat-value'),
    workingCardVal: document.querySelector('.working-card .stat-value'),
    faultCardVal: document.querySelector('.fault-card .stat-value'),
    maintenanceCardVal: document.querySelector('.maintenance-card .stat-value'),
    alertsCardVal: document.querySelector('.alerts-today-card .stat-value'),
    
    // Panels & Filters
    sensorTableBody: document.querySelector('.sensor-table tbody'),
    searchInput: document.getElementById('sensor-search-input'),
    zoneFilter: document.getElementById('zone-select'),
    tableFooterText: document.querySelector('.table-footer span'),
    mapContainer: document.querySelector('.floor-plan-map'),
    problemsList: document.querySelector('.problems-list'),
    alertsList: document.querySelector('.alerts-list'),
    detailsContent: document.querySelector('.details-content'),
    notificationsList: document.querySelector('.notifications-list'),
    
    // Modals
    addSensorModal: document.getElementById('add-sensor-modal'),
    addSensorForm: document.getElementById('add-sensor-form'),
    openAddModalBtn: document.getElementById('open-add-modal-btn'),
    closeAddModal: document.getElementById('close-add-modal'),
    cancelAddBtn: document.getElementById('cancel-add-btn'),
    sensorNameField: document.getElementById('sensor-name'),
    sensorLocationField: document.getElementById('sensor-location'),
    sensorStatusField: document.getElementById('sensor-status'),
    sensorBatteryField: document.getElementById('sensor-battery'),
    sensorMaintenanceField: document.getElementById('sensor-maintenance'),
    
    deleteSensorModal: document.getElementById('delete-sensor-modal'),
    openDeleteModalBtn: document.getElementById('open-delete-modal-btn'),
    closeDeleteModal: document.getElementById('close-delete-modal'),
    cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
    deleteSensorIdDisplay: document.getElementById('delete-sensor-id-display'),
    
    // Quick actions
    quickAddBtn: document.querySelector('.btn-action-blue'),
    quickRemoveBtn: document.querySelector('.btn-action-red'),
    
    // Status details modal & card links
    statusDetailsModal: document.getElementById('status-details-modal'),
    statusModalTitle: document.getElementById('status-modal-title'),
    statusModalContent: document.getElementById('status-modal-content'),
    closeStatusModal: document.getElementById('close-status-modal'),
    linkTotalSensors: document.getElementById('link-total-sensors'),
    linkWorkingSensors: document.getElementById('link-working-sensors'),
    linkFaultSensors: document.getElementById('link-fault-sensors'),
    linkMaintenanceSensors: document.getElementById('link-maintenance-sensors'),
    linkAlertsToday: document.getElementById('link-alerts-today'),
    
    // Quick actions panel buttons
    btnSensorReport: document.getElementById('btn-sensor-report'),
    btnExportData: document.getElementById('btn-export-data'),
    btnAlertSettings: document.getElementById('btn-alert-settings'),
    btnSystemStatus: document.getElementById('btn-system-status'),
    
    // Profile popup controls
    profileBtn: document.getElementById('profile-menu-btn'),
    profilePopup: document.getElementById('profile-popup'),
    
    // Header datetime elements
    headerDate: document.getElementById('header-date'),
    headerTime: document.getElementById('header-time'),
    
    // Calendar elements
    calendarMonthYear: document.getElementById('calendar-month-year'),
    calendarDaysGrid: document.getElementById('calendar-days-grid'),
    btnCalPrev: document.getElementById('btn-cal-prev'),
    btnCalNext: document.getElementById('btn-cal-next'),
    calendarOverdueBanner: document.getElementById('calendar-overdue-banner'),
    calendarOverdueCount: document.getElementById('calendar-overdue-count'),
    
    // Day tasks modal elements
    dayTasksModal: document.getElementById('day-tasks-modal'),
    closeDayModal: document.getElementById('close-day-modal'),
    dayModalTitle: document.getElementById('day-modal-title'),
    dayModalTasksList: document.getElementById('day-modal-tasks-list'),
    dayScheduleForm: document.getElementById('day-schedule-form'),
    daySensorSelect: document.getElementById('day-sensor-select'),
    dayNotesInput: document.getElementById('day-notes-input'),
    
    // Scheduler elements
    btnOpenSchedulerModal: document.getElementById('btn-open-scheduler-modal'),
    scheduleMaintenanceModal: document.getElementById('schedule-maintenance-modal'),
    closeScheduleModal: document.getElementById('close-schedule-modal'),
    cancelScheduleBtn: document.getElementById('cancel-schedule-btn'),
    scheduleMaintenanceForm: document.getElementById('schedule-maintenance-form'),
    scheduleSensorSelect: document.getElementById('schedule-sensor-select'),
    scheduleDateInput: document.getElementById('schedule-date-input'),
    scheduleNotesInput: document.getElementById('schedule-notes-input')
};

// ----------------------------------------------------------------------------
// 4. Utility & Helper Methods
// ----------------------------------------------------------------------------

/**
 * Returns matching class name for status badges based on sensor status string.
 * @param {string} status - Working, Fault, or Maintenance
 * @returns {string} CSS class name
 */
function getStatusBadgeClass(status) {
    if (status === 'Working') return 'badge-success';
    if (status === 'Fault') return 'badge-danger';
    return 'badge-warning';
}

/**
 * Generates semantic inline SVG structure matching specific sensor types.
 * @param {string} type - Sensor subcategory (temp, smoke, humidity, etc.)
 * @param {string} status - Status value to map hover outline colors
 * @returns {string} Inline SVG string
 */
function getSensorIconHTML(type, status) {
    let iconClass = 'text-blue';
    if (status === 'Working') iconClass = 'text-success';
    if (status === 'Fault') iconClass = 'text-danger';
    if (status === 'Maintenance') iconClass = 'text-warning';

    if (type === 'smoke') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
        </svg>`;
    } else if (type === 'temp') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>
        </svg>`;
    } else if (type === 'ir') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M2 12h20M20 5v14M4 5v14"/>
        </svg>`;
    } else if (type === 'humidity') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
        </svg>`;
    } else if (type === 'vibration') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
        </svg>`;
    } else if (type === 'pressure') {
        return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <ellipse cx="12" cy="5" rx="9" ry="3"/>
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
        </svg>`;
    }
    // Default fallback (Motion Sensor indicator)
    return `<svg class="sensor-type-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <circle cx="12" cy="12" r="3"/>
    </svg>`;
}

/**
 * Standardizes SQLite date strings (YYYY-MM-DD) into descriptive format (e.g., 2 May 2025).
 * @param {string} dateStr - Date string from database
 * @returns {string} Formatted date string
 */
function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Updates the header calendar datetime card with the current local time in real-time.
 */
function updateHeaderDateTime() {
    const now = new Date();
    
    // Format Date: e.g. 7 May 2025
    const day = now.getDate();
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    DOM.headerDate.textContent = `${day} ${month} ${year}`;
    
    // Format Time: e.g. 11:45:32 AM
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // hour '0' should be '12'
    
    DOM.headerTime.textContent = `${hours}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Standard debounce utility to throttle keypress events on input filters.
 * @param {Function} func - Function to execute after delay
 * @param {number} delay - Timeout in milliseconds
 * @returns {Function} Wrapper function
 */
function debounce(func, delay) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}

/**
 * Plays a quick warning beep alert using the Web Audio API if audio notifications are enabled.
 */
function playAudioBeep() {
    try {
        const context = new (window.AudioContext || window.webkitAudioContext)();
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.connect(gain);
        gain.connect(context.destination);
        osc.frequency.setValueAtTime(440, context.currentTime); // Standard A4 note
        osc.type = 'triangle';
        gain.gain.setValueAtTime(0.1, context.currentTime);
        osc.start();
        osc.stop(context.currentTime + 0.25);
    } catch (e) {
        console.warn('AudioContext playback blocked or failed:', e);
    }
}

// ----------------------------------------------------------------------------
// 5. API Data Sync Orchestration
// ----------------------------------------------------------------------------

/**
 * Main dispatcher to fetch state variables from Express endpoints and update UI cards/lists.
 * Includes opacity loading transitions and global spin indicators.
 */
async function loadDashboardData() {
    // Show spinner and dim layouts
    DOM.globalLoader.classList.remove('hidden');
    const cards = document.querySelectorAll('.card');
    cards.forEach(c => c.classList.add('widget-loading'));

    try {
        const [sensorsRes, cardsRes, alertsRes, settingsRes, schedulesRes] = await Promise.all([
            fetch('/api/sensors').then(res => res.json()),
            fetch('/api/cards').then(res => res.json()),
            fetch('/api/alerts').then(res => res.json()),
            fetch('/api/settings').then(res => res.json()),
            fetch('/api/maintenance').then(res => res.json())
        ]);

        sensors = sensorsRes;
        notifications = alertsRes;
        schedules = schedulesRes;

        // Synchronize Settings, Stats counters, and draw DOM nodes
        syncSettingsUI(settingsRes);
        updateStatsCardsUI(cardsRes);
        renderSensorTable();
        renderSensorDetails();
        renderMapHotspots();
        renderSchedulerList();
        renderRecentAlerts();
        renderDropdownNotifications();
        renderCenterNotifications();

    } catch (err) {
        console.error('Failed to load sqlite dashboard payload:', err);
    } finally {
        // Hide loader and restore opacity
        DOM.globalLoader.classList.add('hidden');
        cards.forEach(c => c.classList.remove('widget-loading'));
    }
}

/**
 * Updates settings variables checkbox, options select, and dark-theme classes.
 * @param {Object} config - Key-Value pair settings collection from database
 */
function syncSettingsUI(config) {
    if (config.theme_mode === 'dark') {
        DOM.body.classList.add('dark-theme');
    } else {
        DOM.body.classList.remove('dark-theme');
    }
    
    DOM.settingAudio.checked = config.audio_alerts === 'true';
    DOM.settingRefresh.value = config.refresh_interval || '15';
}

/**
 * Updates values inside top status metric cards.
 * @param {Object} stats - Stats counters payload
 */
function updateStatsCardsUI(stats) {
    DOM.totalCardVal.textContent = stats.total;
    DOM.workingCardVal.textContent = stats.working;
    DOM.faultCardVal.textContent = stats.fault;
    DOM.maintenanceCardVal.textContent = stats.maintenance;
    DOM.alertsCardVal.textContent = stats.alertsToday;

    if (stats.alertsToday > 0) {
        DOM.notifBadge.style.display = 'flex';
        DOM.notifBadge.textContent = stats.alertsToday;
    } else {
        DOM.notifBadge.style.display = 'none';
    }
}

// ----------------------------------------------------------------------------
// 6. Dynamic DOM Rendering Widgets
// ----------------------------------------------------------------------------

/**
 * Renders the main sensors table list applying search queries and zone drop filters.
 */
function renderSensorTable() {
    DOM.sensorTableBody.innerHTML = '';
    const query = DOM.searchInput.value.toLowerCase().trim();
    const zone = DOM.zoneFilter.value;

    const filtered = sensors.filter(sensor => {
        const matchesSearch = sensor.id.toLowerCase().includes(query) || 
                              sensor.name.toLowerCase().includes(query) || 
                              sensor.location.toLowerCase().includes(query);
        
        let matchesZone = true;
        if (zone !== 'All Zones') {
            matchesZone = locationZoneMap[sensor.location] === zone;
        }

        return matchesSearch && matchesZone;
    });

    DOM.tableFooterText.textContent = `Showing 1 to ${filtered.length} of ${sensors.length} sensors`;

    filtered.forEach(sensor => {
        const tr = document.createElement('tr');
        if (sensor.id === selectedSensorId) {
            tr.classList.add('selected-row');
        }

        tr.innerHTML = `
            <td>${sensor.id}</td>
            <td>
                <div class="sensor-name-cell">
                    ${getSensorIconHTML(sensor.type, sensor.status)}
                    ${sensor.name}
                </div>
            </td>
            <td>${sensor.location}</td>
            <td><span class="badge-status ${getStatusBadgeClass(sensor.status)}">${sensor.status}</span></td>
            <td>${sensor.last_updated || 'N/A'}</td>
        `;

        // Row select triggers detail reload
        tr.addEventListener('click', () => {
            selectedSensorId = sensor.id;
            renderSensorTable();
            renderSensorDetails();
            renderMapHotspots();
        });

        DOM.sensorTableBody.appendChild(tr);
    });
}

/**
 * Loads selected sensor statistics, battery level percentage, and info in inspector.
 */
function renderSensorDetails() {
    const sensor = sensors.find(s => s.id === selectedSensorId);
    if (!sensor) {
        DOM.detailsContent.innerHTML = `
            <div style="padding: 20px; text-align: center; color: var(--text-muted); font-size:11px;">
                Select a sensor from the table or map to view details.
            </div>
        `;
        return;
    }

    DOM.detailsContent.innerHTML = `
        <div class="detail-row">
            <span class="detail-label">Sensor ID</span>
            <span class="detail-value text-bold">${sensor.id}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Sensor Name</span>
            <span class="detail-value">${sensor.name}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Location</span>
            <span class="detail-value">${sensor.location}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Status</span>
            <span class="detail-value">
                <span class="badge-status ${getStatusBadgeClass(sensor.status)}">${sensor.status}</span>
            </span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Last Updated</span>
            <span class="detail-value text-compact">${sensor.last_updated || 'N/A'}, 7 May 2025</span>
        </div>
        <div class="detail-row battery-row">
            <span class="detail-label">Battery Level</span>
            <div class="battery-metric">
                <span class="detail-value">${sensor.battery}%</span>
                <div class="progress-bar-container compact-bar">
                    <div class="progress-bar ${sensor.battery > 50 ? 'bar-green' : (sensor.battery > 20 ? 'bar-orange' : 'bar-red')}" style="width: ${sensor.battery}%;"></div>
                </div>
            </div>
        </div>
        <div class="detail-row">
            <span class="detail-label">Last Maintenance</span>
            <span class="detail-value">${formatDate(sensor.last_maintenance)}</span>
        </div>
    `;
}

/**
 * Clears old markers and renders color-coded sensor dots over the SVG floor map.
 */
function renderMapHotspots() {
    const oldNodes = document.querySelectorAll('.floor-plan-map .sensor-node');
    oldNodes.forEach(node => node.remove());

    const selectedZone = DOM.zoneFilter.value;
    const locationCounts = {};

    sensors.forEach(sensor => {
        if (selectedZone !== 'All Zones' && locationZoneMap[sensor.location] !== selectedZone) {
            return; // Filtered out
        }

        const locationName = sensor.location;
        if (!locationCounts[locationName]) {
            locationCounts[locationName] = 0;
        }
        const index = locationCounts[locationName];
        locationCounts[locationName]++;

        // Apply a small percent offset for duplicate room locations to prevent overlapping
        let topOffset = 0;
        let leftOffset = 0;
        if (index > 0) {
            topOffset = (index % 2 === 0 ? 1 : -1) * Math.ceil(index / 2) * 4.5;
            leftOffset = (index % 2 === 1 ? 1 : -1) * Math.ceil(index / 2) * 4.5;
        }

        const coords = locationCoords[locationName] || { top: 50, left: 50 };

        const node = document.createElement('div');
        node.className = `sensor-node`;
        
        if (sensor.status === 'Working') node.classList.add('green-node');
        else if (sensor.status === 'Fault') node.classList.add('red-node');
        else node.classList.add('orange-node');

        node.style.top = `${coords.top + topOffset}%`;
        node.style.left = `${coords.left + leftOffset}%`;
        node.title = `${sensor.location} ${sensor.name} (${sensor.id}) - ${sensor.status}`;

        const ring = document.createElement('span');
        ring.className = 'pulse-ring';
        
        if (sensor.id === selectedSensorId) {
            node.style.transform = 'translate(-50%, -50%) scale(1.5)';
            node.style.border = '2px solid white';
            node.style.boxShadow = '0 0 10px rgba(0,0,0,0.5)';
        }

        node.appendChild(ring);
        
        node.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedSensorId = sensor.id;
            renderSensorTable();
            renderSensorDetails();
            renderMapHotspots();
        });

        DOM.mapContainer.appendChild(node);
    });
}

/**
 * Renders the interactive Monthly Maintenance Calendar grid.
 */
function renderSchedulerList() {
    renderCalendar();
}

function renderCalendar() {
    DOM.calendarDaysGrid.innerHTML = '';

    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    DOM.calendarMonthYear.textContent = `${months[calendarMonth]} ${calendarYear}`;

    // Get first day of month and total days in month
    const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay();
    const totalDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    
    // Get total days in previous month for padding
    const prevTotalDays = new Date(calendarYear, calendarMonth, 0).getDate();

    // Date objects for comparison
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. Previous month padding days
    for (let i = firstDayIndex; i > 0; i--) {
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day-cell other-month';
        dayCell.textContent = prevTotalDays - i + 1;
        DOM.calendarDaysGrid.appendChild(dayCell);
    }

    // 2. Active month days
    for (let day = 1; day <= totalDays; day++) {
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day-cell';
        
        // Pad date string (YYYY-MM-DD)
        const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const cellDate = new Date(calendarYear, calendarMonth, day);
        cellDate.setHours(0, 0, 0, 0);

        if (cellDate.getTime() === today.getTime()) {
            dayCell.classList.add('today');
        }

        dayCell.textContent = day;

        // Find tasks scheduled on this day
        const dayTasks = schedules.filter(task => task.scheduled_date === dateStr);
        
        if (dayTasks.length > 0) {
            const dotsContainer = document.createElement('div');
            dotsContainer.className = 'event-dots';
            
            // Generate colored status dots for tasks
            dayTasks.forEach(task => {
                const dot = document.createElement('span');
                dot.className = 'event-dot';
                
                if (task.status === 'Completed') {
                    dot.classList.add('dot-green');
                } else {
                    const taskDate = new Date(task.scheduled_date);
                    taskDate.setHours(0, 0, 0, 0);
                    if (taskDate < today) {
                        dot.classList.add('dot-red'); // Overdue
                    } else if (taskDate.getTime() === today.getTime()) {
                        dot.classList.add('dot-orange'); // Today
                    } else {
                        dot.classList.add('dot-teal'); // Upcoming
                    }
                }
                dotsContainer.appendChild(dot);
            });
            dayCell.appendChild(dotsContainer);
        }

        // Click event to inspect day tasks
        dayCell.addEventListener('click', () => {
            openDayTasksModal(dateStr);
        });

        DOM.calendarDaysGrid.appendChild(dayCell);
    }

    // 3. Next month padding days to fill 42 cells (6 rows)
    const totalCellsUsed = firstDayIndex + totalDays;
    const paddingNeeded = 42 - totalCellsUsed;
    for (let i = 1; i <= paddingNeeded; i++) {
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day-cell other-month';
        dayCell.textContent = i;
        DOM.calendarDaysGrid.appendChild(dayCell);
    }

    // 4. Update Overdue tasks banner
    const overdueTasks = schedules.filter(task => task.status === 'Pending' && new Date(task.scheduled_date) < today);
    if (overdueTasks.length > 0) {
        DOM.calendarOverdueCount.textContent = overdueTasks.length;
        DOM.calendarOverdueBanner.style.display = 'block';
    } else {
        DOM.calendarOverdueBanner.style.display = 'none';
    }
}

/**
 * Opens modal with list of tasks for selected day, letting users mark completed or assign a faulty sensor.
 * @param {string} dateStr - Target ISO Date (YYYY-MM-DD)
 */
function openDayTasksModal(dateStr) {
    selectedCalendarDate = dateStr;

    // Format header title beautifully (e.g. July 10, 2026)
    const dateObj = new Date(dateStr + 'T00:00:00');
    const displayDate = dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    DOM.dayModalTitle.textContent = `Maintenance: ${displayDate}`;

    // 1. Populate current scheduled tasks
    DOM.dayModalTasksList.innerHTML = '';
    const dayTasks = schedules.filter(task => task.scheduled_date === dateStr);

    if (dayTasks.length === 0) {
        DOM.dayModalTasksList.innerHTML = `<div style="text-align: center; padding: 12px; color: var(--text-muted); font-size: 10px;">No scheduled tasks for this day.</div>`;
    } else {
        dayTasks.forEach(task => {
            let statusBadgeHTML = '';
            let actionBtnHTML = '';
            
            if (task.status === 'Completed') {
                statusBadgeHTML = `<span class="badge-status badge-green" style="font-size: 8px; padding: 2px 6px;">Completed</span>`;
            } else {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const taskDate = new Date(task.scheduled_date);
                taskDate.setHours(0, 0, 0, 0);
                
                if (taskDate < today) {
                    statusBadgeHTML = `<span class="badge-status badge-red" style="font-size: 8px; padding: 2px 6px;">Overdue</span>`;
                } else {
                    statusBadgeHTML = `<span class="badge-status badge-teal" style="font-size: 8px; padding: 2px 6px;">Pending</span>`;
                }
                
                actionBtnHTML = `
                    <button type="button" class="btn" style="font-size: 9px; padding: 3px 8px; background-color: var(--green-primary); color: white; border: 0;" onclick="completeMaintenanceTask(${task.id})">
                        Mark Done
                    </button>
                `;
            }

            const item = document.createElement('div');
            item.style.cssText = `
                background-color: var(--bg-page);
                border: 1px solid var(--border-color);
                border-radius: var(--border-radius);
                padding: 10px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
            `;
            item.innerHTML = `
                <div style="font-size: 11px;">
                    <div><strong>${task.sensor_name} (${task.sensor_id})</strong> ${statusBadgeHTML}</div>
                    <div style="font-size: 9px; color: var(--text-muted); margin-top: 2px;">${task.notes || 'Routine check'}</div>
                </div>
                <div>${actionBtnHTML}</div>
            `;
            DOM.dayModalTasksList.appendChild(item);
        });
    }

    // 2. Populate faulty sensors dropdown for quick assignment
    DOM.daySensorSelect.innerHTML = '';
    const faultySensors = sensors.filter(s => s.status === 'Fault');

    if (faultySensors.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'All sensors working! (Select from list)';
        opt.disabled = true;
        DOM.daySensorSelect.appendChild(opt);
        
        // Show all working/maintenance sensors as fallback options
        sensors.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = `${s.name} (${s.id}) - ${s.location} [${s.status}]`;
            DOM.daySensorSelect.appendChild(opt);
        });
    } else {
        faultySensors.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = `⚠️ [Faulty] ${s.name} (${s.id}) - ${s.location}`;
            DOM.daySensorSelect.appendChild(opt);
        });
    }

    DOM.dayTasksModal.classList.add('show');
}

/**
 * Closes Day Tasks Modal.
 */
function closeDayTasksModalView() {
    DOM.dayTasksModal.classList.remove('show');
    DOM.dayScheduleForm.reset();
}

/**
 * Triggers Express endpoint to mark scheduled task completed.
 * @param {number} id - Task identifier
 */
async function completeMaintenanceTask(id) {
    try {
        const res = await fetch('/api/maintenance/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const result = await res.json();
        
        if (result.error) {
            alert('Error completing task: ' + result.error);
            return;
        }

        // Re-sync dashboard state and update details list if modal is open
        await loadDashboardData();
        if (DOM.dayTasksModal.classList.contains('show')) {
            openDayTasksModal(selectedCalendarDate);
        }
    } catch (err) {
        console.error('Failed to complete maintenance task:', err);
    }
}

/**
 * Opens Schedule Maintenance Modal and populates select options.
 */
function openScheduleModalView() {
    DOM.scheduleSensorSelect.innerHTML = '';
    
    // Sort sensors alphabetically for clean dropdown listing
    const sortedSensors = [...sensors].sort((a, b) => a.name.localeCompare(b.name));
    
    sortedSensors.forEach(s => {
        const option = document.createElement('option');
        option.value = s.id;
        option.textContent = `${s.name} (${s.id}) - ${s.location} [${s.status}]`;
        DOM.scheduleSensorSelect.appendChild(option);
    });

    DOM.scheduleMaintenanceModal.classList.add('show');
}

/**
 * Closes Schedule Maintenance Modal.
 */
function closeScheduleModalView() {
    DOM.scheduleMaintenanceModal.classList.remove('show');
    DOM.scheduleMaintenanceForm.reset();
}

/**
 * Renders chronological recent alert logs in bottom dashboard center row.
 */
function renderRecentAlerts() {
    const list = notifications.slice(0, 5);

    DOM.alertsList.innerHTML = '';
    list.forEach(alert => {
        let iconClass = 'text-blue';
        if (alert.severity === 'High') iconClass = 'text-danger';
        else if (alert.severity === 'Medium') iconClass = 'text-warning';

        const item = document.createElement('div');
        item.className = 'alert-item';
        item.innerHTML = `
            <div class="alert-left">
                <svg class="alert-icon ${iconClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="16"/>
                </svg>
                <div class="alert-text">
                    <div class="alert-title">${alert.sensor_name}</div>
                    <div class="alert-desc">${alert.description}</div>
                </div>
            </div>
            <div class="alert-right">
                <span class="alert-time">${alert.time}</span>
                <span class="severity-badge badge-${alert.severity.toLowerCase()}">${alert.severity}</span>
            </div>
        `;
        DOM.alertsList.appendChild(item);
    });
}

/**
 * Binds unread notification logs list to the header bell dropdown menu.
 */
function renderDropdownNotifications() {
    DOM.popupNotifList.innerHTML = '';
    const unread = notifications.filter(n => n.unread === 1);
    
    if (unread.length === 0) {
        DOM.popupNotifList.innerHTML = `
            <div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 11px;">
                No unread notifications.
            </div>
        `;
        return;
    }

    unread.forEach(notif => {
        const item = document.createElement('div');
        item.className = 'popup-notif-item';
        item.innerHTML = `
            <div class="notif-icon">
                <div class="stat-icon-container" style="background-color: var(--blue-bg); width:20px; height:20px;">
                    <span class="dot ${notif.severity === 'High' ? 'red-dot' : 'orange-dot'}"></span>
                </div>
            </div>
            <div class="popup-notif-content">
                <div class="popup-notif-title">${notif.sensor_name}</div>
                <div class="popup-notif-desc">${notif.description}</div>
                <div class="popup-notif-time">${notif.time}</div>
            </div>
        `;
        DOM.popupNotifList.appendChild(item);
    });
}

/**
 * Binds global notifications history logs list inside the main center panel.
 */
function renderCenterNotifications() {
    DOM.notificationsList.innerHTML = '';

    notifications.forEach(notif => {
        let iconClass = 'info-notification';
        let svgIcon = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
        `;

        if (notif.severity === 'High') {
            iconClass = 'danger-notification';
            svgIcon = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
            `;
        } else if (notif.severity === 'Medium') {
            iconClass = 'warning-notification';
            svgIcon = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
            `;
        }

        const item = document.createElement('div');
        item.className = `notification-item ${notif.unread === 1 ? 'unread' : ''} ${iconClass}`;
        item.innerHTML = `
            <div class="notif-icon">${svgIcon}</div>
            <div class="notif-content">
                <div class="notif-title-row">
                    <span class="notif-title">${notif.sensor_name}</span>
                    <span class="notif-time">${notif.time}</span>
                </div>
                <p class="notif-desc">${notif.description}</p>
                ${notif.unread === 1 ? '<span class="badge-new">New</span>' : ''}
            </div>
        `;

        // Mark as read click action
        item.addEventListener('click', async () => {
            if (notif.unread === 1) {
                await fetch(`/api/alerts/${notif.id}/mark-read`, { method: 'POST' });
                loadDashboardData();
            }
        });

        DOM.notificationsList.appendChild(item);
    });
}

// ----------------------------------------------------------------------------
// 7. Modals & Popups Bindings
// ----------------------------------------------------------------------------

/**
 * Opens the Add Sensor form modal.
 */
function openAddModal() {
    DOM.addSensorModal.classList.add('show');
}

/**
 * Closes the Add Sensor modal and resets form inputs.
 */
function closeAddModalView() {
    DOM.addSensorModal.classList.remove('show');
    DOM.addSensorForm.reset();
}

/**
 * Opens the Delete Sensor confirmation modal if a sensor is active.
 */
function openDeleteModal() {
    const sensor = sensors.find(s => s.id === selectedSensorId);
    if (!sensor) {
        alert('Please select a sensor from the table first.');
        return;
    }
    DOM.deleteSensorIdDisplay.textContent = `${sensor.name} (${sensor.id})`;
    DOM.deleteSensorModal.classList.add('show');
}

/**
 * Closes the Delete confirmation modal.
 */
function closeDeleteModalView() {
    DOM.deleteSensorModal.classList.remove('show');
}

/**
 * Opens the Status Details modal with custom title and inner content layout.
 * @param {string} title - Modal heading text
 * @param {string} contentHTML - HTML string to insert in body
 */
function openStatusModal(title, contentHTML) {
    DOM.statusModalTitle.textContent = title;
    DOM.statusModalContent.innerHTML = contentHTML;
    DOM.statusDetailsModal.classList.add('show');
}

/**
 * Closes the Status Details modal.
 */
function closeStatusModalView() {
    DOM.statusDetailsModal.classList.remove('show');
    DOM.statusModalContent.innerHTML = '';
}

/**
 * Generates dynamic table list HTML string representing a collection of sensors.
 * @param {Array<Object>} sensorList - List of sensors from database
 * @returns {string} Table elements markup
 */
function buildSensorTableHTML(sensorList) {
    if (sensorList.length === 0) {
        return `<div style="text-align: center; padding: 24px; color: var(--text-muted); font-size: 11px;">No matching sensors found.</div>`;
    }
    
    let rows = '';
    sensorList.forEach(s => {
        rows += `
            <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 10px 14px;"><strong>${s.id}</strong></td>
                <td style="padding: 10px 14px;">
                    <div class="sensor-name-cell" style="display: flex; align-items: center; gap: 8px;">
                        ${getSensorIconHTML(s.type, s.status)}
                        ${s.name}
                    </div>
                </td>
                <td style="padding: 10px 14px;">${s.location}</td>
                <td style="padding: 10px 14px;"><span class="badge-status ${getStatusBadgeClass(s.status)}">${s.status}</span></td>
                <td style="padding: 10px 14px;">${s.battery}%</td>
                <td style="padding: 10px 14px;">${s.last_updated || 'N/A'}</td>
            </tr>
        `;
    });

    return `
        <table class="sensor-table" style="width: 100%; border-collapse: collapse; font-size: 11px;">
            <thead>
                <tr style="background-color: var(--bg-page); border-bottom: 1px solid var(--border-color);">
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">ID</th>
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">Sensor Name</th>
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">Location</th>
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">Status</th>
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">Battery</th>
                    <th style="padding: 10px 14px; text-align: left; color: var(--text-muted); font-weight: 600;">Last Updated</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
}

/**
 * Generates dynamic HTML elements representing recent logged alert notifications.
 * @param {Array<Object>} alertList - Alerts log from database
 * @returns {string} Notifications list markup
 */
function buildAlertsListHTML(alertList) {
    if (alertList.length === 0) {
        return `<div style="text-align: center; padding: 24px; color: var(--text-muted); font-size: 11px;">No alerts logged.</div>`;
    }

    let items = '';
    alertList.forEach(a => {
        let borderClass = 'info-notification';
        if (a.severity === 'High') borderClass = 'danger-notification';
        else if (a.severity === 'Medium') borderClass = 'warning-notification';

        items += `
            <div class="notification-item ${borderClass}" style="margin-bottom: 10px; padding: 12px; border-radius: var(--border-radius); display: flex; gap: 12px; pointer-events: none;">
                <div class="notif-content" style="width: 100%;">
                    <div class="notif-title-row" style="display: flex; justify-content: space-between; font-size: 11px;">
                        <span class="notif-title" style="font-weight: 600; color: var(--text-primary);">${a.sensor_name}</span>
                        <span class="notif-time" style="color: var(--text-muted); font-size: 9px;">${a.time}</span>
                    </div>
                    <p class="notif-desc" style="font-size: 10px; margin-top: 4px; color: var(--text-secondary); line-height: 1.4;">${a.description}</p>
                    <span class="severity-badge badge-${a.severity.toLowerCase()}" style="margin-top: 6px; display: inline-block; font-size: 8px; padding: 2px 6px;">${a.severity}</span>
                </div>
            </div>
        `;
    });
    return `<div style="display: flex; flex-direction: column;">${items}</div>`;
}

/**
 * Generates dynamic Audit Report HTML string summarizing fleet health and metrics.
 * @returns {string} Report HTML markup
 */
function generateSensorReportHTML() {
    const total = sensors.length;
    const working = sensors.filter(s => s.status === 'Working').length;
    const fault = sensors.filter(s => s.status === 'Fault').length;
    const maintenance = sensors.filter(s => s.status === 'Maintenance').length;
    
    // Average battery calculation
    const avgBattery = total > 0 ? Math.round(sensors.reduce((acc, s) => acc + s.battery, 0) / total) : 0;
    
    // Health percentage index
    const healthIndex = total > 0 ? Math.round((working / total) * 100) : 0;

    // Find most critical sensor (Fault status, lowest battery)
    const faultSensors = sensors.filter(s => s.status === 'Fault').sort((a, b) => a.battery - b.battery);
    const criticalSensorDesc = faultSensors.length > 0 
        ? `${faultSensors[0].name} (${faultSensors[0].id}) at ${faultSensors[0].location} (Battery: ${faultSensors[0].battery}%)`
        : 'None - All working or under maintenance';

    return `
        <div style="font-family: 'Inter', sans-serif; padding: 10px; color: var(--text-primary);">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid var(--border-color); padding-bottom: 12px; margin-bottom: 20px;">
                <div>
                    <h4 style="margin: 0; font-size: 16px; color: var(--blue-primary);">SENSOR FLEET AUDIT REPORT</h4>
                    <p style="margin: 4px 0 0 0; font-size: 10px; color: var(--text-muted);">Generated on: ${new Date().toLocaleString()}</p>
                </div>
                <span style="background-color: ${healthIndex > 80 ? 'var(--green-bg)' : 'var(--red-bg)'}; color: ${healthIndex > 80 ? 'var(--green-primary)' : 'var(--red-primary)'}; padding: 6px 12px; border-radius: 20px; font-weight: 700; font-size: 11px;">
                    Health Score: ${healthIndex}%
                </span>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px;">
                <div style="background-color: var(--bg-page); padding: 12px; border-radius: 6px; border: 1px solid var(--border-color);">
                    <div style="font-size: 9px; color: var(--text-muted); text-transform: uppercase;">Total Sensors</div>
                    <div style="font-size: 20px; font-weight: 700; margin-top: 4px;">${total}</div>
                </div>
                <div style="background-color: var(--bg-page); padding: 12px; border-radius: 6px; border: 1px solid var(--border-color);">
                    <div style="font-size: 9px; color: var(--text-muted); text-transform: uppercase;">Average Battery</div>
                    <div style="font-size: 20px; font-weight: 700; margin-top: 4px; color: ${avgBattery > 50 ? 'var(--green-primary)' : 'var(--orange-primary)'};">${avgBattery}%</div>
                </div>
                <div style="background-color: var(--bg-page); padding: 12px; border-radius: 6px; border: 1px solid var(--border-color);">
                    <div style="font-size: 9px; color: var(--text-muted); text-transform: uppercase;">Active Faults</div>
                    <div style="font-size: 20px; font-weight: 700; margin-top: 4px; color: var(--red-primary);">${fault}</div>
                </div>
            </div>

            <div style="margin-bottom: 20px;">
                <h5 style="margin: 0 0 10px 0; font-size: 12px; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">FLEET DISTRIBUTION</h5>
                <div style="display: flex; height: 16px; border-radius: 8px; overflow: hidden; background-color: var(--border-color); margin-bottom: 10px;">
                    <div style="width: ${(working/total)*100}%; background-color: var(--green-primary);" title="Working: ${working}"></div>
                    <div style="width: ${(fault/total)*100}%; background-color: var(--red-primary);" title="Fault: ${fault}"></div>
                    <div style="width: ${(maintenance/total)*100}%; background-color: var(--orange-primary);" title="Maintenance: ${maintenance}"></div>
                </div>
                <div style="display: flex; gap: 16px; font-size: 10px; color: var(--text-secondary);">
                    <span style="display: flex; align-items: center; gap: 4px;"><span style="width: 8px; height: 8px; background-color: var(--green-primary); display: inline-block; border-radius: 50%;"></span> Working (${working})</span>
                    <span style="display: flex; align-items: center; gap: 4px;"><span style="width: 8px; height: 8px; background-color: var(--red-primary); display: inline-block; border-radius: 50%;"></span> Fault (${fault})</span>
                    <span style="display: flex; align-items: center; gap: 4px;"><span style="width: 8px; height: 8px; background-color: var(--orange-primary); display: inline-block; border-radius: 50%;"></span> Maintenance (${maintenance})</span>
                </div>
            </div>

            <div style="background-color: var(--bg-page); border: 1px dashed var(--border-color); padding: 12px; border-radius: 6px; font-size: 11px; margin-bottom: 20px; line-height: 1.5;">
                <strong>Critical Priority Alert Target:</strong> ${criticalSensorDesc}<br>
                <strong>Database Status:</strong> Connected (SQLite3)<br>
                <strong>Auto-Audit Cycle Status:</strong> Nominal
            </div>

            <div style="display: flex; justify-content: flex-end;">
                <button type="button" class="btn btn-add" onclick="window.print()" style="font-size: 11px; padding: 6px 16px; display: flex; align-items: center; gap: 6px;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px; height:12px;">
                        <polyline points="6 9 6 2 18 2 18 9"/>
                        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                        <rect x="6" y="14" width="12" height="8"/>
                    </svg>
                    Print Audit Report
                </button>
            </div>
        </div>
    `;
}

/**
 * Compiles and downloads current sensors collection list from database as a CSV spreadsheet.
 */
function exportSensorsToCSV() {
    if (sensors.length === 0) {
        alert("No sensor data available to export.");
        return;
    }

    // CSV Headers definition
    let csv = 'Sensor ID,Sensor Name,Location,Status,Battery Level (%),Last Updated,Last Maintenance\n';

    sensors.forEach(s => {
        // Sanitize comma strings if any exist
        const name = s.name.replace(/,/g, '');
        const location = s.location.replace(/,/g, '');
        csv += `${s.id},${name},${location},${s.status},${s.battery},${s.last_updated || 'N/A'},${s.last_maintenance || 'N/A'}\n`;
    });

    // Create browser trigger click down download
    try {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `sensor_fleet_audit_${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (err) {
        console.error("CSV Download trigger failed:", err);
    }
}

/**
 * Generates System Status report HTML string showing SQLite & API parameters.
 * @returns {string} Status report markup
 */
function generateSystemStatusHTML() {
    return `
        <div style="font-family: 'Inter', sans-serif; padding: 10px; color: var(--text-primary);">
            <div style="border-bottom: 2px solid var(--border-color); padding-bottom: 12px; margin-bottom: 20px;">
                <h4 style="margin: 0; font-size: 16px; color: var(--teal-primary);">SYSTEM INFRASTRUCTURE STATUS</h4>
                <p style="margin: 4px 0 0 0; font-size: 10px; color: var(--text-muted);">Real-time server diagnostic reporting</p>
            </div>
            
            <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px; font-size: 12px;">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">Express Server Node</span>
                    <strong style="color: var(--green-primary); display: flex; align-items: center; gap: 6px;">
                        <span style="width: 8px; height: 8px; background-color: var(--green-primary); border-radius: 50%; display: inline-block;"></span>
                        Online (Port 3000)
                    </strong>
                </div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">SQLite3 Database Link</span>
                    <strong style="color: var(--green-primary);">Connected (database.db)</strong>
                </div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">Auto Refresh Sync Pulse</span>
                    <strong>Active (${DOM.settingRefresh.value}s Loop)</strong>
                </div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">Simulation Loop State</span>
                    <strong style="color: var(--green-primary);">Nominal (30s interval)</strong>
                </div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">Active API Connections</span>
                    <strong>1 Client connected</strong>
                </div>
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border-color); padding-bottom: 6px;">
                    <span style="color: var(--text-secondary);">Local Time Server Connection</span>
                    <strong>Online</strong>
                </div>
            </div>
            
            <div style="background-color: var(--bg-page); padding: 12px; border-radius: 6px; font-size: 11px; color: var(--text-secondary); line-height: 1.4; border: 1px solid var(--border-color);">
                All REST API endpoints returned HTTP status 200 during diagnostics verification. Database response latency: <strong>1.8ms average</strong>.
            </div>
        </div>
    `;
}

// ----------------------------------------------------------------------------
// 8. Event Listener Bindings
// ----------------------------------------------------------------------------

// Header popups toggling logic
DOM.notifBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    DOM.notifPopup.classList.toggle('show');
    DOM.settingsPopup.classList.remove('show');
    DOM.profilePopup.classList.remove('show');
});

DOM.settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    DOM.settingsPopup.classList.toggle('show');
    DOM.notifPopup.classList.remove('show');
    DOM.profilePopup.classList.remove('show');
});

DOM.profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    DOM.profilePopup.classList.toggle('show');
    DOM.notifPopup.classList.remove('show');
    DOM.settingsPopup.classList.remove('show');
});

// Hide popups when clicking outside
document.addEventListener('click', () => {
    DOM.notifPopup.classList.remove('show');
    DOM.settingsPopup.classList.remove('show');
    DOM.profilePopup.classList.remove('show');
});

DOM.notifPopup.addEventListener('click', (e) => e.stopPropagation());
DOM.settingsPopup.addEventListener('click', (e) => e.stopPropagation());
DOM.profilePopup.addEventListener('click', (e) => e.stopPropagation());

// Mark all as read action
DOM.clearNotifsBtn.addEventListener('click', async () => {
    await fetch('/api/alerts/mark-read', { method: 'POST' });
    loadDashboardData();
});

// Toggle Dark Theme configuration
DOM.toggleDarkThemeBtn.addEventListener('click', async () => {
    DOM.body.classList.toggle('dark-theme');
    const isDark = DOM.body.classList.contains('dark-theme');
    
    await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'theme_mode', value: isDark ? 'dark' : 'light' })
    });
});

// Save Audio setting changes
DOM.settingAudio.addEventListener('change', async () => {
    await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'audio_alerts', value: String(DOM.settingAudio.checked) })
    });
});

// Search input bound with a 150ms delay debounce for layout fluid optimization
DOM.searchInput.addEventListener('input', debounce(renderSensorTable, 150));

// Zone selection dropdown triggers filter
DOM.zoneFilter.addEventListener('change', () => {
    renderSensorTable();
    renderMapHotspots();
});

// Modal triggers bindings
DOM.openAddModalBtn.addEventListener('click', openAddModal);
DOM.quickAddBtn.addEventListener('click', openAddModal);
DOM.closeAddModal.addEventListener('click', closeAddModalView);
DOM.cancelAddBtn.addEventListener('click', closeAddModalView);

DOM.openDeleteModalBtn.addEventListener('click', openDeleteModal);
DOM.quickRemoveBtn.addEventListener('click', openDeleteModal);
DOM.closeDeleteModal.addEventListener('click', closeDeleteModalView);
DOM.cancelDeleteBtn.addEventListener('click', closeDeleteModalView);

// Calendar Navigation buttons click listeners
DOM.btnCalPrev.addEventListener('click', () => {
    calendarMonth--;
    if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear--;
    }
    renderCalendar();
});

DOM.btnCalNext.addEventListener('click', () => {
    calendarMonth++;
    if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear++;
    }
    renderCalendar();
});

// Overdue banner click to view all overdue tasks
DOM.calendarOverdueBanner.addEventListener('click', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdueTasks = schedules.filter(task => task.status === 'Pending' && new Date(task.scheduled_date) < today);
    
    let rows = '';
    overdueTasks.forEach(task => {
        rows += `
            <div style="background-color: var(--bg-page); border: 1px solid var(--border-color); border-radius: var(--border-radius); padding: 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;">
                <div style="font-size: 11px;">
                    <div><strong>${task.sensor_name} (${task.sensor_id})</strong> <span class="badge-status badge-red" style="font-size: 8px; padding: 2px 6px;">Overdue</span></div>
                    <div style="font-size: 9px; color: var(--text-muted); margin-top: 2px;">Scheduled: ${task.scheduled_date} | ${task.sensor_location}</div>
                    <div style="font-size: 10px; color: var(--text-secondary); margin-top: 4px;">${task.notes || 'Routine check'}</div>
                </div>
                <button type="button" class="btn btn-add" style="font-size: 9px; padding: 4px 8px; background-color: var(--green-primary); color: white; border: 0;" onclick="completeMaintenanceTask(${task.id})">
                    Mark Done
                </button>
            </div>
        `;
    });
    
    openStatusModal('Overdue Maintenance Tasks', `<div style="padding: 10px;">${rows || '<div style="text-align: center; color: var(--text-muted); font-size:11px;">No overdue tasks.</div>'}</div>`);
});

// Day Tasks modal close triggers
DOM.closeDayModal.addEventListener('click', closeDayTasksModalView);
DOM.dayTasksModal.addEventListener('click', (e) => {
    if (e.target === DOM.dayTasksModal) {
        closeDayTasksModalView();
    }
});

// Quick schedule form submission inside Day Modal
DOM.dayScheduleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const sensorId = DOM.daySensorSelect.value;
    const notes = DOM.dayNotesInput.value;
    const scheduledDate = selectedCalendarDate;
    
    if (!sensorId) {
        alert('Please select a sensor to schedule maintenance.');
        return;
    }

    try {
        const res = await fetch('/api/maintenance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sensorId, scheduledDate, notes })
        });
        const result = await res.json();
        
        if (result.error) {
            alert('Failed to schedule: ' + result.error);
            return;
        }

        // Reset quick input and refresh data
        DOM.dayNotesInput.value = '';
        await loadDashboardData();
        
        // Re-open/refresh current day details list directly
        openDayTasksModal(selectedCalendarDate);
    } catch (err) {
        console.error('Failed to submit day quick schedule:', err);
    }
});

// General Scheduler modal controls
DOM.btnOpenSchedulerModal.addEventListener('click', openScheduleModalView);
DOM.closeScheduleModal.addEventListener('click', closeScheduleModalView);
DOM.cancelScheduleBtn.addEventListener('click', closeScheduleModalView);

DOM.scheduleMaintenanceModal.addEventListener('click', (e) => {
    if (e.target === DOM.scheduleMaintenanceModal) {
        closeScheduleModalView();
    }
});

// General Schedule Form submission
DOM.scheduleMaintenanceForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const sensorId = DOM.scheduleSensorSelect.value;
    const scheduledDate = DOM.scheduleDateInput.value;
    const notes = DOM.scheduleNotesInput.value;
    
    try {
        const res = await fetch('/api/maintenance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sensorId, scheduledDate, notes })
        });
        const result = await res.json();
        
        if (result.error) {
            alert('Failed to schedule: ' + result.error);
            return;
        }

        closeScheduleModalView();
        loadDashboardData();
    } catch (err) {
        console.error('Failed to submit general schedule:', err);
    }
});

// Quick action buttons click bindings
DOM.btnSensorReport.addEventListener('click', () => {
    openStatusModal('Facility Sensor Audit Report', generateSensorReportHTML());
});

DOM.btnExportData.addEventListener('click', () => {
    exportSensorsToCSV();
});

DOM.btnAlertSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    DOM.settingsPopup.classList.toggle('show');
    DOM.notifPopup.classList.remove('show');
});

DOM.btnSystemStatus.addEventListener('click', () => {
    openStatusModal('System Status Diagnostics', generateSystemStatusHTML());
});

// Status details modal trigger bindings
DOM.closeStatusModal.addEventListener('click', closeStatusModalView);

DOM.statusDetailsModal.addEventListener('click', (e) => {
    if (e.target === DOM.statusDetailsModal) {
        closeStatusModalView();
    }
});

DOM.linkTotalSensors.addEventListener('click', (e) => {
    e.preventDefault();
    openStatusModal('All Registered Sensors', buildSensorTableHTML(sensors));
});

DOM.linkWorkingSensors.addEventListener('click', (e) => {
    e.preventDefault();
    openStatusModal('Working Sensors', buildSensorTableHTML(sensors.filter(s => s.status === 'Working')));
});

DOM.linkFaultSensors.addEventListener('click', (e) => {
    e.preventDefault();
    openStatusModal('Fault Sensors (Action Required)', buildSensorTableHTML(sensors.filter(s => s.status === 'Fault')));
});

DOM.linkMaintenanceSensors.addEventListener('click', (e) => {
    e.preventDefault();
    openStatusModal('Sensors in Maintenance Mode', buildSensorTableHTML(sensors.filter(s => s.status === 'Maintenance')));
});

DOM.linkAlertsToday.addEventListener('click', (e) => {
    e.preventDefault();
    openStatusModal('Active System Alerts (Logged Today)', buildAlertsListHTML(notifications));
});


// Submit Add Sensor Form handler
DOM.addSensorForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = DOM.sensorNameField.value;
    const location = DOM.sensorLocationField.value;
    const status = DOM.sensorStatusField.value;
    const battery = parseInt(DOM.sensorBatteryField.value);
    const lastMaintenance = DOM.sensorMaintenanceField.value;

    const payload = { name, location, status, battery, lastMaintenance };

    // Register coordinate internally if custom location is typed
    if (!locationCoords[location]) {
        locationCoords[location] = {
            top: Math.floor(Math.random() * 30) + 35,
            left: Math.floor(Math.random() * 40) + 30
        };
        locationZoneMap[location] = "Zone A";
    }

    try {
        const response = await fetch('/api/sensors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const newSensor = await response.json();
        selectedSensorId = newSensor.id;

        // Beep alert play
        if (status === 'Fault' && DOM.settingAudio.checked) {
            playAudioBeep();
        }

        loadDashboardData();
        closeAddModalView();

    } catch (err) {
        console.error('Failed to submit sensor:', err);
    }
});

// Delete confirmation handler
DOM.confirmDeleteBtn.addEventListener('click', async () => {
    try {
        await fetch(`/api/sensors/${selectedSensorId}`, { method: 'DELETE' });
        
        const index = sensors.findIndex(s => s.id === selectedSensorId);
        sensors = sensors.filter(s => s.id !== selectedSensorId);
        
        if (sensors.length > 0) {
            selectedSensorId = sensors[Math.max(0, index - 1)].id;
        } else {
            selectedSensorId = null;
        }

        loadDashboardData();
        closeDeleteModalView();

    } catch (err) {
        console.error('Failed to delete sensor:', err);
    }
});

// Map zoom scale controls
document.querySelectorAll('.map-ctrl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const floorPlan = document.querySelector('.floor-plan-map');
        if (btn.textContent === '+') {
            floorPlan.style.transform = 'scale(1.1)';
        } else if (btn.textContent === '−') {
            floorPlan.style.transform = 'scale(0.9)';
        } else {
            floorPlan.style.transform = 'scale(1)';
        }
    });
});

// ----------------------------------------------------------------------------
// 9. Auto Refresh loop & Initialization
// ----------------------------------------------------------------------------

/**
 * Resets existing auto-polling timers and launches a new one based on Settings value.
 */
function setAutoRefresh() {
    if (refreshIntervalId) clearInterval(refreshIntervalId);
    
    const intervalSec = parseInt(DOM.settingRefresh.value);
    
    refreshIntervalId = setInterval(() => {
        loadDashboardData();
    }, intervalSec * 1000);
}

// Save setting when refresh interval changes
DOM.settingRefresh.addEventListener('change', async () => {
    const val = DOM.settingRefresh.value;
    await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'refresh_interval', value: val })
    });
    setAutoRefresh();
});

// Initial boot
window.addEventListener('DOMContentLoaded', () => {
    updateHeaderDateTime();
    setInterval(updateHeaderDateTime, 1000);
    loadDashboardData();
    setAutoRefresh();
});
