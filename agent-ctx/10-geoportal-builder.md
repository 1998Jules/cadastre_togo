# Task 10 — Geoportal component builder

## Mission
Create the Géoportail cadastral (interactive map) component at `src/components/app/Geoportal.tsx` for the GéoCadastre platform.

## Context read
- `/home/z/my-project/worklog.md` (previous agents)
- `/home/z/my-project/src/lib/constants.ts` — `STATUTS`, `STATUT_ORDER`, `formatDate`, `ROLE_LABELS`
- `/home/z/my-project/src/lib/store.ts` — `user`, `view`, `setView`
- `/home/z/my-project/src/components/app/StatusBadge.tsx` — props `{ statut, className }`
- `/home/z/my-project/src/app/api/parcelles/route.ts` — API contract (returns `{ parcelles }` with `geometry` GeoJSON string + `operations[]` + `geometre.user.name`)
- `/home/z/my-project/prisma/schema.prisma` — `Parcelle` model fields
- `/home/z/my-project/src/components/app/DxfMap.tsx` — existing Leaflet pattern (icon fix + cleanup)
- `package.json` — leaflet@1.9.4 + react-leaflet@5.0.0 installed

## Deliverable
- File: `/home/z/my-project/src/components/app/Geoportal.tsx` (~830 lines)
- Export: `Geoportal` (default + named) via `dynamic(() => Promise.resolve(GeoportalInner), { ssr: false, loading: ... })`

## Features implemented
1. Leaflet map centered on Togo (8.5, 0.8, zoom 7), OpenStreetMap tiles
2. Leaflet default icons fixed via unpkg CDN URLs (leaflet@1.9.4)
3. Each parcelle rendered as polygon (#059669 stroke, #10b981 fill @ 0.25); fallback circleMarker if geometry invalid
4. Rich popup on click (Référence, Superficie, Commune, Quartier, Opération, Géomètre, Date, Statut)
5. `map.remove()` in useEffect cleanup
6. Search bar (debounced 350ms) + commune filter (Select) + reset button
7. ScrollArea list of parcelles with reference/commune/superficie/operation/statut; click → flyTo + open popup; double-click → detail dialog
8. Detail Dialog with full info grid + operations history table (Date | Opération | Géomètre | Statut) using StatusBadge
9. Stats row: total parcelles / total communes / treated-or-validated count
10. Responsive grid lg:grid-cols-3 (map 2/3 + list 1/3); mobile = full-width stack
11. Selected parcelle restyled in red on map via layerRefsMap
12. Loading overlay (Loader2 spinner) + error banner + empty-state
13. shadcn/ui components: Card, CardContent, CardHeader, CardTitle, Input, Button, Badge, Select, ScrollArea, Dialog
14. lucide-react icons: MapPin, Search, Layers, Filter, X, Building2, Calendar, Ruler, User, Maximize2, Loader2, LandPlot, CheckCircle2, LocateFixed

## Lint status
- `src/components/app/Geoportal.tsx`: **zero errors, zero warnings**
- The 3 remaining `bun run lint` errors live in `src/components/app/AppShell.tsx` (previous agent's code, out of scope for this task)
- Special care: avoided synchronous `setState` inside `useEffect` body (rule `react-hooks/set-state-in-effect`). Moved `setLoading(true)` / `setError(null)` from effect body into event handlers (`Input.onChange`, `Select.onValueChange`, reset button); kept only async setState (in `.then`/`.catch`/`.finally`) inside the fetch effect.

## Next step (for orchestrator)
Wire `Geoportal` into the `geoportal` view branch of `AppShell.tsx` so clicking "Géoportail" in the sidebar renders the component.
