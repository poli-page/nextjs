import { redirect } from 'next/navigation'

// Why: the demo is the shared Poli Page kit in public/poli-demo/, which reads /demo-manifest.json.
export default function DemoPage(): never {
  redirect('/poli-demo/index.html')
}
