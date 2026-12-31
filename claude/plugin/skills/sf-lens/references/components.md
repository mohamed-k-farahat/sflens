# Building components and putting them on pages

## The flow

1. **Look first.** `get_context` (sandbox or production?), then `search_metadata` with the name to see whether the component already exists. If it does, `get_source` with `type: LightningComponentBundle` and change *that*, keeping what you don't need to touch.
2. **Deploy.** `deploy_component` with **every file of the bundle** (deploying replaces the whole bundle: a file you leave out is deleted). Salesforce checks it first. If it fails you get `file:line:column problem` lines and the user is not asked: fix them and call again. If it passes, the user sees each file's changes and approves.
3. **Place it.** `get_lightning_page` (page API name, or the object to list its record pages), pick the identifier of the component to go next to, then `place_component_on_page` with `anchor`, `position` (`above`, `below`, `replace`) or a `region` to add at its end.
4. **Tell the user** to reload the record page, and that the page must be the one activated for their app and profile (Lightning App Builder → Activation) for others to see it.

## A component a record page can use

`<name>.js-meta.xml` must expose it for record pages, or `place_component_on_page` refuses (and sends back a fixed meta file to deploy):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>Account Health</masterLabel>
    <targets>
        <target>lightning__RecordPage</target>
    </targets>
    <targetConfigs>
        <targetConfig targets="lightning__RecordPage">
            <property name="title" type="String" default="Health"/>
            <objects>
                <object>Account</object>
            </objects>
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>
```

- `@api recordId` and `@api objectApiName` are filled in by the page; don't declare them as properties.
- Only properties declared in the `lightning__RecordPage` targetConfig can be set with `properties`; others are ignored (the result says which).
- `<objects>` limits which objects' pages can use it; leave it out to allow all.

## Writing the component

- Read data with Lightning Data Service first: `lightning-record-form`, `lightning-record-view-form`, or `getRecord` / `getFieldValue` from `lightning/uiRecordApi` with imported field references (`@salesforce/schema/Account.Industry`), so field-level security and sharing apply.
- Use Apex (`@AuraEnabled(cacheable=true)`, `with sharing`) only for what LDS can't do; deploy the Apex class with the user's own tools, not `run_apex`.
- Use base components (`lightning-card`, `lightning-datatable`, `lightning-badge`) and SLDS classes; no external libraries or CDN links (Locker / Lightning Web Security blocks them).
- Handle the loading and error states (`if:true` / `lwc:if` on `data` and `error`).
- Names: the folder, `.js`, `.html` and `.js-meta.xml` all share the bundle name, which starts with a lowercase letter (`accountHealth`). In markup, child components are `c-account-health`.

## Changes and undo

- Every update and every page change keeps a backup of what was there. The tool result gives its Id; `list_backups` lists them for the org; `restore_backup` puts one back (the user approves).
- New components have nothing to back up. To remove one, the user deletes it in Setup (SF Lens doesn't delete metadata).
- In **production**: say so before deploying, prefer deploying to a sandbox first, and never deploy something the user hasn't seen working.
