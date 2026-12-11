import type { Route } from 'next'
import { redirect } from 'next/navigation'

// Why: the demo is the shared Poli Page kit in public/poli-demo/, which reads /demo-manifest.json.
// typedRoutes only knows the app's routes, not the static files of public/, hence the cast.
export default function DemoPage(): never {
  redirect('/poli-demo/index.html' as Route)
}
