import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync('C:/Users/MANSI/.local/share/mimocode/mimocode.db', { open: true, readOnly: true });

// Get message table schema
const schema = db.prepare("PRAGMA table_info(message)").all();
console.log("MESSAGE SCHEMA:", JSON.stringify(schema));

// Also check the "Failed to fetch" session and the login redirect session
const ses1 = 'ses_0ca3c1a97ffeDo4PHG6U11mXBC'; // build loop + login redirect
const ses2 = 'ses_0eaa18c80ffe2A9VBRzZxJ4kcA'; // understanding + UI redesign

// Search for user error reports across all sessions in this project
const errReports = db.prepare(`
  SELECT m.session_id, s.title, json_extract(p.data, '$.text') as text, m.time_created
  FROM message m
  JOIN part p ON p.message_id = m.id
  JOIN session s ON s.id = m.session_id
  WHERE s.project_id = 'e1a5bf8b-e54f-4335-b9f0-52b4ac2952b5'
    AND json_extract(m.data, '$.role') = 'user'
    AND json_extract(p.data, '$.type') = 'text'
  ORDER BY m.time_created DESC
  LIMIT 20
`).all();
console.log("ALL USER TEXT MESSAGES (recent):", JSON.stringify(errReports, null, 2));

db.close();
