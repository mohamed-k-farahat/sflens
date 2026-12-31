# Changing data safely

Every change tool (`create_record`, `update_record`, `delete_record`, `run_apex`) opens an approval window in SF Lens. It shows the org (with a red **PRODUCTION** bar when it is), each field's current and new value, or the Apex code. Nothing happens unless the user clicks **Approve**. In production they must also tick "I understand this changes production". With no answer within 3 minutes, the change is declined.

## Before asking

1. `get_context`: production or sandbox? Say which.
2. Read the current values (`get_record` or `soql_query`) so you change only what's needed, and can tell the user what it was.
3. Say in one sentence what will change and why, for example: "I'll set Rating from Warm to Hot on Acme Global (001…), because …".

## Choosing the tool

- **One or a few records:** `update_record` / `create_record` / `delete_record`. The user sees each change clearly.
- **Many records or logic:** `run_apex`. Keep it short and readable, put a `LIMIT` on its query, and print what it did with `System.debug`. Suggest running it in a sandbox first, and offer a dry run (query and `System.debug` only, no DML) before the real one.
- **Never** use `run_apex` to get around something the user declined, a permission they don't have, or a validation rule. Explain the rule instead.

## After

- Report what changed (record Ids and values), and anything that ran because of it (flows and triggers fire as usual).
- If something failed, quote Salesforce's error and explain it; see [automation.md](automation.md) for save errors.
- Deleted records stay in the Recycle Bin for 15 days; say so when you delete.
