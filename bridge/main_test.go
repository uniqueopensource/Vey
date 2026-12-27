package main

import (
	"encoding/json"
	"testing"
)

func TestProtocol(t *testing.T) {
	for _, v := range versions[1:] {
		raw, _ := json.Marshal(obj{"id": "a", "jsonrpc": "2.0", "method": "initialize", "params": obj{"protocolVersion": v}})
		r := reply(raw)
		if r["result"].(obj)["protocolVersion"] != v {
			t.Fatal("bad response version")
		}
	}
	if reply([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`)) != nil {
		t.Fatal("notification produced output")
	}
}
func TestDiscovery(t *testing.T) {
	r := reply([]byte(`{"id":0,"jsonrpc":"2.0","method":"server/discover"}`))
	if r["result"].(obj)["supportedVersions"].([]string)[0] != "2026-07-28" {
		t.Fatal("missing modern protocol")
	}
	r = reply([]byte(`{"id":2,"jsonrpc":"2.0","method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}`))
	if r["result"].(obj)["_meta"] == nil {
		t.Fatal("missing modern metadata")
	}
}
func TestRejectedInputs(t *testing.T) {
	for s, code := range map[string]int{
		`invalid`: -32700,
		`{"id":1,"method":"other","jsonrpc":"2.0"}`:                                                                               -32601,
		`{"id":1,"method":"tools/call","params":{"name":"unknown"},"jsonrpc":"2.0"}`:                                              -32602,
		`{"id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"unknown"}},"jsonrpc":"2.0"}`: -32022,
	} {
		if reply([]byte(s))["error"].(obj)["code"] != code {
			t.Fatal("wrong rejection")
		}
	}
}
