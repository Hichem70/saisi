const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');

let mainWindow;
let db;

function initDatabase() {
    const dbPath = path.join(app.getPath('userData'), 'emploi_du_temps.db');
    db = new Database(dbPath);

    // Création des tables
    db.exec(`
        CREATE TABLE IF NOT EXISTS jours (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS niveaux (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            niveau_id INTEGER,
            effectif INTEGER,
            FOREIGN KEY (niveau_id) REFERENCES niveaux(id)
        );

        CREATE TABLE IF NOT EXISTS salles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            capacity INTEGER
        );

        CREATE TABLE IF NOT EXISTS matieres (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            is_optional INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS grade (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            label TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS profs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            matricule TEXT,
            grade_id INTEGER,
            FOREIGN KEY (grade_id) REFERENCES grade(id)
        );

        CREATE TABLE IF NOT EXISTS prof_matiere (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            prof_id INTEGER NOT NULL,
            matiere_id INTEGER NOT NULL,
            FOREIGN KEY (prof_id) REFERENCES profs(id),
            FOREIGN KEY (matiere_id) REFERENCES matieres(id),
            UNIQUE(prof_id, matiere_id)
        );

        CREATE TABLE IF NOT EXISTS fiche_cours (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            classe_id INTEGER NOT NULL,
            matiere_id INTEGER NOT NULL,
            prof_id INTEGER NOT NULL,
            jour_id INTEGER NOT NULL,
            salle_id INTEGER NOT NULL,
            heure_debut TEXT NOT NULL,
            heure_fin TEXT NOT NULL,
            FOREIGN KEY (classe_id) REFERENCES classes(id),
            FOREIGN KEY (matiere_id) REFERENCES matieres(id),
            FOREIGN KEY (prof_id) REFERENCES profs(id),
            FOREIGN KEY (jour_id) REFERENCES jours(id),
            FOREIGN KEY (salle_id) REFERENCES salles(id)
        );

        -- Insertion des jours de la semaine
        INSERT OR IGNORE INTO jours (id, nom) VALUES (1, 'الاثنين');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (2, 'الثلاثاء');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (3, 'الأربعاء');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (4, 'الخميس');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (5, 'الجمعة');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (6, 'السبت');
        INSERT OR IGNORE INTO jours (id, nom) VALUES (7, 'الأحد');
    `);
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        icon: path.join(__dirname, 'icon.png')
    });

    mainWindow.loadFile('index.html');
    mainWindow.setMenuBarVisibility(false);
}

app.whenReady().then(() => {
    initDatabase();
    createWindow();

    // API IPC pour les opérations CRUD
    
    // JOURS
    ipcMain.handle('get-jours', () => {
        return db.prepare('SELECT * FROM jours').all();
    });

    // NIVEAUX
    ipcMain.handle('get-niveaux', () => {
        return db.prepare('SELECT * FROM niveaux').all();
    });

    ipcMain.handle('add-niveau', (event, nom) => {
        const stmt = db.prepare('INSERT INTO niveaux (nom) VALUES (?)');
        const result = stmt.run(nom);
        return { id: result.lastInsertRowid, nom };
    });

    ipcMain.handle('update-niveau', (event, id, nom) => {
        db.prepare('UPDATE niveaux SET nom = ? WHERE id = ?').run(nom, id);
        return { id, nom };
    });

    ipcMain.handle('delete-niveau', (event, id) => {
        db.prepare('DELETE FROM niveaux WHERE id = ?').run(id);
        return true;
    });

    // CLASSES
    ipcMain.handle('get-classes', () => {
        return db.prepare(`
            SELECT c.*, n.nom as niveau_nom 
            FROM classes c 
            LEFT JOIN niveaux n ON c.niveau_id = n.id
        `).all();
    });

    ipcMain.handle('add-classe', (event, data) => {
        const stmt = db.prepare('INSERT INTO classes (nom, niveau_id, effectif) VALUES (?, ?, ?)');
        const result = stmt.run(data.nom, data.niveau_id, data.effectif || null);
        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('update-classe', (event, id, data) => {
        db.prepare('UPDATE classes SET nom = ?, niveau_id = ?, effectif = ? WHERE id = ?')
            .run(data.nom, data.niveau_id, data.effectif || null, id);
        return { id, ...data };
    });

    ipcMain.handle('delete-classe', (event, id) => {
        db.prepare('DELETE FROM classes WHERE id = ?').run(id);
        return true;
    });

    // SALLES
    ipcMain.handle('get-salles', () => {
        return db.prepare('SELECT * FROM salles').all();
    });

    ipcMain.handle('add-salle', (event, data) => {
        const stmt = db.prepare('INSERT INTO salles (nom, capacity) VALUES (?, ?)');
        const result = stmt.run(data.nom, data.capacity || null);
        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('update-salle', (event, id, data) => {
        db.prepare('UPDATE salles SET nom = ?, capacity = ? WHERE id = ?')
            .run(data.nom, data.capacity || null, id);
        return { id, ...data };
    });

    ipcMain.handle('delete-salle', (event, id) => {
        db.prepare('DELETE FROM salles WHERE id = ?').run(id);
        return true;
    });

    // MATIERES
    ipcMain.handle('get-matieres', () => {
        return db.prepare('SELECT * FROM matieres').all();
    });

    ipcMain.handle('add-matiere', (event, data) => {
        const stmt = db.prepare('INSERT INTO matieres (nom, is_optional) VALUES (?, ?)');
        const result = stmt.run(data.nom, data.is_optional ? 1 : 0);
        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('update-matiere', (event, id, data) => {
        db.prepare('UPDATE matieres SET nom = ?, is_optional = ? WHERE id = ?')
            .run(data.nom, data.is_optional ? 1 : 0, id);
        return { id, ...data };
    });

    ipcMain.handle('delete-matiere', (event, id) => {
        db.prepare('DELETE FROM matieres WHERE id = ?').run(id);
        return true;
    });

    // GRADES
    ipcMain.handle('get-grades', () => {
        return db.prepare('SELECT * FROM grade').all();
    });

    ipcMain.handle('add-grade', (event, label) => {
        const stmt = db.prepare('INSERT INTO grade (label) VALUES (?)');
        const result = stmt.run(label);
        return { id: result.lastInsertRowid, label };
    });

    ipcMain.handle('update-grade', (event, id, label) => {
        db.prepare('UPDATE grade SET label = ? WHERE id = ?').run(label, id);
        return { id, label };
    });

    ipcMain.handle('delete-grade', (event, id) => {
        db.prepare('DELETE FROM grade WHERE id = ?').run(id);
        return true;
    });

    // PROFS
    ipcMain.handle('get-profs', () => {
        return db.prepare(`
            SELECT p.*, g.label as grade_label 
            FROM profs p 
            LEFT JOIN grade g ON p.grade_id = g.id
        `).all();
    });

    ipcMain.handle('add-prof', (event, data) => {
        const stmt = db.prepare('INSERT INTO profs (nom, matricule, grade_id) VALUES (?, ?, ?)');
        const result = stmt.run(data.nom, data.matricule || null, data.grade_id || null);
        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('update-prof', (event, id, data) => {
        db.prepare('UPDATE profs SET nom = ?, matricule = ?, grade_id = ? WHERE id = ?')
            .run(data.nom, data.matricule || null, data.grade_id || null, id);
        return { id, ...data };
    });

    ipcMain.handle('delete-prof', (event, id) => {
        db.prepare('DELETE FROM profs WHERE id = ?').run(id);
        return true;
    });

    // PROF_MATIERE
    ipcMain.handle('get-prof-matiere', () => {
        return db.prepare(`
            SELECT pm.*, p.nom as prof_nom, m.nom as matiere_nom 
            FROM prof_matiere pm 
            JOIN profs p ON pm.prof_id = p.id 
            JOIN matieres m ON pm.matiere_id = m.id
        `).all();
    });

    ipcMain.handle('add-prof-matiere', (event, data) => {
        try {
            const stmt = db.prepare('INSERT INTO prof_matiere (prof_id, matiere_id) VALUES (?, ?)');
            const result = stmt.run(data.prof_id, data.matiere_id);
            return { id: result.lastInsertRowid, ...data };
        } catch (err) {
            throw new Error('Cette association existe déjà');
        }
    });

    ipcMain.handle('delete-prof-matiere', (event, id) => {
        db.prepare('DELETE FROM prof_matiere WHERE id = ?').run(id);
        return true;
    });

    // FICHE_COURS
    ipcMain.handle('get-fiche-cours', () => {
        return db.prepare(`
            SELECT fc.*, 
                   cl.nom as classe_nom, 
                   m.nom as matiere_nom, 
                   p.nom as prof_nom, 
                   j.nom as jour_nom, 
                   s.nom as salle_nom
            FROM fiche_cours fc
            JOIN classes cl ON fc.classe_id = cl.id
            JOIN matieres m ON fc.matiere_id = m.id
            JOIN profs p ON fc.prof_id = p.id
            JOIN jours j ON fc.jour_id = j.id
            JOIN salles s ON fc.salle_id = s.id
            ORDER BY fc.jour_id, fc.heure_debut
        `).all();
    });

    ipcMain.handle('add-fiche-cours', (event, data) => {
        // Vérifier conflit salle
        const conflitSalle = db.prepare(`
            SELECT * FROM fiche_cours 
            WHERE salle_id = ? AND jour_id = ? 
            AND ((heure_debut < ? AND heure_fin > ?) OR (heure_debut < ? AND heure_fin > ?))
        `).get(data.salle_id, data.jour_id, data.heure_fin, data.heure_debut, data.heure_debut, data.heure_fin);

        if (conflitSalle) {
            throw new Error('Conflit de salle détecté à cet horaire');
        }

        // Vérifier conflit prof
        const conflitProf = db.prepare(`
            SELECT * FROM fiche_cours 
            WHERE prof_id = ? AND jour_id = ? 
            AND ((heure_debut < ? AND heure_fin > ?) OR (heure_debut < ? AND heure_fin > ?))
        `).get(data.prof_id, data.jour_id, data.heure_fin, data.heure_debut, data.heure_debut, data.heure_fin);

        if (conflitProf) {
            throw new Error('Conflit de professeur détecté à cet horaire');
        }

        const stmt = db.prepare(`
            INSERT INTO fiche_cours (classe_id, matiere_id, prof_id, jour_id, salle_id, heure_debut, heure_fin) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(data.classe_id, data.matiere_id, data.prof_id, data.jour_id, data.salle_id, data.heure_debut, data.heure_fin);
        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('update-fiche-cours', (event, id, data) => {
        // Vérifier conflit salle (excluant le cours actuel)
        const conflitSalle = db.prepare(`
            SELECT * FROM fiche_cours 
            WHERE salle_id = ? AND jour_id = ? AND id != ?
            AND ((heure_debut < ? AND heure_fin > ?) OR (heure_debut < ? AND heure_fin > ?))
        `).get(data.salle_id, data.jour_id, id, data.heure_fin, data.heure_debut, data.heure_debut, data.heure_fin);

        if (conflitSalle) {
            throw new Error('Conflit de salle détecté à cet horaire');
        }

        // Vérifier conflit prof (excluant le cours actuel)
        const conflitProf = db.prepare(`
            SELECT * FROM fiche_cours 
            WHERE prof_id = ? AND jour_id = ? AND id != ?
            AND ((heure_debut < ? AND heure_fin > ?) OR (heure_debut < ? AND heure_fin > ?))
        `).get(data.prof_id, data.jour_id, id, data.heure_fin, data.heure_debut, data.heure_debut, data.heure_fin);

        if (conflitProf) {
            throw new Error('Conflit de professeur détecté à cet horaire');
        }

        db.prepare(`
            UPDATE fiche_cours 
            SET classe_id = ?, matiere_id = ?, prof_id = ?, jour_id = ?, salle_id = ?, heure_debut = ?, heure_fin = ?
            WHERE id = ?
        `).run(data.classe_id, data.matiere_id, data.prof_id, data.jour_id, data.salle_id, data.heure_debut, data.heure_fin, id);
        
        return { id, ...data };
    });

    ipcMain.handle('delete-fiche-cours', (event, id) => {
        db.prepare('DELETE FROM fiche_cours WHERE id = ?').run(id);
        return true;
    });
});

app.on('window-all-closed', () => {
    if (db) db.close();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
