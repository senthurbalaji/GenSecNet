# SOC Frontend and API Integration

## Design scope

The SOC interface uses backend records as its production source of truth. Pages expose loading, error, and empty states rather than substituting static incident or telemetry examples. The shared API client adds the persisted JWT to authenticated requests and honors `VITE_API_URL`.

## Routes and data

| Page | Live API surface |
|---|---|
| Dashboard | `/dashboard/summary`, `/dashboard/trends`, `/dashboard/distribution`, `/incidents/` |
| Alerts | `/alerts/`, incident create/update APIs |
| Log Ingestion | `/logs/`, `/logs/upload` |
| Incidents | `/incidents/`; detail page uses incident, timeline, analysis, and response endpoints |
| Threat Detection | `/detection/metrics`, `/detection/model-info`, `/detection/predict` |
| Knowledge Base | `/knowledge/`, `/knowledge/status`, `/knowledge/upload`, `/knowledge/search` |
| Response Playbooks | `/actions/`, `/actions/{id}/approve`, `/actions/{id}/simulate` |
| Audit Logs | `/audit/` |
| Reports | `/reports/`, `/reports/{incident_id}/json` |
| Settings | `/auth/me`, `/detection/model-info`, `/detection/metrics`, `/system/status` |
| Login | `/auth/register`, `/auth/login`, `/auth/me` |

## Authorization and safety affordances

- Admin/analyst-only upload, incident modification, investigation, recommendation, approval, and simulation controls are hidden or disabled for read-only users.
- Backend RBAC remains authoritative; frontend gating is not treated as a security boundary.
- Response actions are visibly labelled **simulation only**. Approval and simulation do not run remediation commands.
- Provider credentials are backend environment configuration; the browser does not collect or persist secrets.
- Alert action controls remain pinned to the right edge while horizontally scrolling the alert table; source/destination values are shown when present and explicitly marked when the file has no endpoint metadata. Older records recover endpoint values from their stored raw features without writing during reads.
- Log uploads retain source/destination IP, protocol, and flow timestamp metadata when those columns are present; log rows show endpoints/protocol or explain when endpoint metadata was absent. Older records also display recoverable metadata from their stored raw features.

## Accessibility and responsive behavior

- Loading/error states use status/alert semantics; navigation buttons include accessible labels.
- The sidebar collapses behind an accessible mobile menu; tables/cards are wrapped for narrow layouts.
- Search, filters, dialogs, and action buttons retain visible labels or accessible names.

## Verification and limitations

- `npx vitest run`: 8 passed.
- `npm run lint`: passed.
- `npm run build`: passed with Tailwind v4 CSS generation active; the JavaScript bundle still exceeds Vite's 500 kB advisory threshold.
- Production UI/report scan found no hard-coded demo response data; ordinary form-field placeholders are not data fixtures.
- Browser smoke check confirmed the responsive split-panel login, labelled email/password fields, and sign-in action. Authenticated pages were not browser-verified because the backend was unavailable. Backend trend endpoints may have no data, which the dashboard presents as an empty state.
