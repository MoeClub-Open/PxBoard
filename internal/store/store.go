package store

import (
	"database/sql"
	"encoding/json"
	"github.com/MoeClub-Open/PxBoard/pkg/plugin"
	_ "modernc.org/sqlite"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Store struct{ DB *sql.DB }

func Open(path string) (*Store, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite", path+"?_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)&_txlock=immediate")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(4)
	_, err = db.Exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
	CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',created_at TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS user_credentials(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,algorithm TEXT NOT NULL,salt TEXT NOT NULL,mfa_secret TEXT NOT NULL DEFAULT '');
	CREATE TABLE IF NOT EXISTS import_runs(id TEXT PRIMARY KEY,owner TEXT NOT NULL,status TEXT NOT NULL,metadata TEXT NOT NULL,created_at TEXT NOT NULL,committed_at TEXT);
	CREATE TABLE IF NOT EXISTS import_rows(run_id TEXT NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,kind TEXT NOT NULL,namespace TEXT NOT NULL,collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(run_id,kind,namespace,collection,id));
	CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS api_tokens(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,digest TEXT NOT NULL,scope TEXT NOT NULL,expires_at TEXT NOT NULL,created_at TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS mutations(namespace TEXT NOT NULL,id TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(namespace,id));
	CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS sources(id TEXT PRIMARY KEY,name TEXT NOT NULL,url TEXT UNIQUE NOT NULL,enabled INTEGER NOT NULL DEFAULT 1,updated_at TEXT,public_key TEXT NOT NULL DEFAULT '');
	CREATE TABLE IF NOT EXISTS plugins(id TEXT PRIMARY KEY,manifest TEXT NOT NULL,enabled INTEGER NOT NULL,version TEXT NOT NULL,source_id TEXT NOT NULL,installed_at TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS documents(namespace TEXT NOT NULL,collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(namespace,collection,id));
	CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,type TEXT NOT NULL,source TEXT NOT NULL,data TEXT NOT NULL,created_at TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS deliveries(event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,plugin_id TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,error TEXT NOT NULL DEFAULT '',next_at TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(event_id,plugin_id));
	CREATE TABLE IF NOT EXISTS activity(id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created_at TEXT NOT NULL);
	CREATE INDEX IF NOT EXISTS documents_lookup ON documents(namespace,collection,updated_at);
	CREATE INDEX IF NOT EXISTS documents_user ON documents(namespace,collection,json_extract(data,'$.userId'));
	CREATE INDEX IF NOT EXISTS documents_token ON documents(namespace,collection,json_extract(data,'$.token'));
	CREATE INDEX IF NOT EXISTS documents_status ON documents(namespace,collection,json_extract(data,'$.status'));
	CREATE INDEX IF NOT EXISTS deliveries_pending ON deliveries(done,next_at);`)
	if err != nil {
		db.Close()
		return nil, err
	}
	if err = migrateWorkspaceModes(db); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db}, nil
}

func migrateWorkspaceModes(db *sql.DB) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.Exec(`UPDATE settings SET value='personal' WHERE key IN ('mode','requested_mode') AND value='sharing'`); err != nil {
		return err
	}
	for _, field := range []string{"mode", "requestedMode"} {
		path := "$." + field
		if _, err = tx.Exec(`UPDATE settings SET value=json_set(value, ?, 'personal') WHERE key='mode_state' AND json_valid(value) AND json_extract(value, ?)='sharing'`, path, path); err != nil {
			return err
		}
	}
	if _, err = tx.Exec(`DELETE FROM import_rows WHERE run_id IN (SELECT id FROM import_runs WHERE status='committed')`); err != nil {
		return err
	}
	return tx.Commit()
}
func Now() string { return time.Now().UTC().Format(time.RFC3339) }
func (s *Store) Setting(key, fallback string) string {
	var v string
	if s.DB.QueryRow("SELECT value FROM settings WHERE key=?", key).Scan(&v) != nil {
		return fallback
	}
	return v
}
func (s *Store) Set(key, value string) error {
	_, err := s.DB.Exec("INSERT INTO settings(key,value)VALUES(?,?) ON CONFLICT(key)DO UPDATE SET value=excluded.value", key, value)
	return err
}
func (s *Store) List(namespace, collection string) ([]json.RawMessage, error) {
	rows, err := s.DB.Query("SELECT data FROM documents WHERE namespace=? AND collection=? ORDER BY updated_at DESC,id", namespace, collection)
	if err != nil {
		return nil, err
	}
	return ReadDocuments(rows)
}

// ReadDocuments owns rows. Stored JSON is already serialized, so forwarding it
// directly avoids a map per document and preserves integers above 2^53.
func ReadDocuments(rows *sql.Rows) ([]json.RawMessage, error) {
	defer rows.Close()
	out := []json.RawMessage{}
	for rows.Next() {
		var raw []byte
		if err := rows.Scan(&raw); err != nil {
			return nil, err
		}
		out = append(out, raw)
	}
	return out, rows.Err()
}
func (s *Store) Put(namespace, collection, id string, r plugin.Record) error {
	return Put(s.DB, namespace, collection, id, r)
}

type Executor interface {
	Exec(string, ...any) (sql.Result, error)
}

const SessionMaxAge = 7 * 24 * 3600

func CreateSession(db Executor, userID string) (token, expires string, err error) {
	token = plugin.ID() + plugin.ID()
	expires = time.Now().Add(SessionMaxAge * time.Second).UTC().Format(time.RFC3339)
	_, err = db.Exec("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)", token, userID, expires)
	return
}

func Put(db Executor, namespace, collection, id string, r plugin.Record) error {
	r["id"] = id
	b, err := json.Marshal(r)
	if err != nil {
		return err
	}
	_, err = db.Exec("INSERT INTO documents(namespace,collection,id,data,updated_at)VALUES(?,?,?,?,?) ON CONFLICT(namespace,collection,id)DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at", namespace, collection, id, string(b), Now())
	return err
}

func (s *Store) Get(namespace, collection, id string) (plugin.Record, error) {
	var raw string
	if err := s.DB.QueryRow("SELECT data FROM documents WHERE namespace=? AND collection=? AND id=?", namespace, collection, id).Scan(&raw); err != nil {
		return nil, err
	}
	var record plugin.Record
	decoder := json.NewDecoder(strings.NewReader(raw))
	decoder.UseNumber()
	err := decoder.Decode(&record)
	return record, err
}
func (s *Store) Delete(namespace, collection, id string) error {
	_, err := s.DB.Exec("DELETE FROM documents WHERE namespace=? AND collection=? AND id=?", namespace, collection, id)
	return err
}
func (s *Store) Increment(namespace, collection, id, field string, amount float64, operation string) (plugin.Record, error) {
	tx, e := s.DB.Begin()
	if e != nil {
		return nil, e
	}
	defer tx.Rollback()
	result, e := tx.Exec("INSERT OR IGNORE INTO mutations(namespace,id,created_at)VALUES(?,?,?)", namespace, operation, Now())
	if e != nil {
		return nil, e
	}
	changed, e := result.RowsAffected()
	if e != nil {
		return nil, e
	}
	var raw string
	row := plugin.Record{"id": id}
	e = tx.QueryRow("SELECT data FROM documents WHERE namespace=? AND collection=? AND id=?", namespace, collection, id).Scan(&raw)
	if e != nil && e != sql.ErrNoRows {
		return nil, e
	}
	if e == nil {
		if e = json.Unmarshal([]byte(raw), &row); e != nil {
			return nil, e
		}
	}
	if changed > 0 {
		row[field] = plugin.Number(row, field) + amount
		if e = Put(tx, namespace, collection, id, row); e != nil {
			return nil, e
		}
	}
	if e = tx.Commit(); e != nil {
		return nil, e
	}
	return row, nil
}
func (s *Store) Log(actor, action, target string) {
	_, _ = s.DB.Exec("INSERT INTO activity VALUES(?,?,?,?,?)", plugin.ID(), actor, action, target, Now())
}
