# Syro MCP Examples

> Historical local-adapter development examples, **not V1 setup or release-qualified execution instructions**. Use [Syro V1 API/MCP setup](../../../docs/API_MCP_V1_SETUP.md) for current external ports and exact closed bundles. cap-g does not accept `approvals.respond`, `operations.manage` or wildcards. The legacy local adapter's caller-authored `context` is refused by the V1 gateway; do not use these examples to bypass it or assume that registry tools can mutate Main. Hosted OAuth, server-issued Drafts and owner review/Merge are the V1 path.

These examples use the local stdio MCP tool names. The Syro API remains authoritative for scopes, tenant boundaries, approval mode, idempotency, rate limits, and capability projection. The local MCP adapter sends `Syro-Execution-Mode: mcp` and discovers capabilities with `projection=mcp`.

## List Capabilities

Tool: `syro_capabilities_search`

```json
{
  "namespace": "commerce",
  "limit": 20
}
```

## Start A Remote Run

Create a session first.

Tool: `syro_agent_session_start`

```json
{
  "title": "MCP operations session",
  "active_agent": "general",
  "context": {
    "tenant_context": {
      "project_id": "project_123"
    }
  }
}
```

Then create a run. Use a fresh idempotency key for every new run request.

Tool: `syro_agent_run_start`

```json
{
  "session_id": "session_123",
  "profile_id": "read_only_auditor",
  "idempotency_key": "run-2026-06-01T00:00:00Z-001",
  "prompt": "Audit the current projected capabilities and summarize blocked release gates.",
  "context": {
    "project_id": "project_123"
  },
  "max_tool_calls": 8,
  "max_wall_clock_ms": 300000,
  "watch": false
}
```

To attach live later, call watch explicitly. This mints an observer token for the existing run and does not start a second harness.

Tool: `syro_agent_run_watch`

```json
{
  "run_id": "run_123",
  "cursor": "event:0"
}
```

## Approve Or Deny A Tool

List pending approvals.

Tool: `syro_agent_approval_list`

```json
{
  "status": "pending",
  "limit": 20
}
```

Approve an immutable approval subject only after comparing the displayed subject hash with the expected action.

Tool: `syro_agent_approval_respond`

```json
{
  "approval_id": "approval_123",
  "decision": "approve",
  "subject_hash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
}
```

To deny instead:

```json
{
  "approval_id": "approval_123",
  "decision": "deny",
  "subject_hash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "reason": "The requested action is outside the intended maintenance window."
}
```

## Read Run Events

Tool: `syro_agent_run_status`

```json
{
  "run_id": "run_123",
  "include_events": true,
  "after_seq": 0,
  "limit": 100
}
```

For stable API/MCP event projection without loading run status, use `syro_agent_run_events`:

```json
{
  "run_id": "run_123",
  "after_seq": 0,
  "limit": 100
}
```

To read the same session chat transcript, use `syro_agent_session_messages`:

```json
{
  "run_id": "run_123",
  "after_id": 0,
  "limit": 100
}
```

Run start, status, and cancel responses include `mcp_task` when the API returns a run id:

```json
{
  "ok": true,
  "run": {
    "id": "run_123",
    "status": "running"
  },
  "mcp_task": {
    "task_id": "syro-agent-run:run_123",
    "status": "running",
    "poll": {
      "tool": "syro_agent_run_status",
      "arguments": {
        "run_id": "run_123",
        "include_events": true
      }
    },
    "resources": {
      "run": "syro://agent/runs/run_123",
      "events": "syro://agent/runs/run_123/events",
      "messages": "syro://agent/runs/run_123/messages"
    }
  }
}
```

## Read And Preview Operations

List summary-only timeline points. No checkpoint payloads or manifests are returned.

Tool: `syro_operations_list`

```json
{
  "project_id": "project_123",
  "limit": 20
}
```

Load one operation and its artifact summaries.

Tool: `syro_operation_get`

```json
{
  "operation_id": "operation_123"
}
```

List redacted operation-context violation summaries captured by report-only merchant-table DB guards. Requires `operations.manage`; raw row payloads are never returned.

Tool: `syro_operations_context_violations`

```json
{
  "project_id": "project_123",
  "table_name": "pages",
  "enforcement_mode": "report_only",
  "limit": 20
}
```

Create a preview-only restore feasibility record. This does not execute restore and does not re-run tools.

Tool: `syro_operations_rewind_preview`

```json
{
  "operation_id": "operation_123",
  "checkpoint_kind": "before",
  "restore_mode": "undo",
  "conflict_policy": "preview_only",
  "include_diffs": false
}
```

Preview backend operation impact before trimming a chat from a cutoff message. This does not trim chat and does not execute restore.

Tool: `syro_operations_chat_rewind_preview`

```json
{
  "session_id": "agent_session_123",
  "cutoff_message_id": "client_message_123",
  "limit": 20
}
```

Seed legacy timeline baselines for existing saved artifacts that do not already have operation heads. Requires `operations.manage`; history before the baseline remains non-reversible.

Tool: `syro_operations_legacy_baseline`

```json
{
  "project_id": "project_123",
  "include_pages": true,
  "include_excel": true
}
```

Execute a ready restore preview. Requires the `preview_id` and `preview_hash` returned by preview plus an idempotency key. This applies stored checkpoints only; it does not re-run tools or models.

Tool: `syro_operations_rewind_execute`

```json
{
  "preview_id": "preview_123",
  "preview_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "idempotency_key": "restore-preview-123",
  "conflict_policy": "fail_if_changed"
}
```

Execute the same preview through an explicit operation route.

Tool: `syro_operations_restore`

```json
{
  "operation_id": "operation_123",
  "preview_id": "preview_123",
  "preview_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "idempotency_key": "restore-operation-123",
  "conflict_policy": "fail_if_changed"
}
```

For a single-artifact preview created with `conflict_policy: "overwrite_after_approval"`, the first execute call returns `approval_required`. Complete the Syro approval flow, then retry the same tool with the original idempotency key plus `approval_id` and `approval_subject_hash`.

```json
{
  "operation_id": "operation_123",
  "preview_id": "preview_123",
  "preview_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "idempotency_key": "restore-operation-123",
  "conflict_policy": "overwrite_after_approval",
  "approval_id": "approval_123",
  "approval_subject_hash": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
}
```

## Invoke A Projected Tool

`syro_tool_invoke` only calls MCP-projected capabilities through the API gateway's MCP execution mode. `add_page` is exposed only through the backend-native saved-state projection; browser-draft-only editor tools, `add_page_status`, and `add_page_cancel` remain blocked until they receive their own backend contract.

```json
{
  "name": "projected_capability_name",
  "arguments": {},
  "context": {
    "project_id": "project_123"
  },
  "idempotency_key": "tool-2026-06-01T00:00:00Z-001",
  "mode": "dry_run"
}
```

If the API returns an approval, consent, payment, OAuth, or credential handoff requirement, the MCP result includes `mcp_elicitation`:

```json
{
  "ok": false,
  "code": "approval_required",
  "mcp_elicitation": {
    "mode": "url",
    "kind": "approval",
    "dashboard_url": "https://syro.ai/public-api/approvals",
    "dashboard_url_required": false,
    "retry": {
      "tool": "syro_tool_invoke",
      "required_fields": ["approval_id", "approval_subject_hash", "idempotency_key"],
      "preserve_idempotency_key": true
    }
  }
}
```

Do not paste OAuth codes, payment confirmations, credentials, or private signing material into the MCP chat. Complete those steps in the Syro dashboard URL returned by the API.

## Local API Smoke

Run the dependency-free smoke harness against a local Netlify/API process:

```bash
SYRO_API_BASE_URL=http://127.0.0.1:8888 \
SYRO_API_KEY=syro_test_... \
SYRO_API_VERSION=v1 \
SYRO_MCP_SMOKE_PROJECT_ID=project_123 \
SYRO_MCP_SMOKE_PROFILE_ID=read_only_auditor \
npm run smoke:local-api
```

Set `SYRO_MCP_SMOKE_CREATE_RUN=false` to limit the smoke to read-only capability discovery endpoints.
