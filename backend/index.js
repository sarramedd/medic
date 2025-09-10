const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Database connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'medic'
});

db.connect(err => {
  if (err) {
    return;
  }
});

// Get distinct DCIs from medic table
app.get('/api/dcis', (req, res) => {
  const query = 'SELECT DISTINCT DCI AS name FROM medic WHERE DCI IS NOT NULL AND DCI != "" ORDER BY DCI ASC';
  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching DCIs' });
    }
    res.json(results);
  });
});

// Get filter values (FORME, VOIE, FAMILY names)
app.get('/api/filters', (req, res) => {
  const queries = {
    formes: 'SELECT DISTINCT FORME FROM medic WHERE FORME IS NOT NULL AND FORME != "" ORDER BY FORME',
    voies: 'SELECT DISTINCT VOIE FROM medic WHERE VOIE IS NOT NULL AND VOIE != "" ORDER BY VOIE',
    families: 'SELECT DISTINCT name AS family FROM family WHERE name IS NOT NULL AND name != "" ORDER BY name'
  };

  Promise.all([
    new Promise((resolve, reject) => {
      db.query(queries.formes, (err, results) => {
        if (err) reject(err);
        resolve(results.map(row => row.FORME));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(queries.voies, (err, results) => {
        if (err) reject(err);
        resolve(results.map(row => row.VOIE));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(queries.families, (err, results) => {
        if (err) reject(err);
        resolve(results.map(row => row.family));
      });
    })
  ])
      .then(([formes, voies, families]) => {
        res.json({ formes, voies, families });
      })
      .catch(err => {
        res.status(500).json({ error: 'Error fetching filters' });
      });
});

// Search medications by DCI name with optional ITEMNAME filter, inclusive search, and pagination
app.get('/api/medicaments', (req, res) => {
  const { dci_name, item_name, forme, page = 1, limit = 13, inclusive = 'false' } = req.query;

  if (!dci_name) {
    return res.status(400).json({ error: 'DCI name is required' });
  }

  const offset = (page - 1) * limit;

  let query = `
    SELECT recordid AS id, ITEMNAME AS name, DCI AS dci, specialite, labo, FORME AS forme, VOIE AS voie, family, INDICATION AS indication,
           icamount, ocamount, netprice, isic, isap, veic, ictx, tableau, pamount, MGARDE AS mGarde
    FROM medic WHERE`;
  let countQuery = `
    SELECT COUNT(*) AS total FROM medic WHERE`;
  const params = [];
  const countParams = [];

  if (inclusive === 'true') {
    query += ' DCI LIKE ?';
    countQuery += ' DCI LIKE ?';
    params.push(`%${dci_name}%`);
    countParams.push(`%${dci_name}%`);
  } else {
    query += ' DCI = ?';
    countQuery += ' DCI = ?';
    params.push(dci_name);
    countParams.push(dci_name);
  }

  if (item_name) {
    query += ' AND ITEMNAME LIKE ?';
    countQuery += ' AND ITEMNAME LIKE ?';
    params.push(`%${item_name}%`);
    countParams.push(`%${item_name}%`);
  }

  if (forme) {
    query += ' AND FORME = ?';
    countQuery += ' AND FORME = ?';
    params.push(forme);
    countParams.push(forme);
  }

  query += ' LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.query(query, params, (err, medications) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching medications' });
    }

    db.query(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching count' });
      }

      let formsQuery = 'SELECT DISTINCT FORME AS forme FROM medic WHERE';
      const formsParams = [];

      if (inclusive === 'true') {
        formsQuery += ' DCI LIKE ?';
        formsParams.push(`%${dci_name}%`);
      } else {
        formsQuery += ' DCI = ?';
        formsParams.push(dci_name);
      }

      if (item_name) {
        formsQuery += ' AND ITEMNAME LIKE ?';
        formsParams.push(`%${item_name}%`);
      }

      formsQuery += ' AND FORME IS NOT NULL AND FORME != "" ORDER BY FORME';

      db.query(formsQuery, formsParams, (err, forms) => {
        if (err) {
          return res.status(500).json({ error: 'Error fetching forms' });
        }
        res.json({
          medications,
          total: countResult[0].total,
          formes: forms.map(row => row.forme)
        });
      });
    });
  });
});

// Search medications by FAMILY name with optional ITEMNAME filter and pagination
app.get('/api/medicaments/family', (req, res) => {
  const { family, item_name, forme, page = 1, limit = 13 } = req.query;

  if (!family) {
    return res.status(400).json({ error: 'Family name is required' });
  }

  const offset = (page - 1) * limit;

  let query = `
    SELECT recordid AS id, ITEMNAME AS name, DCI AS dci, specialite, labo, FORME AS forme, VOIE AS voie, family, INDICATION AS indication,
           icamount, ocamount, netprice, isic, isap, veic, ictx, tableau, pamount, MGARDE AS mGarde
    FROM medic WHERE family = ?`;
  let countQuery = `SELECT COUNT(*) AS total FROM medic WHERE family = ?`;
  const params = [family];
  const countParams = [family];

  if (item_name) {
    query += ' AND ITEMNAME LIKE ?';
    countQuery += ' AND ITEMNAME LIKE ?';
    params.push(`%${item_name}%`);
    countParams.push(`%${item_name}%`);
  }

  if (forme) {
    query += ' AND FORME = ?';
    countQuery += ' AND FORME = ?';
    params.push(forme);
    countParams.push(forme);
  }

  query += ' LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.query(query, params, (err, medications) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching medications' });
    }

    db.query(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching count' });
      }

      let formsQuery = 'SELECT DISTINCT FORME AS forme FROM medic WHERE family = ? AND FORME IS NOT NULL AND FORME != ""';
      const formsParams = [family];
      if (item_name) {
        formsQuery += ' AND ITEMNAME LIKE ?';
        formsParams.push(`%${item_name}%`);
      }
      formsQuery += ' ORDER BY FORME';

      db.query(formsQuery, formsParams, (err, forms) => {
        if (err) {
          return res.status(500).json({ error: 'Error fetching forms' });
        }
        res.json({
          medications,
          total: countResult[0].total,
          formes: forms.map(row => row.forme)
        });
      });
    });
  });
});

// Search medications by ITEMNAME with pagination
app.get('/api/medicaments/name', (req, res) => {
  const { item_name, page = 1, limit = 13 } = req.query;

  if (!item_name) {
    return res.json({ medications: [], total: 0 });
  }

  const offset = (page - 1) * limit;
  const query = `
    SELECT recordid AS id, ITEMNAME AS name, DCI AS dci, specialite, labo, FORME AS forme, VOIE AS voie, family, INDICATION AS indication,
           icamount, ocamount, netprice, isic, isap, veic, ictx, tableau, pamount, MGARDE AS mGarde
    FROM medic
    WHERE ITEMNAME LIKE ?
      LIMIT ? OFFSET ?
  `;
  const countQuery = `SELECT COUNT(*) AS total FROM medic WHERE ITEMNAME LIKE ?`;
  const params = [`%${item_name}%`, parseInt(limit), parseInt(offset)];
  const countParams = [`%${item_name}%`];

  db.query(countQuery, countParams, (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching count' });
    }

    db.query(query, params, (err, medications) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching medications' });
      }
      res.json({
        medications,
        total: countResult[0].total
      });
    });
  });
});

// Get contraindications by DCI with same VOIE and FORMGROUP
app.get('/api/contraindications', (req, res) => {
  const { dci } = req.query;
  if (!dci) {
    return res.status(400).json({ error: 'DCI is required' });
  }

  const query = `
    SELECT DISTINCT c.ITEMNAME
    FROM cilib c
    WHERE c.DCI = ?
      AND c.ISACTIVE = 1
      AND c.VOIE IN (
      SELECT DISTINCT m.FORMGROUP
      FROM medic m
      WHERE m.DCI = ?
        AND m.FORMGROUP IS NOT NULL
    )
    ORDER BY c.ITEMNAME
  `;

  db.query(query, [dci, dci], (err, results) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching contraindications' });
    }
    res.json(results.map(row => row.ITEMNAME));
  });
});

const PORT = 5000;
app.listen(PORT, () => {
});