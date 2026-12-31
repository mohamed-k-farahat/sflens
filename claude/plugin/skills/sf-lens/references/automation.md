# Save errors, automation and order of execution

## "Why did this save fail?" / "Why did this field change?"

1. `get_context` for the object and record.
2. `get_automation` on the object: everything that runs on save in Salesforce's order (flows, triggers, validation and duplicate rules, assignment and auto-response rules, workflow rules, escalation rules, Process Builder, roll-ups on parents). Items with `active: false` are switched off and don't run. A workflow rule with `reruns: true` updates a field, so before and after triggers run a second time.
3. Match the error text to its source:
   - **`FIELD_CUSTOM_VALIDATION_EXCEPTION: <message>`**: a validation rule. Find the rule whose error message matches, then `get_automation_detail` for its formula. Explain the formula in plain words and which value on the record makes it true.
   - **`CANNOT_EXECUTE_FLOW_TRIGGER`** or **"An unhandled fault has occurred in this flow"**: a flow. Find which flow, then `get_automation_detail` for its outline. The fault message usually names the element that failed.
   - **`System.…Exception` with a class or trigger name and line**: Apex. Use `get_source` for that class or trigger and look at the line.
   - **`REQUIRED_FIELD_MISSING`**: a required field (on the field, or on the layout for some saves) has no value.
   - **`INSUFFICIENT_ACCESS…`**: a permission or sharing problem; see [access.md](access.md).
   - **`DUPLICATE_VALUE`**: a unique or External Id field already holds that value.
   - **`UNABLE_TO_LOCK_ROW`**: another process changed the same record at the same moment; retrying usually works.
4. If the user can reproduce it, `list_debug_logs` → `get_debug_log` shows exactly what ran and where it stopped. A user can turn logging on for themselves in SF Lens (Debug Logs).

## Order of execution on save (simplified)

1. The record loads, and new values are applied.
2. **Before-save record-triggered flows** (fast field updates).
3. **Before triggers** (Apex).
4. **Validation rules** (and required-field checks) on the values at this point.
5. Duplicate rules.
6. The record is saved (not yet committed).
7. **After triggers** (Apex).
8. Assignment, auto-response and **workflow rules** (a workflow field update re-runs before/after triggers once).
9. **Processes and after-save record-triggered flows**.
10. Roll-up summaries and parent updates (the parent goes through its own save).
11. Commit, then emails and asynchronous work (future, queueable, platform events).

So a value can be changed *before* a validation rule sees it (by a before-save flow or a before trigger), and an after-save flow can change other records that have their own automation. When explaining, walk the user through this order for their object.

## Governor limits (per transaction)

| Limit | Synchronous |
|---|---|
| SOQL queries | 100 |
| Rows returned by queries | 50,000 |
| DML statements | 150 |
| Rows changed by DML | 10,000 |
| CPU time | 10 seconds |
| Heap | 6 MB |

"Too many SOQL queries: 101" almost always means a query inside a loop: in a trigger, in a flow's loop (a Get Records element inside a Loop), or in code called once per record.
