# The shortest route through common questions

Each starts with `get_context` (which org, production or not, which page).

## "Why can't Maria see this Opportunity?"

1. `check_user_access` with `user: "Maria"` (a name, username or Id), `object: "Opportunity"`, and `record_id` from `get_context` if they're on it.
   - Several Marias: the tool lists them with Ids; ask which one.
2. Read the verdict, then the layer that blocks: object permission (profile / permission sets), record sharing (owner, role, sharing rules, teams), or field-level security.
3. Answer: "Maria can't see it because ___. To fix: ___ (e.g. add her to the Sales Ops permission set, or share the record with her role)."
4. If the result has an `unavailable` list, say the answer may be incomplete and which permission would let SF Lens check the rest.

## "What runs when an Opportunity is saved?"

1. `get_automation` with `object: "Opportunity"`: validation rules, before-save flows, before triggers, after triggers, after-save flows, in Salesforce's order.
2. For anything that matters to the question, `get_automation_detail` (a rule's formula, a flow's outline, a trigger's code).
3. Answer in order, one line each: "1. Before save: flow *Set_Stage_Defaults* fills Probability…".

## "Why did my save fail?" / "Why does this field keep changing?"

1. Get the exact error text from the user, or `list_debug_logs` → `get_debug_log` for the latest failed one.
2. `get_automation` on the object; match the error message to a validation rule's message, or the field to the flow / trigger that sets it.
3. `get_automation_detail` on the match and quote its condition: "*Require_Close_Reason* blocks the save when Stage is Closed Lost and Close Reason is blank."
4. Say what to change in the record to save it, and, if the rule seems wrong, who could change the rule.

## "Is this field safe to delete?"

1. `search_metadata` with the field name and `types: ["CustomField"]` → its Id.
2. `where_used` with the Id: classes, flows, layouts and other metadata that reference it.
3. `soql_query` for how much data it holds: `SELECT COUNT() FROM Account WHERE Region__c != null`.
4. Answer with both: "Used by 2 flows and 1 class (names); 38% of Accounts have a value." Never say "unused" if either step came back `unavailable`. Reports and list views that use it may not show up; say so.

## "Add a component that shows ___ on the Account page"

Follow [components.md](components.md): look for an existing component, `deploy_component` (all files, exposed for `lightning__RecordPage`), `get_lightning_page`, `place_component_on_page` next to the right identifier, then tell the user to reload and check the page is activated.

## "Compare this between UAT and production"

1. `list_orgs`: the keys of the orgs open in Chrome (the user must have both open).
2. Run the same read tool in each with `org` (e.g. `describe_object` with `org: "acme--uat"` and `org: "acme"`).
3. Answer with the differences only.
