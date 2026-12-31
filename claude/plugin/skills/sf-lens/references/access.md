# "Why can't this user see or edit this?"

Use `check_user_access` with the user, the object, and if possible the record and field. It checks every layer below and says which one blocks. If you only have a name, use `find_users` first.

## The layers, in the order Salesforce applies them

1. **The user is active and can log in.** A frozen or inactive user can't do anything.
2. **Object permissions** (Read / Create / Edit / Delete / View All / Modify All) come from the **profile** and any **permission sets** and **permission set groups** (muting can take a permission away).
3. **Field-level security**: Read and Edit per field, from the same places. A field the user can't read is invisible everywhere: layouts, reports, list views and API queries.
4. **Record access (sharing)**, only if object permissions allow it:
   - **Organization-wide default** (Private, Public Read Only, Public Read/Write, Controlled by Parent).
   - **Ownership**: owners always see their records.
   - **Role hierarchy**: managers see their reports' records (unless turned off for custom objects).
   - **Sharing rules** (by owner or by criteria), **team** membership (account, opportunity, case), **manual shares**, **territories**.
   - **View All / Modify All** on the object, or **View All Data / Modify All Data**, skip sharing entirely.
   - **Controlled by Parent**: access follows the parent record (for example, contacts follow their account).
5. **Page layout and record type**: the field may simply not be on their layout, or they can't use that record type.
6. **Restriction rules / scoping rules** can hide records even when sharing allows them.

## How to answer

- Name the exact layer that blocks it ("the Sales User profile has Read but not Edit on Invoice__c") and the smallest fix ("add the Invoice Editor permission set", "share with the Finance role").
- Prefer **permission sets** over profile changes; prefer **sharing rules** over manual shares for groups of records.
- Don't change access unless the user asks; they (an admin) decide. SF Lens's Access Debugger and Users Hub let them see the same result and assign permission sets.

## Making users the same

- Start with `compare_users` (two to five users, or a user and a permission set, permission set group or profile to see what they would gain). It groups differences by who has them.
- `make_users_same` gives users the model user's permission sets, permission set groups, licences, groups and queues. Licences go first; a licence a remaining permission set needs is never removed. Removing extras, the role and the profile are opt-in (`remove`, `role`, `profile`): only use them when the user asked.
- Say before asking: who changes, how many changes, and anything risky (production, removals, profile changes).
- Every change is logged with a change id: `list_access_changes` shows them and `undo_access_change` puts them back exactly.
