# SOQL with SF Lens

## Shape of a query

```sql
SELECT Id, Name, Owner.Name, (SELECT Id, Name FROM Contacts)
FROM Account
WHERE Industry = 'Technology' AND CreatedDate = LAST_N_DAYS:30
ORDER BY Name
LIMIT 200
```

- **Related fields (child → parent):** use the relationship name: `Owner.Name`, `Account.Industry`, `Invoice__r.Status__c`. Never use the lookup field (`AccountId.Name` and `Invoice__c.Name` are wrong).
- **Subqueries (parent → children):** use the child relationship name from `describe_object` (`Contacts`, `Opportunities`, `Lines__r`).
- **No `SELECT *`.** List the fields, or use `FIELDS(STANDARD)` (any size) or `FIELDS(ALL)` / `FIELDS(CUSTOM)` (needs `LIMIT 200` or less).
- **Text values** go in single quotes and are case-insensitive for `=` and `LIKE`.
- **Dates:** literals like `TODAY`, `YESTERDAY`, `THIS_MONTH`, `LAST_N_DAYS:30` and `NEXT_N_DAYS:7`; date values without quotes (`2026-01-31`); datetimes with a zone (`2026-01-31T00:00:00Z`).
- **Picklists:** compare with the API value (`describe_object` lists them). Multi-select picklists use `INCLUDES('A;B')`.
- **Null:** `WHERE Phone = null` / `!= null`.
- **Counting:** `SELECT COUNT() FROM Case WHERE IsClosed = false`, or grouped: `SELECT StageName, COUNT(Id) n, SUM(Amount) total FROM Opportunity GROUP BY StageName`.
- **Semi-joins:** `WHERE Id IN (SELECT AccountId FROM Opportunity WHERE IsWon = true)`.

## Tooling API (`tooling: true`) for metadata

| Want | Query |
|---|---|
| Apex classes | `SELECT Id, Name, ApiVersion, LastModifiedDate FROM ApexClass WHERE NamespacePrefix = null` |
| Triggers on an object | `SELECT Id, Name, Status FROM ApexTrigger WHERE TableEnumOrId = 'Account'` |
| Validation rules | `SELECT Id, ValidationName, Active, ErrorMessage FROM ValidationRule WHERE EntityDefinition.QualifiedApiName = 'Account'` |
| A custom field's Id (for `where_used`) | `SELECT Id, DeveloperName FROM CustomField WHERE TableEnumOrId = '<object Id or name>' AND DeveloperName = 'Status'` (no `__c`) |
| Flows | `SELECT Id, ApiName, Label, IsActive, ProcessType FROM FlowDefinitionView` |
| Lightning pages | `SELECT Id, DeveloperName, MasterLabel, Type FROM FlexiPage` |

For custom objects, `TableEnumOrId` takes the object's Id (`SELECT DurableId FROM EntityDefinition WHERE QualifiedApiName = 'Invoice__c'`).

## When a query fails

- **"No such column"**: the field doesn't exist on that object for this user. Check with `describe_object` (it may be misspelled, need `__c`/`__r`, or be hidden by field-level security).
- **"Didn't understand relationship"**: use the relationship name, not the lookup field.
- **"unexpected token"**: usually a comma after the last field, a missing quote, or clauses out of order (SELECT, FROM, WHERE, GROUP BY, ORDER BY, LIMIT).
- **"MALFORMED_QUERY: FIELDS(ALL)…"**: add `LIMIT 200`.
