<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All purchase state changes (create, claim, mark paid, cancel) and account-type assignment go through the security-definer SQL functions, never direct table writes. Why: the client has SELECT-only access to `purchases` and `user_roles`, so amounts and roles cannot be forged.
- Account type lives in `public.user_roles` (`user` | `business`), set once by `register_account` or the signup trigger. Why: roles must not be editable from the profile.
- Signed-in pages live under `src/routes/_authenticated/` and read data with the browser client plus `queryOptions` in `src/lib/queries.ts`. Why: one place for query keys and RLS-scoped reads.
- `purchases.weight_kg` and `purchases.price_per_kg` are deprecated; use `quantity`, `unit_price` and `pricing_mode`. Why: purchases can be priced per kilo or per bottle.
- UI copy is Spanish (Peru); amounts are shown in soles via `money()` in `src/lib/format.ts`.
- Home pickups live in `public.pickup_requests`; every change goes through `request_pickup`, `cancel_pickup`, `assign_pickup`, `start_pickup` and `complete_pickup`, and the pickup day comes from `next_pickup_date()` (mirrored by `nextPickupDate` in `src/lib/format.ts`). Why: one place decides the weekly day and the status order, and the client is SELECT-only.
- `complete_pickup` issues the purchase through `_issue_purchase` and links it in `pickup_requests.purchase_id`; the user confirms by scanning that QR like any purchase. Why: pickups and drop-offs share one transaction history.
- Team roles `collector` and `admin` are assigned only by `add_collector` (admin-only) or a data change, never by `register_account`; `accountQuery` exposes them as `role: "business"` plus `collector: true` (and `admin: true`), and each owns a `businesses` row with an empty address for its prices. Why: the team buys at the door like a business and nobody may self-register as team.
- `pickup_requests.district` is deprecated; use `zone`. Why: requests are grouped by Abancay zone.
- Notifications are rows in `public.notifications` written only by the `notify_pickup_change` trigger and delivered live by `useNotificationsRealtime`. Why: every status change notifies without each caller remembering to.
- Maps use Google Maps JavaScript through `loadGoogleMaps()` in `src/lib/google-maps.ts`, loaded only inside effects. Why: one loader, and the script must never run during SSR.
- Bottle photos go to the private `pickup-photos` bucket under `<user id>/` and are shown with signed URLs. Why: they show people's homes.
