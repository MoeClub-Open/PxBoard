package server

import (
	"encoding/json"
	"net/http"
	"slices"

	"github.com/MoeClub-Open/PxBoard/pkg/plugin"
)

func (s *Server) pageCapabilities(r *http.Request, manifest plugin.Manifest, role string) map[string]bool {
	if role != "admin" {
		for _, page := range manifest.Pages {
			if page.Capability != "" && slices.Contains(page.Roles, role) {
				return s.pluginCapabilities(r, manifest.ID)
			}
		}
	}
	return nil
}

// A missing or failed capability response grants no optional features.
func (s *Server) pluginCapabilities(r *http.Request, id string) map[string]bool {
	res, err := s.Plugins.Call(r.Context(), id, plugin.Request{Method: "GET", Path: "/_capabilities", Actor: plugin.Actor{Role: "service", Plugin: "core"}})
	var result struct{ Data map[string]bool }
	if err != nil || res.Status != http.StatusOK || json.Unmarshal(res.Body, &result) != nil {
		return nil
	}
	return result.Data
}

func pageAllowed(page plugin.Page, role string, caps map[string]bool) bool {
	return slices.Contains(page.Roles, role) && (role == "admin" || page.Capability == "" || caps[page.Capability])
}
