package store

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"testing"

	"github.com/MoeClub-Open/PxBoard/pkg/plugin"
)

// Measure the same SQLite read and JSON envelope used for a runtime list call.
func BenchmarkListResponse(b *testing.B) {
	s, err := Open(filepath.Join(b.TempDir(), "bench.db"))
	if err != nil {
		b.Fatal(err)
	}
	defer s.DB.Close()
	tx, err := s.DB.Begin()
	if err != nil {
		b.Fatal(err)
	}
	for i := range 1000 {
		row := plugin.Record{"userId": fmt.Sprint(i), "enabled": true, "groups": "a,b", "limits": plugin.Record{"quota": 100, "used": 20}}
		if err := Put(tx, "example", "accounts", fmt.Sprint(i), row); err != nil {
			b.Fatal(err)
		}
	}
	if err := tx.Commit(); err != nil {
		b.Fatal(err)
	}
	b.ReportAllocs()
	for b.Loop() {
		data, err := s.List("example", "accounts")
		if err != nil {
			b.Fatal(err)
		}
		if _, err := json.Marshal(plugin.Record{"data": data}); err != nil {
			b.Fatal(err)
		}
	}
}

func TestListPreservesJSON(t *testing.T) {
	s, err := Open(filepath.Join(t.TempDir(), "list.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer s.DB.Close()
	for _, ns := range []string{"one", "other"} {
		if err := s.Put(ns, "usage", ns, plugin.Record{"bytes": int64(9007199254740993)}); err != nil {
			t.Fatal(err)
		}
	}
	for collection, want := range map[string]string{"missing": "[]", "usage": `[{"bytes":9007199254740993,"id":"one"}]`} {
		rows, err := s.List("one", collection)
		if err != nil {
			t.Fatal(err)
		}
		raw, err := json.Marshal(rows)
		if err != nil || string(raw) != want {
			t.Fatalf("got %s, err %v", raw, err)
		}
	}
}
